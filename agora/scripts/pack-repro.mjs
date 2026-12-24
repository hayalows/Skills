#!/usr/bin/env node
// Canonical, platform-independent tar.gz. No npm registry/network or external
// tar/gzip program. All shipped files are UTF-8 text; canonicalize CRLF to LF.
// USTAR mode, owner, time, order, and RFC1951 stored DEFLATE blocks are fixed.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('..',import.meta.url));
const digest=b=>createHash('sha256').update(b).digest('hex');
const run=sub=>{const r=spawnSync(process.execPath,[path.join(root,'scripts/package-runtime.mjs'),sub],{stdio:'inherit'});if(r.error||r.status!==0)throw Error('Runtime '+sub+' failed');};
const json=x=>Buffer.from(JSON.stringify(x,null,2)+'\n','utf8');
function tarEntry(name,bytes,executable=false) {
  const h=Buffer.alloc(512), n=Buffer.from('package/'+name,'utf8');if(n.length>100)throw Error('USTAR path too long: '+name);
  n.copy(h);
  const oct=(offset,length,value)=>{const s=value.toString(8).padStart(length-1,'0')+'\0';if(s.length!==length)throw Error('USTAR field overflow');h.write(s,offset,length,'ascii');};
  oct(100,8,executable?0o755:0o644);oct(108,8,0);oct(116,8,0);oct(124,12,bytes.length);oct(136,12,0);
  h.fill(32,148,156);h[156]=48;h.write('ustar\0',257,6,'ascii');h.write('00',263,2,'ascii');
  const sum=h.reduce((a,v)=>a+v,0);h.write(sum.toString(8).padStart(6,'0')+'\0 ',148,8,'ascii');
  return [h,bytes,Buffer.alloc((512-bytes.length%512)%512)];
}
function gzipStored(data){
  const blocks=[Buffer.from([0x1f,0x8b,8,0,0,0,0,0,0,255])];let crc=0xffffffff;
  for(let off=0;off<data.length;off+=65535){
    const chunk=data.subarray(off,Math.min(data.length,off+65535)),h=Buffer.alloc(5);h[0]=off+chunk.length>=data.length?1:0;
    h.writeUInt16LE(chunk.length,1);h.writeUInt16LE((~chunk.length)&0xffff,3);blocks.push(h,chunk);
    for(const b of chunk){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  }
  const end=Buffer.alloc(8);end.writeUInt32LE((crc^0xffffffff)>>>0,0);end.writeUInt32LE(data.length>>>0,4);blocks.push(end);return Buffer.concat(blocks);
}
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const out=path.resolve(process.argv[2]||path.join(root,pkg.name+'-'+pkg.version+'.tgz'));
if(process.argv.length>3)throw Error('Usage: npm run pack:repro -- /path/to/package.tgz');
if(fs.existsSync(out))throw Error('Refusing to overwrite existing archive: '+out);
run('prepare');
try{
 const source=JSON.parse(fs.readFileSync(path.join(root,'PACKAGE-MANIFEST.json'),'utf8'));
 const files=new Map(Object.keys(source.files).map(n=>[n,Buffer.from(fs.readFileSync(path.join(root,n),'utf8').replace(/\r\n/g,'\n'),'utf8')]));
 const marker='runtime/.agora-generated.json',runtime=JSON.parse(files.get(marker).toString('utf8'));
 for(const n of Object.keys(runtime.files))runtime.files[n]=digest(files.get('runtime/'+n));
 files.set(marker,json(runtime));
 const contentManifest={schema:1,files:Object.fromEntries([...files].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([n,b])=>[n,digest(b)]))};
 files.set('PACKAGE-MANIFEST.json',json(contentManifest));
 const parts=[];for(const [n,b]of [...files].sort(([a],[b])=>a<b?-1:a>b?1:0))parts.push(...tarEntry(n,b,['scripts/agora.mjs','examples/host-bridge.mjs'].includes(n)));parts.push(Buffer.alloc(1024));
 const archive=gzipStored(Buffer.concat(parts));fs.writeFileSync(out,archive,{flag:'wx',mode:0o644});
 console.log(JSON.stringify({archive:path.basename(out),sha256:digest(archive),manifestSha256:digest(files.get('PACKAGE-MANIFEST.json')),files:files.size,format:'canonical USTAR+stored-gzip v1'}));
}finally{run('clean');}
