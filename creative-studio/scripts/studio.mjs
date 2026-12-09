import {readFile,mkdir,writeFile,readdir} from "node:fs/promises";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import {planRequest,adapters,auditBrand} from "./core.mjs";
import {makeCraft} from "./craft.mjs";
import {reviewCreative} from "./review.mjs";
const [cmd,input,out]=process.argv.slice(2);
const root=fileURLToPath(new URL("../..",import.meta.url));
const hash=s=>createHash("sha256").update(s).digest("hex");
try{
 if(!input||!["plan","prepare","build"].includes(cmd)||(cmd!=="plan"&&!out))throw Error("Usage: studio.mjs plan request.json | prepare/build brand.json output-dir");
 const raw=await readFile(input,"utf8"),data=JSON.parse(raw);
 if(cmd==="plan")console.log(JSON.stringify(planRequest(data),null,2));
 else{
  const a=adapters(data),audit=auditBrand(data);
  if(!audit.pass)throw Error("Declared text colour pair fails");
  if(cmd==="build")await mkdir(out,{recursive:false});else await mkdir(out,{recursive:true});
  const files={"identity.json":a.identity,"goldweight.json":a.goldweight,"tokens.json":a.tokens,"compatibility.json":a.compatibility,"audit.json":audit,...Object.fromEntries(a.proof.map((p,i)=>["proof-"+i+".json",p]))};
  for(const [name,value] of Object.entries(files))await writeFile(join(out,name),JSON.stringify(value,null,2)+"\n");
  if(cmd==="prepare"){console.log(JSON.stringify({status:"prepared-not-rendered",files:Object.keys(files),contrastPass:true},null,2));}
  else{
   const native=spawnSync(process.execPath,[join(root,"identity-studio/scripts/studio.mjs"),"build",join(out,"identity.json"),join(out,"lab")],{encoding:"utf8",timeout:60000});
   if(native.status!==0)throw Error("Native Identity Studio failed: "+String(native.stderr||native.error||"unknown").slice(0,1000));
   const nativeAudit=JSON.parse(await readFile(join(out,"lab","audit.json"),"utf8"));
   const craft=makeCraft(data);
   for(const [name,value] of Object.entries(craft))await writeFile(join(out,name),value);
   const evidence={};for(const name of [...Object.keys(files),...Object.keys(craft),"lab/audit.json","lab/manifest.json"])evidence[name]=hash(await readFile(join(out,name)));
   const manifest={status:"prototype",inputHash:hash(raw),files:evidence,native:{identity:"executed",goldweight:"input prepared; checker and renderer not executed",proof:"input prepared; renderer not executed"},pending:["run differential render audit for every declared essential layer","inspect actual PDF pages","visual raster inspection","independent audience review","physical proof","font and name clearance"],motion:"storyboard only",packaging:"conceptual dieline only"};
   await writeFile(join(out,"build-manifest.json"),JSON.stringify(manifest,null,2));
   const rubric=[{id:"file-integrity",weight:35,method:"deterministic",min:100,required:true,source:"file-verifier"},{id:"contrast",weight:35,method:"deterministic",min:100,required:true,source:"contrast-verifier"},{id:"audience",weight:30,method:"human",min:75,required:true,source:"human-review"}];
   const review=await reviewCreative({runId:"studio-"+hash(raw).slice(0,16),input:{inputHash:hash(raw)},worker:async()=>({files:evidence}),rubric,threshold:85,maxRepairs:0,verifiers:{"file-verifier":{method:"deterministic",independent:true,check:async({candidate})=>{let ok=true;for(const [name,h] of Object.entries(candidate.files)){if(hash(await readFile(join(out,name)))!==h)ok=false}return {score:ok?100:0,evidence:[{ref:"build-manifest.json",detail:"Recomputed SHA-256 for "+Object.keys(candidate.files).length+" generated files."}]}}},"contrast-verifier":{method:"deterministic",independent:true,check:()=>({score:audit.pass&&nativeAudit.pairings.every(p=>p.pass)?100:0,evidence:[{ref:"audit.json and lab/audit.json",detail:"All declared normal/large text roles evaluated by both engines."}]})}}});
   await writeFile(join(out,"review.json"),JSON.stringify(review,null,2));
   console.log(JSON.stringify({status:"prototype-built",native:manifest.native,files:Object.keys(evidence).length,review:review.status,coverage:review.best?.review.coverage},null,2));
  }
 }
}catch(e){console.error(e.message);process.exitCode=1}
