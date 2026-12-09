import {readFile,mkdir,writeFile} from "node:fs/promises";
import {join} from "node:path";
import {audit,tokens,blindPacket,sheet,markSVG,validate} from "./engine.mjs";
const [cmd,input,out,seed="1"]=process.argv.slice(2);
if(!["audit","build"].includes(cmd)||!input||(cmd==="build"&&!out)){console.error("Usage: node scripts/studio.mjs audit brief.json | build brief.json output [seed]");process.exit(2)}
try {
const b=validate(JSON.parse(await readFile(input,"utf8")));
const report=audit(b);
if(cmd==="audit"){console.log(JSON.stringify(report,null,2));process.exit(report.pairings.every(x=>x.pass)?0:1)}
await mkdir(join(out,"concepts"),{recursive:true});await mkdir(join(out,"jury"),{recursive:true});
const files=[];
async function save(p,v){await writeFile(join(out,p),v);files.push(p)}
for(const c of b.concepts){await save("concepts/"+c.id+".svg",markSVG(c));await save("concepts/"+c.id+"-reverse.svg",markSVG(c,"#ffffff","#171717"))}
const plates=blindPacket(b,seed);for(const p of plates)await save("jury/"+p.plate+".svg",p.svg);
await save("jury/README.txt","Review ONLY the plates without the designer's brief. What category, audience, quality, memorable feature and unintended symbol do you see? Record answers before seeing rationale. Do not share the parent folder.");
await save("private-jury-key.json",JSON.stringify(plates.map(({plate,id})=>({plate,id})),null,2));
await save("concept-sheet.svg",sheet(b));await save("tokens.css",tokens(b));await save("audit.json",JSON.stringify(report,null,2));
await save("manifest.json",JSON.stringify({status:"exploratory concepts; not approved identity",files:[...files,"manifest.json"],pending:report.pending},null,2));
console.log(JSON.stringify({output:out,files:files.length,contrastPass:report.pairings.every(x=>x.pass)},null,2));
} catch(e){console.error(e.message);process.exitCode=1}
