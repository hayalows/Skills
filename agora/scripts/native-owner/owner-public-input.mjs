import fs from 'node:fs';import path from 'node:path';
const ok=(x,m)=>{if(!x)throw Error(m)};
// Bounded user-designated public files only, outside the live SQLite root.
// Reads occur BEFORE any writer/checker transaction and never raw DB FDs.
const meta=s=>[s.dev,s.ino,s.nlink,s.size,s.mtimeNs,s.ctimeNs].join(':');
export function readSmall(file,max,root,{allowEmpty=false}={}){
 const p=path.resolve(file),rel=path.relative(root,p);ok(rel.startsWith('..'+path.sep)&&!path.isAbsolute(rel),'public input must be outside the run root on its own filesystem');
 const st=fs.lstatSync(p,{bigint:true});ok(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1n&&st.ino>0n&&(allowEmpty?st.size>=0n:st.size>0n)&&st.size<=BigInt(max)&&st.dev===fs.lstatSync(root,{bigint:true}).dev&&fs.realpathSync.native(p)===p,'bounded canonical nonlinked same-device public input file required');
 const flags=fs.constants.O_RDONLY|(process.platform==='win32'?0:(fs.constants.O_NOFOLLOW??0)),fd=fs.openSync(p,flags);try{
  ok(meta(fs.fstatSync(fd,{bigint:true}))===meta(st),'public input incarnation changed');const b=Buffer.alloc(Number(st.size)+1);let off=0;
  while(off<b.length){const n=fs.readSync(fd,b,off,b.length-off,null);if(n===0)break;off+=n;}
  ok(off===Number(st.size)&&meta(fs.fstatSync(fd,{bigint:true}))===meta(st)&&meta(fs.lstatSync(p,{bigint:true}))===meta(st)&&fs.realpathSync.native(p)===p,'public input changed or exceeded bound');return b.subarray(0,off);
 }finally{fs.closeSync(fd)}
}
