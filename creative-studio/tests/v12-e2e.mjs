import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {fileURLToPath} from "node:url";
const root=fileURLToPath(new URL("../",import.meta.url)),tmp=mkdtempSync(join(tmpdir(),"creative-v12-")),cli=join(root,"scripts/studio.mjs");
const run=(...a)=>spawnSync(process.execPath,[cli,...a],{encoding:"utf8"});
const b=JSON.parse(readFileSync(join(root,"examples/relay.json"),"utf8"));
try{
 const other=structuredClone(b);other.name="Rela";other.craft.wordmark.glyphs.pop();other.craft.artDirection.headlineLines=["A NEW","WAY TO LEARN."];other.craft.artDirection.descriptor="Learning supplies";other.craft.artDirection.symbolTitle="The open seam";other.craft.artDirection.worldHeadline="MAKE SPACE.";other.craft.artDirection.action="Explore supplies [CONTACT]";other.craft.artDirection.headline="A NEW WAY TO LEARN.";other.tagline="Make space.";other.idea="A fictional supply studio.";const input=join(tmp,"other.json");writeFileSync(input,JSON.stringify(other));
 const out=join(tmp,"out"),r=run("build",input,out);assert.equal(r.status,0,r.stderr);
 const poster=readFileSync(join(out,"poster.svg"),"utf8"),board=readFileSync(join(out,"board.svg"),"utf8");
 assert.ok(poster.includes("WAY TO LEARN.")&&poster.includes("Learning supplies")&&poster.includes("Explore supplies"));assert.ok(!poster.includes("Mobile bicycle repair")&&!poster.includes("BACK ON"));assert.ok(board.includes("The open seam")&&board.includes("MAKE SPACE."));console.log("PASS second brief does not inherit first brand copy");
 const bad=structuredClone(b);bad.craft.wordmark.glyphs[0].letter="Z";const bp=join(tmp,"bad.json");writeFileSync(bp,JSON.stringify(bad));assert.notEqual(run("prepare",bp,join(tmp,"bad")).status,0);console.log("PASS wrong wordmark spelling rejected");
 const bad2=structuredClone(b);bad2.craft.illustration.layers.push(bad2.craft.illustration.layers[0]);const p2=join(tmp,"bad2.json");writeFileSync(p2,JSON.stringify(bad2));assert.notEqual(run("prepare",p2,join(tmp,"bad2")).status,0);console.log("PASS duplicate illustration layer rejected");
 const bad3=structuredClone(b);bad3.craft.artDirection.headlineLines=[""] ;const p3=join(tmp,"bad3.json");writeFileSync(p3,JSON.stringify(bad3));assert.notEqual(run("prepare",p3,join(tmp,"bad3")).status,0);console.log("PASS empty headline rejected");
 console.log("4 v1.2 CLI scenarios passed");
}finally{rmSync(tmp,{recursive:true,force:true})}
