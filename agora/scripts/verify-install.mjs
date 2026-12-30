import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const pkg=fileURLToPath(new URL('..',import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
export function verifyInstalled(root=pkg){
  const manifestFile=path.join(root,'PACKAGE-MANIFEST.json');
  let m;try{const st=fs.lstatSync(manifestFile);if(!st.isFile()||st.isSymbolicLink())throw Error('Manifest must be a regular file');m=JSON.parse(fs.readFileSync(manifestFile,'utf8'))}catch(e){return{ok:false,error:'No valid package manifest: '+e.message,verifiedFiles:0}}
  if(m.schema!==1||!m.files||Array.isArray(m.files)||typeof m.files!=='object')return{ok:false,error:'Invalid manifest schema',verifiedFiles:0};
  const issues=[];let n=0;
  for(const [name,digest] of Object.entries(m.files)){
    if(!/^[a-z0-9_.@/-]+$/i.test(name)||name.split('/').some(x=>!x||x==='.'||x==='..')||!/^[a-f0-9]{64}$/.test(digest)){issues.push('Unsafe manifest path/digest: '+name);continue;}
    try{const f=path.join(root,name);let cur=root;for(const part of name.split('/')){cur=path.join(cur,part);if(fs.lstatSync(cur).isSymbolicLink())throw Error('Symlink');}
      const st=fs.lstatSync(f);if(!st.isFile())throw Error('Not a regular file');if(sha(fs.readFileSync(f))!==digest)throw Error('Digest mismatch');n++;
    }catch(e){issues.push(name+': '+e.message)}
  }
  const required=['package.json','README.md','LICENSE','SKILL.md','AGENTS.md','scripts/agora.mjs','scripts/cli-v1.mjs','scripts/verify-install.mjs','examples/host-bridge.mjs','runtime/.agora-generated.json','scripts/native-owner/agora-native.mjs','scripts/native-owner/checker.mjs','scripts/native-owner/hosted-preview.mjs','scripts/native-owner/native-app-state.mjs','scripts/native-owner/owner-public-input.mjs','scripts/native-owner/protocol.mjs','scripts/native-owner/sqlite-ledger.mjs','scripts/native-owner/windows-owner-private.mjs','scripts/native-owner/SOURCE-PINS.json','scripts/native-owner/README.md'];
  for(const f of required)if(!Object.hasOwn(m.files,f))issues.push('Missing required manifest entry: '+f);
  return {ok:issues.length===0,manifestSchema:1,verifiedFiles:n,totalFiles:Object.keys(m.files).length,manifestDigest:sha(fs.readFileSync(manifestFile)),issues,
    assurance:'Installed content equals this package manifest; compare its digest to a trusted release. Not a signature or provider attestation.'};
}
