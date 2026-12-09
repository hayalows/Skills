import {readFile,mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {planRequest,adapters,auditBrand} from "./core.mjs";
const [cmd,input,out]=process.argv.slice(2);
try{
 if(!input||!["plan","prepare"].includes(cmd)||(cmd==="prepare"&&!out))throw Error("Usage: studio.mjs plan request.json | prepare brand.json output-dir");
 const data=JSON.parse(await readFile(input,"utf8"));
 if(cmd==="plan")console.log(JSON.stringify(planRequest(data),null,2));
 else{
  const a=adapters(data),audit=auditBrand(data);
  await mkdir(out,{recursive:true});
  const files={"identity.json":a.identity,"goldweight.json":a.goldweight,"tokens.json":a.tokens,"compatibility.json":a.compatibility,"audit.json":audit,...Object.fromEntries(a.proof.map((p,i)=>["proof-"+i+".json",p]))};
  for(const [name,value] of Object.entries(files))await writeFile(join(out,name),JSON.stringify(value,null,2)+"\n");
  console.log(JSON.stringify({status:"prepared-not-rendered",files:Object.keys(files),contrastPass:audit.pass},null,2));if(!audit.pass)process.exitCode=1;
 }
}catch(e){console.error(e.message);process.exitCode=1}
