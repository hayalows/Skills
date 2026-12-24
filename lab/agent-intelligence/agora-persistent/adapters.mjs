// Execution adapters. cli: real OpenCode sessions via `opencode run`.
// fake: deterministic scripted worker for tests (never used for live claims).
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function findOpencodeExe() {
  if (process.env.OPENCODE_EXE && fs.existsSync(process.env.OPENCODE_EXE)) return process.env.OPENCODE_EXE;
  const candidates = [
    path.join(process.env.APPDATA || '', 'rune-opencode.stable', 'cli'),
  ];
  try {
    const base = candidates[0];
    if (fs.existsSync(base)) {
      for (const d of fs.readdirSync(base)) {
        const p = path.join(base, d, 'opencode-cli.exe');
        if (fs.existsSync(p)) return p;
      }
    }
  } catch { /* fall through */ }
  for (const p of ['opencode', 'opencode-cli']) {
    try { execFileSync(p, ['--version'], { stdio: 'pipe', timeout: 15000 }); return p; } catch { /* next */ }
  }
  return null;
}

// Run one real OpenCode session. Returns {ok, sessionId, costUsd, text, error}.
export function runCliWorker({ exe, cwd, prompt, title, timeoutMs = 600000 }) {
  return new Promise(resolve => {
    const args = ['run', '--title', title, '--auto', '--format', 'json', prompt];
    const child = spawn(exe, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '', done = false;
    const timer = setTimeout(() => { if (!done) { done = true; try { child.kill('SIGKILL'); } catch { /* gone */ } resolve({ ok: false, sessionId: null, costUsd: 0, text: out, error: 'timeout' }); } }, timeoutMs);
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { err += d; });
    child.on('error', e => { if (!done) { done = true; clearTimeout(timer); resolve({ ok: false, sessionId: null, costUsd: 0, text: out, error: String(e) }); } });
    child.on('close', code => {
      if (done) return; done = true; clearTimeout(timer);
      let sessionId = null, costUsd = 0, text = '';
      for (const line of out.split(/\r?\n/)) {
        if (!line.trim()) continue;
        try {
          const ev = JSON.parse(line);
          if (ev.sessionID) sessionId = ev.sessionID;
          if (ev.type === 'text' && ev.part?.text) text += ev.part.text;
          if (ev.part?.cost) costUsd += ev.part.cost;
        } catch { /* partial line */ }
      }
      resolve({ ok: code === 0, sessionId, costUsd, text: text.slice(-2000), error: code === 0 ? null : (err.slice(-500) || `exit ${code}`) });
    });
  });
}

// Fake adapter: script is a map stepName -> behavior function or {write:{file:content}, costUsd, fail}
export function runFakeWorker({ cwd, prompt, step, script }) {
  const b = script?.[step] || script?.default || {};
  if (b.delayMs) { /* synchronous sleep not available; tests use small delays via busy loop */ const end = Date.now() + b.delayMs; while (Date.now() < end) { /* spin */ } }
  if (b.fail) return Promise.resolve({ ok: false, sessionId: `fake-${step}-${Date.now()}`, costUsd: b.costUsd ?? 0.001, text: '', error: b.fail });
  for (const [file, content] of Object.entries(b.write || {})) {
    const p = path.join(cwd, file);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
  }
  return Promise.resolve({ ok: true, sessionId: `fake-${step}-${Date.now()}`, costUsd: b.costUsd ?? 0.001, text: b.text || 'fake done', error: null });
}
