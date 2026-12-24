// Universal execution adapters. Contract per platform:
//   detect() -> {available, executable, version, authStatus, capabilities}
//   run({cwd, prompt, title, timeoutMs, model, role}, control)
//     -> {ok, sessionId, costUsd|null, costKnown, text, error, timedOut, cancelled}
// control: {register(child), unregister(child)} for cancellation.
// costUsd null means unknown (never silently zero).
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const activeChildren = new Set();
export function registerChild(c) { activeChildren.add(c); }
export function unregisterChild(c) { activeChildren.delete(c); }
export function activeCount() { return activeChildren.size + activeFakeTokens.size; }
const activeFakeTokens = new Set();
export function cancelAllActive(reason = 'cancelled') {
  for (const c of activeChildren) { c.__agoraCancelReason = reason; killTree(c); }
  for (const t of activeFakeTokens) { t.cancelled = true; t.reason = reason; }
  return activeChildren.size + activeFakeTokens.size;
}
function killTree(child) {
  try {
    if (process.platform === 'win32' && child.pid) {
      execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'pipe', timeout: 10000 });
      return;
    }
    child.kill('SIGKILL');
  } catch { try { child.kill('SIGKILL'); } catch { /* gone */ } }
}

function quoteWin(s) { return '"' + String(s).replace(/"/g, '\\"') + '"'; }
function spawnPlatform(exe, args, opts) {
  // .cmd shims (npm) must go through cmd.exe on Windows.
  if (/\.cmd$/i.test(exe)) {
    const line = [quoteWin(exe), ...args.map(quoteWin)].join(' ');
    return spawn('cmd.exe', ['/d', '/s', '/c', line], opts);
  }
  return spawn(exe, args, opts);
}

function probeVersion(exe, args = ['--version'], timeoutMs = 15000) {
  try {
    let out;
    if (/\.cmd$/i.test(exe)) {
      const line = [quoteWin(exe), ...args.map(quoteWin)].join(' ');
      out = execFileSync('cmd.exe', ['/d', '/s', '/c', line], { stdio: 'pipe', timeout: timeoutMs }).toString();
    } else {
      out = execFileSync(exe, args, { stdio: 'pipe', timeout: timeoutMs }).toString();
    }
    return out.trim().split(/\r?\n/)[0] || null;
  } catch { return null; }
}
function findNpmCmd(name) {
  const p = path.join(process.env.APPDATA || '', 'npm', `${name}.cmd`);
  return fs.existsSync(p) ? p : null;
}
export function findOpencodeExe() {
  if (process.env.OPENCODE_EXE && fs.existsSync(process.env.OPENCODE_EXE)) return process.env.OPENCODE_EXE;
  try {
    const base = path.join(process.env.APPDATA || '', 'rune-opencode.stable', 'cli');
    if (fs.existsSync(base)) for (const d of fs.readdirSync(base)) {
      const p = path.join(base, d, 'opencode-cli.exe');
      if (fs.existsSync(p)) return p;
    }
  } catch { /* next */ }
  for (const p of ['opencode', 'opencode-cli']) if (probeVersion(p)) return p;
  return null;
}

function runProcess(exe, args, { cwd, timeoutMs, parse }) {
  return new Promise(resolve => {
    let child;
    try { child = spawnPlatform(exe, args, { cwd, detached: process.platform !== 'win32', stdio: ['ignore', 'pipe', 'pipe'] }); }
    catch (e) { return resolve({ ok: false, sessionId: null, costUsd: null, costKnown: false, text: '', error: String(e), timedOut: false, cancelled: false }); }
    registerChild(child);
    let out = '', err = '', done = false, cancelled = false;
    const finish = r => { if (done) return; done = true; clearTimeout(timer); unregisterChild(child); resolve(r); };
    const timer = setTimeout(() => { killTree(child); finish({ ok: false, sessionId: null, costUsd: null, costKnown: false, text: out.slice(-2000), error: 'timeout', timedOut: true, cancelled: false }); }, timeoutMs);
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { err += d; });
    child.on('error', e => finish({ ok: false, sessionId: null, costUsd: null, costKnown: false, text: out.slice(-1000), error: String(e), timedOut: false, cancelled }));
    child.on('close', code => {
      const parsed = parse(out, err, code);
      const wasCancelled = !!child.__agoraCancelReason;
      finish({ ...parsed, text: (parsed.text || '').slice(-2000), timedOut: false,
        cancelled: wasCancelled, ok: wasCancelled ? false : parsed.ok,
        error: wasCancelled ? `cancelled: ${child.__agoraCancelReason}` : parsed.error });
    });
  });
}

export const adapters = {
  opencode: {
    id: 'opencode',
    detect() {
      const exe = findOpencodeExe();
      return { id: 'opencode', available: !!exe, executable: exe, version: exe ? probeVersion(exe) : null,
        authStatus: exe ? 'available via background service (not probed live by doctor)' : 'executable not found',
        capabilities: ['sessions', 'streaming-json', 'cancel-via-process-tree', 'cost-events', 'continue-session'] };
    },
    run({ cwd, prompt, title, timeoutMs = 600000, model }) {
      const exe = findOpencodeExe();
      if (!exe) return Promise.resolve({ ok: false, sessionId: null, costUsd: null, costKnown: false, text: '', error: 'opencode executable not found', timedOut: false, cancelled: false });
      const args = ['run', '--title', title, '--auto', '--format', 'json'];
      if (model) args.push('--model', model);
      args.push(prompt);
      return runProcess(exe, args, { cwd, timeoutMs, parse(out, err, code) {
        let sessionId = null, cost = 0, seen = false, text = '';
        for (const line of out.split(/\r?\n/)) {
          if (!line.trim()) continue;
          try { const ev = JSON.parse(line); if (ev.sessionID) sessionId = ev.sessionID; if (ev.type === 'text' && ev.part?.text) text += ev.part.text; if (ev.part?.cost) { cost += ev.part.cost; seen = true; } } catch { /* partial */ }
        }
        return { ok: code === 0, sessionId, costUsd: seen ? cost : null, costKnown: seen, text, error: code === 0 ? null : (err.slice(-400) || `exit ${code}`) };
      } });
    },
  },
  codex: {
    id: 'codex',
    detect() {
      const exe = findNpmCmd('codex');
      const cfg = path.join(process.env.USERPROFILE || '', '.codex', 'config.toml');
      return { id: 'codex', available: !!exe, executable: exe, version: exe ? probeVersion(exe) : null,
        authStatus: fs.existsSync(cfg) ? 'config present; model availability NOT guaranteed (account catalog may reject configured model)' : 'no config found',
        capabilities: ['sessions', 'streaming-jsonl', 'cancel-via-process-tree', 'resume-session'] };
    },
    run({ cwd, prompt, timeoutMs = 600000, model }) {
      const exe = findNpmCmd('codex');
      if (!exe) return Promise.resolve({ ok: false, sessionId: null, costUsd: null, costKnown: false, text: '', error: 'codex executable not found', timedOut: false, cancelled: false });
      const args = ['exec', '--skip-git-repo-check', '--json'];
      if (model) args.push('-m', model);
      args.push('-');
      // prompt via stdin is not supported by runProcess (stdio ignore); pass as arg instead
      const a2 = ['exec', '--skip-git-repo-check', '--json', ...(model ? ['-m', model] : []), prompt];
      return runProcess(exe, a2, { cwd, timeoutMs, parse(out, err, code) {
        let sessionId = null, text = '';
        for (const line of out.split(/\r?\n/)) { try { const ev = JSON.parse(line); if (ev.session_id || ev.sessionId) sessionId = ev.session_id || ev.sessionId; if (ev.type === 'item.completed' && ev.item?.text) text += ev.item.text; } catch { /* next */ } }
        return { ok: code === 0, sessionId, costUsd: null, costKnown: false, text, error: code === 0 ? null : (err.slice(-400) || out.slice(-400) || `exit ${code}`) };
      } });
    },
  },
  claude: {
    id: 'claude',
    detect() {
      const exe = findNpmCmd('claude');
      return { id: 'claude', available: !!exe, executable: exe, version: exe ? probeVersion(exe) : null,
        authStatus: 'login required unless already authenticated (doctor does not probe live)',
        capabilities: ['sessions', 'streaming-json', 'cancel-via-process-tree', 'cost-events'] };
    },
    run({ cwd, prompt, timeoutMs = 600000, model }) {
      const exe = findNpmCmd('claude');
      if (!exe) return Promise.resolve({ ok: false, sessionId: null, costUsd: null, costKnown: false, text: '', error: 'claude executable not found', timedOut: false, cancelled: false });
      const args = ['-p', prompt, '--output-format', 'json'];
      if (model) args.push('--model', model);
      return runProcess(exe, args, { cwd, timeoutMs, parse(out, err, code) {
        let sessionId = null, costUsd = null, text = '', isErr = true;
        try { const o = JSON.parse(out.trim().split(/\r?\n/).filter(Boolean).pop() || '{}'); sessionId = o.session_id || null; costUsd = typeof o.total_cost_usd === 'number' ? o.total_cost_usd : null; text = o.result || ''; isErr = !!o.is_error; } catch { /* fallthrough */ }
        return { ok: code === 0 && !isErr, sessionId, costUsd, costKnown: costUsd !== null, text, error: code === 0 && !isErr ? null : (text.slice(0, 300) || err.slice(-400) || `exit ${code}`) };
      } });
    },
  },
  gemini: {
    id: 'gemini',
    detect() {
      const exe = findNpmCmd('gemini');
      const authed = !!(process.env.GEMINI_API_KEY || process.env.GOOGLE_GENAI_USE_VERTEXAI || process.env.GOOGLE_GENAI_USE_GCA);
      return { id: 'gemini', available: !!exe, executable: exe, version: exe ? probeVersion(exe) : null,
        authStatus: authed ? 'auth env present' : 'no auth env (GEMINI_API_KEY/GOOGLE_GENAI_*) detected',
        capabilities: ['headless-prompt', 'cancel-via-process-tree'] };
    },
    run({ cwd, prompt, timeoutMs = 600000, model }) {
      const exe = findNpmCmd('gemini');
      if (!exe) return Promise.resolve({ ok: false, sessionId: null, costUsd: null, costKnown: false, text: '', error: 'gemini executable not found', timedOut: false, cancelled: false });
      const args = ['-p', prompt];
      if (model) args.push('-m', model);
      return runProcess(exe, args, { cwd, timeoutMs, parse(out, err, code) {
        return { ok: code === 0, sessionId: null, costUsd: null, costKnown: false, text: out.slice(-1000), error: code === 0 ? null : (err.slice(-400) || `exit ${code}`) };
      } });
    },
  },
  fake: {
    id: 'fake',
    detect() { return { id: 'fake', available: true, executable: null, version: 'deterministic-test-only', authStatus: 'n/a', capabilities: ['scripted-sessions'] }; },
    async run({ cwd, step, script, timeoutMs, role }) {
      let b = script?.[step] || script?.default || {};
      if (b.byRole && role && b.byRole[role]) b = { ...b, ...b.byRole[role] };
      const token = { cancelled: false, reason: null };
      activeFakeTokens.add(token);
      try {
        const waitMs = b.timeoutAfterMs !== undefined ? Math.max(b.delayMs || 0, b.timeoutAfterMs + 50) : (b.delayMs || 0);
        const start = Date.now();
        while (Date.now() - start < waitMs) {
          if (token.cancelled) return { ok: false, sessionId: `fake-${step}-${Date.now()}`, costUsd: null, costKnown: false, text: '', error: `cancelled: ${token.reason}`, timedOut: false, cancelled: true };
          await new Promise(r => setTimeout(r, 25));
        }
        if (b.timeoutAfterMs !== undefined && timeoutMs !== undefined && b.timeoutAfterMs >= timeoutMs / 1000 - 0.001) {
          return { ok: false, sessionId: `fake-${step}-${Date.now()}`, costUsd: null, costKnown: false, text: '', error: 'timeout', timedOut: true, cancelled: false };
        }
        if (b.fail) return { ok: false, sessionId: `fake-${step}-${Date.now()}`, costUsd: b.costUsd ?? null, costKnown: b.costUsd !== undefined, text: '', error: b.fail, timedOut: false, cancelled: false };
        for (const [file, content] of Object.entries(b.write || {})) {
          const p = path.join(cwd, file);
          fs.mkdirSync(path.dirname(p), { recursive: true });
          fs.writeFileSync(p, content);
        }
        return { ok: true, sessionId: `fake-${step}-${Date.now()}`, costUsd: b.costUsd ?? null, costKnown: b.costUsd !== undefined, text: b.text || 'fake done', error: null, timedOut: false, cancelled: false };
      } finally { activeFakeTokens.delete(token); }
    },
  },
};

export function getAdapter(id) { return adapters[id] || null; }
export function listAdapters() { return Object.values(adapters).map(a => a.detect()); }
