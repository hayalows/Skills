import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url));
const tmp=mkdtempSync(join(tmpdir(),"creative-studio-"));
const cli=join(root,"scripts/studio.mjs"),fixture=join(root,"examples/relay.json");
let count=0;
function check(ok,label){assert.ok(ok,label);count++;console.log("PASS "+label)}
function run(...args){return spawnSync(process.execPath,[cli,...args],{encoding:"utf8"})}
try{
 for(const mode of ["naming","strategy","full-brand","refresh","graphic","campaign","illustration","mascot","packaging","motion","audit","product-ui"]){
  const req=join(tmp,"request.json");writeFileSync(req,JSON.stringify({mode,needsName:false}));
  const res=run("plan",req);check(res.status===0,mode+" CLI succeeds");
  const p=JSON.parse(res.stdout);check(mode==="product-ui"?p.owner==="product-design-os":p.owner==="creative-studio",mode+" owner");
  if(["graphic","campaign","motion","audit"].includes(mode))check(!p.modules.includes("lunour-naming"),mode+" skips naming");
 }
 const out=join(tmp,"out"),res=run("prepare",fixture,out);check(res.status===0,"prepare actual adapter files");
 const read=n=>JSON.parse(readFileSync(join(out,n),"utf8"));
 check(read("audit.json").pass,"declared text roles pass");check(read("identity.json").name==="Relay","identity name");check(read("goldweight.json").market.competitors.length===0,"synthetic competitor excluded");check(read("proof-0.json").palette.accent==="#3449AA","explicit application accent role");
 const defaultBrand=JSON.parse(readFileSync(fixture,"utf8"));delete defaultBrand.applications[0].proofAccentRole;const dp=join(tmp,"default-brand.json"),doDir=join(tmp,"default-out");writeFileSync(dp,JSON.stringify(defaultBrand));check(run("prepare",dp,doDir).status===0,"default accent prepare");check(JSON.parse(readFileSync(join(doDir,"proof-0.json"),"utf8")).palette.accent==="#D8EE52","default proof palette preserved");check(read("tokens.json").color.signal.$type==="color","typed colour token");
 const lab=spawnSync(process.execPath,[join(root,"../identity-studio/scripts/studio.mjs"),"build",join(out,"identity.json"),join(tmp,"lab")],{encoding:"utf8"});check(lab.status===0,"real Identity Studio CLI handoff");
 check(JSON.parse(readFileSync(join(tmp,"lab","audit.json"),"utf8")).pairings.every(p=>p.pass),"native engine contrast");
 console.log(count+" CLI checks passed");
}finally{rmSync(tmp,{recursive:true,force:true})}
