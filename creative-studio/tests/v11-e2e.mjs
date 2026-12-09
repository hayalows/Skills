import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync,readFileSync,writeFileSync,existsSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url)),tmp=mkdtempSync(join(tmpdir(),"creative-v11-"));
const cli=join(root,"scripts/studio.mjs");
const run=(...a)=>spawnSync(process.execPath,[cli,...a],{encoding:"utf8"});
const fixture=JSON.parse(readFileSync(join(root,"examples/relay.json"),"utf8"));
let n=0;const check=(x,label)=>{assert.ok(x,label);n++;console.log("PASS "+label)};
const save=(name,value)=>{const p=join(tmp,name+".json");writeFileSync(p,JSON.stringify(value));return p};
try{
 for(const [name,mutate] of [
  ["duplicate facts",b=>b.facts.push(b.facts[0])],
  ["duplicate concept",b=>b.concepts.push(b.concepts[0])],
  ["missing accent pair",b=>b.pairings=b.pairings.filter(p=>p.bg!==b.roles.accent)],
  ["protected approved asset without verified baseline",b=>{b.status="approved";b.protectedAssets=[{path:"logo.svg",sha256:"0".repeat(64)}]}],
  ["malicious glyph path",b=>b.craft.wordmark.glyphs[0].d='M0 0"><script>x</script>'],
  ["invalid dieline",b=>b.craft.carton.width=-2]
 ]){const b=structuredClone(fixture);mutate(b);check(run("prepare",save(name.replaceAll(" ","-"),b),join(tmp,"out-"+n)).status!==0,name+" rejected")}
 const dark=structuredClone(fixture);dark.roles.accent="cobalt";dark.roles.onAccent="paper";
 const d=run("prepare",save("dark",dark),join(tmp,"dark"));check(d.status===0,"dark accent actual light text passes");
 check(JSON.parse(readFileSync(join(tmp,"dark","compatibility.json"),"utf8")).goldweightAccent===false,"legacy Goldweight incompatibility flagged");
 const out=join(tmp,"build");const result=run("build",join(root,"examples/relay.json"),out);
 check(result.status===0,"build runs actual native identity engine and original craft modules");
 for(const file of ["wordmark.svg","illustration.svg","carton-dieline.svg","poster.svg","board.svg","brand-book.html","motion-plan.json","build-manifest.json","review.json","lab/audit.json"])check(existsSync(join(out,file)),file+" emitted");
 const review=JSON.parse(readFileSync(join(out,"review.json"),"utf8"));check(review.status==="unverified"&&review.best.review.score===null,"no independent human evidence means unverified");
 check(review.best.review.coverage===70,"technical evidence covers 70% of locked demo rubric");
 check(!readFileSync(join(out,"wordmark.svg"),"utf8").includes("<text"),"custom lettering uses paths only");
 check(run("build",join(root,"examples/relay.json"),out).status!==0,"refuse overwrite");
 const req=save("request",{mode:"graphic",church:true,delegationAuthorized:true,independentAgentsAvailable:false});
 const p=JSON.parse(run("plan",req).stdout);check(p.delegation==="sequential"&&p.stages[0].skills.includes("church-visual-identity"),"church rules and no imaginary agents");
 // Actual Master Craft planner entrypoint, with clearly synthetic inventory fixture.
 const m=join(root,"../master-craft/scripts/plan.mjs");
 const intent={mode:"create",host:"none",substantial:false,productDesign:false,measureProduct:false,validateModel:false,hostedBuild:false,releaseAuthorized:false,freshnessRequired:false,releaseToolAvailable:false,creativeStudio:true};
 const snapshot={revision:"fixture",skills:[{path:"creative-studio/SKILL.md",name:"creative-studio",description:"creative",routing:{roles:["lead","specialist"],default_role:"lead",exclusive_role:"creative-domain-lead"}},{path:"goldweight/SKILL.md",name:"goldweight",description:"brand"},{path:"product-design-os/SKILL.md",name:"product-design-os",description:"product"}]};
 const route=x=>JSON.parse(spawnSync(process.execPath,[m],{input:JSON.stringify({intent:x,snapshot}),encoding:"utf8"}).stdout);
 check(route(intent).skills.includes("creative-studio/SKILL.md"),"Master Craft selects Creative Studio");
 check(route({...intent,creativeStudio:false,specialists:["goldweight/SKILL.md"],explicitSkills:["goldweight/SKILL.md"]}).skills.includes("goldweight/SKILL.md"),"standalone skill retained");
 check(route({...intent,productDesign:true}).blockers.includes("creative-product-scope-conflict"),"product UI scope conflict blocks");
 console.log(n+" v1.1 CLI checks passed");
}finally{rmSync(tmp,{recursive:true,force:true})}
