// Build the runtime from the actual dependency graph, not a stale vendor copy.
// npm prepack/postpack only: no consumer install hook, no network, no dependency.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const pkg = fileURLToPath(new URL('..', import.meta.url));
const source = path.resolve(pkg, '../lab/agent-intelligence');
const target = path.join(pkg, 'runtime');
const marker = path.join(target, '.agora-generated.json');
const packageMarker = path.join(pkg,'PACKAGE-MANIFEST.json');

function safe(rel) {
  return /^(agora|agora-persistent)\/[A-Za-z0-9_./-]+\.mjs$/.test(rel) &&
    !rel.split('/').some(s => !s || s === '.' || s === '..');
}
function manifestContent() {
  const names=['package.json','README.md','LICENSE','SKILL.md','AGENTS.md','scripts/agora.mjs','scripts/cli-v1.mjs','scripts/verify-install.mjs','examples/host-bridge.mjs','scripts/native-owner/agora-native.mjs','scripts/native-owner/checker.mjs','scripts/native-owner/hosted-preview.mjs','scripts/native-owner/native-app-state.mjs','scripts/native-owner/owner-public-input.mjs','scripts/native-owner/protocol.mjs','scripts/native-owner/sqlite-ledger.mjs','scripts/native-owner/windows-owner-private.mjs','scripts/native-owner/SOURCE-PINS.json','scripts/native-owner/README.md'];
  function walk(d, rel) {for(const ent of fs.readdirSync(d,{withFileTypes:true})){const f=rel+'/'+ent.name;if(ent.isDirectory())walk(path.join(d,ent.name),f);else if(ent.isFile())names.push(f);else throw Error('Linked package item: '+f);}}
  walk(target,'runtime');
  const files=Object.fromEntries(names.sort().map(n=>[n,createHash('sha256').update(fs.readFileSync(path.join(pkg,n))).digest('hex')]));
  return JSON.stringify({schema:1,files},null,2)+'\n';
}
function prepare() {
  // Never replace a preexisting directory, file or symlink.
  if(fs.existsSync(packageMarker))throw Error('Refusing to overwrite existing package manifest');
  fs.mkdirSync(target);
  const records = Object.create(null);
  let packageManifestWritten=false;
  function copy(rel) {
    if (!safe(rel)) throw Error('Unexpected runtime path: '+rel);
    if (Object.hasOwn(records, rel)) return;
    const input = path.join(source, rel);
    if (fs.realpathSync(input) !== path.join(fs.realpathSync(source), rel)) throw Error('Refusing linked runtime source: '+rel);
    const text = fs.readFileSync(input, 'utf8');
    const dest = path.join(target, rel);
    fs.mkdirSync(path.dirname(dest), {recursive:true});
    fs.writeFileSync(dest, text, {flag:'wx'});
    records[rel] = createHash('sha256').update(text).digest('hex');
    for (const match of text.matchAll(/\b(?:from\s*|import\s*(?:\(\s*)?)(["'])(\.{1,2}\/[^"'\n]+)\1/g)) {
      copy(path.posix.normalize(path.posix.join(path.posix.dirname(rel), match[2])));
    }
  }
  try {
    copy('agora-persistent/agora.mjs');
    // Inactive diagnostic CLI dynamically loads this explicit entry.
    copy('agora-persistent/recovery-inspection.mjs');
    fs.writeFileSync(marker, JSON.stringify({format:1,files:records},null,2)+'\n',{flag:'wx'});
    fs.writeFileSync(packageMarker,manifestContent(),{flag:'wx'});packageManifestWritten=true;
  } catch(e) {
    // We just created this directory exclusively; it wasn't supplied by a caller.
    fs.rmSync(target,{recursive:true,force:true});
    if(packageManifestWritten)fs.unlinkSync(packageMarker);
    throw e;
  }
}
function clean() {
  if (!fs.existsSync(target)) return;
  if (fs.lstatSync(target).isSymbolicLink() || !fs.existsSync(marker) || fs.lstatSync(marker).isSymbolicLink()) throw Error('Refusing to clean an unmarked runtime directory');
  const {format, files} = JSON.parse(fs.readFileSync(marker,'utf8'));
  if (format!==1 || !files || !Object.keys(files).length) throw Error('Unexpected package marker');
  if(!fs.existsSync(packageMarker)||!fs.lstatSync(packageMarker).isFile()||fs.lstatSync(packageMarker).isSymbolicLink()||fs.readFileSync(packageMarker,'utf8')!==manifestContent())throw Error('Package manifest or source changed; preserving generated files for inspection.');
  const dirs=new Set();
  for (const [rel,expected] of Object.entries(files)) {
    if (!safe(rel)) throw Error('Unsafe package marker path');
    const f=path.join(target,rel);
    if (fs.realpathSync(f)!==path.join(fs.realpathSync(target),rel) || createHash('sha256').update(fs.readFileSync(f)).digest('hex')!==expected) throw Error('Generated file changed; keeping it: '+rel);
    let d=path.dirname(f); while(d!==target) {dirs.add(d);d=path.dirname(d);}
  }
  for(const rel of Object.keys(files)) fs.unlinkSync(path.join(target,rel));
  for(const dir of [...dirs].sort((a,b)=>b.length-a.length)) fs.rmdirSync(dir);
  fs.unlinkSync(marker); fs.rmdirSync(target);
  fs.unlinkSync(packageMarker);
}
if (process.argv[2]==='prepare') prepare();
else if (process.argv[2]==='clean') clean();
else throw Error('Expected prepare or clean');
