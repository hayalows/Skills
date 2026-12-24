#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { main } from './cli-v1.mjs';

// The normal checkout imports the canonical engine. The distributed tarball
// resolves the same files inside itself, without any sibling repo/skills.
const bundled = new URL('../runtime/agora-persistent/',import.meta.url);
const repo = new URL('../../lab/agent-intelligence/agora-persistent/',import.meta.url);
const runtime = existsSync(new URL('agora.mjs',bundled)) ? bundled : repo;
try { await main(process.argv.slice(2),runtime); }
catch(err) {
  if (process.argv.includes('--json') && !['run','init','legacy'].includes(process.argv[2])) {
    console.error(JSON.stringify({schemaVersion:1,ok:false,error:String(err?.message??err)}));
  } else { console.error('AGORA: '+String(err?.message??err)); }
  process.exitCode=1;
}
