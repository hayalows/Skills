/* Local display-unit test. No new journal operations or host returns are executed.
   Read a real completed synthetic fixture and decorate its immutable read data in memory only. */
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import {fileURLToPath} from 'node:url';import assert from 'node:assert/strict';
import * as J from './c1-src/agora/scripts/data-relay-lab/journal.mjs';
import {hostEpoch} from './c1-src/agora/scripts/capsule-lab/witness.mjs';
import {PROTOCOL} from './c1-src/agora/scripts/data-relay-lab/protocol.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const src=fs.readFileSync(path.join(here,'c1-src/agora/scripts/data-relay-lab/relay.mjs'),'utf8');
const code=src.slice(src.indexOf('function show(j,extra={}){'),src.indexOf('function progress(j){'));
assert(code.length>300 && code.endsWith('}\n')); // exact source expression, not a reimplementation
const show=vm.runInNewContext('('+code+')',{...J,hostEpoch,PROTOCOL});
const dir=path.join(fs.readFileSync(path.join(here,'run-workdir-private.txt'),'utf8'),'c1-alpha');
const g=JSON.parse(fs.readFileSync(path.join(dir,'.agora-c1-relay/events/000001.json'),'utf8'));
const journal=new J.Journal(dir,g.data.sourceDigest).load();assert(journal.z.seal);
const res=[];
for(const p of [false,true])for(const d of [false,true]){
  const j={z:structuredClone(journal.z),seq:journal.seq,headDigest:journal.headDigest,prepared:p?{e:{seq:journal.seq+1},sh:'0'.repeat(64)}:null};
  if(d)j.z.disputes=[{reason:'synthetic previously recorded contrary observation'}]; 
  const o=show(j);res.push({hasPrepared:p,hasCommittedDispute:d,status:o.status,currentSealPresent:!!o.seal,historicalSealPresent:!!o.historicalSeal,requiredPublicContract:o.status==='complete'?'currentOnly':'notCurrent',pass:(!!o.seal)===(o.status==='complete')});
}
console.log(JSON.stringify({scope:'isolated read-only unit of exact C1 show() function over four synthetic state decorations; no crash, network, host, mutation, or attack performed',passed:res.filter(x=>x.pass).length,total:res.length,cells:res},null,2));
