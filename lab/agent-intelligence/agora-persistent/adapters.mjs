// Universal execution adapters. Contract per platform:
//   detect() -> {available, executable, version, authStatus, capabilities}
//   run({owner,cwd, prompt, title, timeoutMs, model, role}, control)
//     -> {ok, sessionId, costUsd|null, costKnown, text, error, timedOut, cancelled}
// control: {register(child), unregister(child)} for cancellation.
// costUsd null means unknown (never silently zero).
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const activeChildren = new Set();
export function registerChild(c) { activeChildren.add(c); }
export function unregisterChild(c) { activeChildren.delete(c); }
export function activeCount() { return activeChildren.size + activeFakeTokens.size; }
const activeFakeTokens = new Set();
export function cancelAllActive(reason = 'cancelled',owner) {
  for (const c of activeChildren) { if (owner && c.agoraOwner!==owner) continue; c.__agoraCancelReason = reason; killTree(c); }
  for (const t of activeFakeTokens) { if (owner && t.owner!==owner) continue; t.cancelled = true; t.reason = reason; }
  return activeChildren.size + activeFakeTokens.size;
}
function killTree(child) {
  try {
    if (process.platform === 'win32' && child.pid) {
      execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'pipe', timeout: 10000 });
      return;
    }
    if (child.pid && process.platform !== 'win32') process.kill(-child.pid,'SIGKILL');
    else child.kill('SIGKILL');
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
  const dirs = (process.env.PATH || '').split(path.delimiter);
  if (process.env.APPDATA) dirs.push(path.join(process.env.APPDATA,'npm'));
  for (const dir of dirs.filter(path.isAbsolute)) {
    for (const suffix of process.platform === 'win32' ? ['.exe','.cmd'] : ['']) {
      const p = path.join(dir, name + suffix);
      try {
        fs.accessSync(p,fs.constants.X_OK);
        if (fs.statSync(p).isFile()) return p;
      } catch { /* keep searching */ }
    }
  }
  return null;
}
function findCodexExe() {
  // The desktop runtime and an older npm CLI can have different model catalogs.
  for (const key of ['AGORA_CODEX_EXE','CODEX_APP_RUNTIME_CLI_PATH']) {
    const exe = process.env[key];
    if (!exe) continue;
    try {
      if (path.isAbsolute(exe) && fs.statSync(exe).isFile() &&
          (process.platform !== 'win32' || /\.exe$/i.test(exe))) {
        fs.accessSync(exe, fs.constants.X_OK);
        return exe;
      }
    } catch { /* unavailable */ }
    if (key === 'AGORA_CODEX_EXE') return null;
  }
  return findNpmCmd('codex');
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

function runProcess(exe, args, { owner, cwd, timeoutMs, input, parse }) {
  return new Promise(resolve => {
    let child;
    try { child = spawnPlatform(exe, args, { cwd, detached: process.platform !== 'win32', stdio: [input === undefined ? 'ignore' : 'pipe', 'pipe', 'pipe'] }); }
    catch (e) { return resolve({ ok: false, sessionId: null, costUsd: null, costKnown: false, text: '', error: String(e), timedOut: false, cancelled: false }); }
    child.agoraOwner = owner;
    registerChild(child);
    if (child.stdin) {
      child.stdin.on('error', () => {});
      child.stdin.end(input);
    }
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
    run({ owner, cwd, prompt, title, timeoutMs = 600000, model }) {
      const exe = findOpencodeExe();
      if (!exe) return Promise.resolve({ ok: false, sessionId: null, costUsd: null, costKnown: false, text: '', error: 'opencode executable not found', timedOut: false, cancelled: false });
      const args = ['run', '--title', title, '--auto', '--format', 'json'];
      if (model) args.push('--model', model);
      args.push(prompt);
      return runProcess(exe, args, { owner, cwd, timeoutMs, parse(out, err, code) {
        let sessionId = null, cost = 0, seen = false, text = '';
        for (const line of out.split(/\r?\n/)) {
          if (!line.trim()) continue;
          try { const ev = JSON.parse(line); if (ev.sessionID) sessionId = ev.sessionID; if (ev.type === 'text' && ev.part?.text) text += ev.part.text; if (Number.isFinite(ev.part?.cost)) { cost += ev.part.cost; seen = true; } } catch { /* partial */ }
        }
        return { ok: code === 0, sessionId, costUsd: seen ? cost : null, costKnown: seen, text, error: code === 0 ? null : (err.slice(-400) || `exit ${code}`) };
      } });
    },
  },
  codex: {
    id: 'codex',
    detect() {
      const exe = findCodexExe();
      const cfg = path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), 'config.toml');
      return { id: 'codex', available: !!exe, executable: exe, version: exe ? probeVersion(exe) : null,
        authStatus: fs.existsSync(cfg) ? 'config present; model availability NOT guaranteed (account catalog may reject configured model)' : 'no config found',
        capabilities: ['sessions', 'streaming-jsonl', 'cancel-via-process-tree'] };
    },
    run({ owner, cwd, prompt, timeoutMs = 600000, model }) {
      const exe = findCodexExe();
      if (!exe) return Promise.resolve({ ok: false, sessionId: null, costUsd: null, costKnown: false, text: '', error: 'Codex unavailable. Check AGORA_CODEX_EXE or PATH.', terminal:true, timedOut: false, cancelled: false });
      const args = ['exec','--skip-git-repo-check','--sandbox','workspace-write','--json'];
      if (model) args.push('-m', model);
      args.push('-');
      return runProcess(exe, args, { owner, cwd, timeoutMs, input:prompt, parse(out, err, code) {
        let sessionId = null, text = '', failure, failed = false;
        for (const line of out.split(/\r?\n/)) {
          let ev;
          try { ev = JSON.parse(line); } catch { continue; }
          if (!ev) continue;
          sessionId = ev.thread_id || ev.session_id || ev.sessionId || sessionId;
          if (ev.type === 'item.completed' && ev.item?.text) text += ev.item.text;
          if (ev.type === 'turn.failed') failed = true;
          if (ev.type === 'turn.failed' || ev.type === 'error') {
            const raw = ev.error?.message || ev.message || ev.error;
            if (raw) {
              try { failure = JSON.parse(raw)?.error || raw; } catch { failure = raw; }
            }
          }
        }
        const ok = code === 0 && !failed && !!sessionId;
        const terminal = !ok && (failure?.code === 'model_not_found' ||
          failure?.subreason === 'model_not_in_accessible_catalog');
        const message = failure?.message || failure || (code === 0 ? 'Missing Codex session or failed turn' : 'Codex exited with code '+code);
        return { ok, sessionId, costUsd:null, costKnown:false, text, terminal,
          error:ok ? null : String(message).slice(0,400) };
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
    run({ owner, cwd, prompt, timeoutMs = 600000, model }) {
      const exe = findNpmCmd('claude');
      if (!exe) return Promise.resolve({ ok: false, sessionId: null, costUsd: null, costKnown: false, text: '', error: 'claude executable not found', timedOut: false, cancelled: false });
      const args = ['-p', '--output-format', 'json'];
      if (model) args.push('--model', model);
      return runProcess(exe, args, { owner, cwd, timeoutMs, input:prompt, parse(out, err, code) {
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
    run({ owner, cwd, prompt, timeoutMs = 600000, model }) {
      const exe = findNpmCmd('gemini');
      if (!exe) return Promise.resolve({ ok: false, sessionId: null, costUsd: null, costKnown: false, text: '', error: 'gemini executable not found', timedOut: false, cancelled: false });
      const args = ['-p', 'Complete the project instructions supplied on stdin.'];
      if (model) args.push('-m', model);
      return runProcess(exe, args, { owner, cwd, timeoutMs, input:prompt, parse(out, err, code) {
        return { ok: code === 0, sessionId: null, costUsd: null, costKnown: false, text: out.slice(-1000), error: code === 0 ? null : (err.slice(-400) || `exit ${code}`) };
      } });
    },
  },
  external: {
    id: 'external',
    detect() {
      const executable = process.env.AGORA_WORKER;
      const available = !!executable && path.isAbsolute(executable) && fs.existsSync(executable) && !/\.(cmd|bat)$/i.test(executable);
      return {id:'external',available,executable,authStatus:'User-managed stdin worker',capabilities:['stdin-json','checkpoint']};
    },
    run({owner,cwd, prompt, role, title, model, timeoutMs}) {
      const {available, executable} = this.detect();
      if (!available) throw Error('Set AGORA_WORKER to an absolute executable path');
      return runProcess(executable, [], {owner,cwd,timeoutMs,input:JSON.stringify({prompt,role,title,model})+'\n',
        parse(out,err,code) {
          try {
            const r = JSON.parse(out);
            const ok = code === 0 && r.ok === true;
            return {ok,sessionId:r.sessionId || null,costUsd:r.costUsd ?? null,text:String(r.text || ''),
              error:ok ? null : String(r.error || err || 'worker failed').slice(-400)};
          } catch { return {ok:false,costUsd:null,error:'Invalid worker JSON'}; }
        }});
    }
  },
  fake: {
    id: 'fake',
    detect() { return { id: 'fake', available: true, executable: null, version: 'deterministic-test-only', authStatus: 'n/a', capabilities: ['scripted-sessions'] }; },
    async run({ owner, cwd, step, script, timeoutMs, role }) {
      let b = script?.[step] || script?.default || {};
      if (b.byRole && role && b.byRole[role]) b = { ...b, ...b.byRole[role] };
      const token = { owner, cancelled: false, reason: null };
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

export function getAdapter(id) { return Object.hasOwn(adapters,id) ? adapters[id] : null; }
export function listAdapters() { return Object.values(adapters).map(a => a.detect()); }
