import {fileURLToPath} from "node:url";
import {join,resolve} from "node:path";
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,existsSync,statSync} from "node:fs";
import {tmpdir} from "node:os";
import {spawnSync} from "node:child_process";
const root=fileURLToPath(new URL("../..",import.meta.url));
const out=process.argv[2]?resolve(process.argv[2]):join(mkdtempSync(join(tmpdir(),"creative-native-")),"relay");
const py=process.env.CREATIVE_STUDIO_PYTHON||"python3",logs=[];
function run(program,args,label,strict=true){
 const r=spawnSync(program,args,{encoding:"utf8",timeout:120000,maxBuffer:4*1024*1024});
 logs.push({label,status:r.status,stderr:(r.stderr||"").slice(-3000),stdout:(r.stdout||"").slice(-3000)});
 if(strict&&r.status!==0)throw Error(label+" failed: "+(r.stderr||r.stdout||r.error||"unknown").toString().slice(-1000));
 return r;
}
try{
 run(process.execPath,[join(root,"creative-studio/scripts/studio.mjs"),"build",join(root,"creative-studio/examples/relay.json"),out],"Creative Studio build");
 const b=JSON.parse(readFileSync(join(out,"goldweight.json"),"utf8"));
 const compat=JSON.parse(readFileSync(join(out,"compatibility.json"),"utf8"));
 if(!compat.goldweightAccent)throw Error("Goldweight renderer incompatible with declared roles");
 const gw=join(root,"goldweight/scripts"),proof=join(root,"proof-studio/scripts"),font=join(root,"goldweight/assets/fonts/Inter-Variable.ttf");
 b.logos={primary:"mark.svg",on_dark:"mark-reverse.svg",on_accent:"mark.svg",accent:"mark.svg"};
 b.type={display:{family:"Inter",file:font,use:"Headlines",classification:"sans",case:"mixed",weight:760},body:{family:"Inter",file:font,use:"Reading and labels",classification:"sans",case:"mixed",weight:430}};
 b.tests={blind:{status:"not-run"},stress_sheet:"stress/sheet.png"};
 const nativeBrand=join(out,"native-goldweight.json");writeFileSync(nativeBrand,JSON.stringify(b,null,2));
 run(py,[join(gw,"glyph_check.py"),font,"--sets","ghana","--text","GH₵ ƐɛƆɔ"],"Goldweight native glyph check");
 run(py,[join(gw,"stress_test.py"),join(out,"mark.svg"),"--ink",b.ink,"--paper",b.paper,"--accent",b.accent,"--out",join(out,"stress")],"Goldweight native stress");
 run(py,[join(gw,"check_brand.py"),nativeBrand,"--json",join(out,"native-goldweight-checks.json")],"Goldweight native checker");
 run(py,[join(gw,"render.py"),nativeBrand,"--out",join(out,"goldweight-native"),"--pages"],"Goldweight native book");
 run(py,[join(proof,"compose.py"),join(out,"proof-0.json"),"--out",join(out,"proof-native")],"Proof Studio native render");
 const layout=join(out,"proof-native/proof-0.layout.json"),png=join(out,"proof-native/proof-0.png");
 run(py,[join(proof,"lint.py"),layout,"--image",png,"--strict"],"Proof Studio native lint");
 run(py,[join(proof,"analyse.py"),png,"--layout",layout,"--json",join(out,"proof-native/analysis.json")],"Proof Studio native analysis");
 const outputs=["goldweight-native/board.png","goldweight-native/book.pdf","stress/sheet.png","native-goldweight-checks.json","proof-native/proof-0.png","proof-native/proof-0.layout.json","proof-native/analysis.json"];
 for(const p of outputs)if(!existsSync(join(out,p))||statSync(join(out,p)).size===0)throw Error("Missing native artifact "+p);
 writeFileSync(join(out,"native-receipts.json"),JSON.stringify({status:"executed-fixture",logs,outputs,pending:["inspect rendered visuals","independent audience review","actual market and print proofs"]},null,2));
 console.log("PASS native Goldweight + Proof Studio fixture; "+outputs.length+" nonempty outputs; "+out);
}catch(e){if(existsSync(out))writeFileSync(join(out,"native-receipts.json"),JSON.stringify({status:"failed",error:e.message,logs},null,2));console.error(e.message);process.exitCode=1}
