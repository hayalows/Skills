import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {retrieve,inspectDNA} from "../scripts/dna.mjs";import {cartonSVG} from "../scripts/carton.mjs";import {makeCraft} from "../scripts/craft.mjs";
const dna=JSON.parse(readFileSync(new URL("../examples/dna-lab.json",import.meta.url)));
const fixture=JSON.parse(readFileSync(new URL("../examples/relay.json",import.meta.url)));
test("reference relevance and provenance",()=>{const r=retrieve("rhythm");assert.ok(r.length);assert.ok(r.every(x=>["gemini-imported-lead","visual-inspected"].includes(x.evidence)&&x.matched.length));});
test("African filter",()=>assert.ok(retrieve("typography",{region:"africa"}).every(x=>x.region==="africa")));
test("query bounds",()=>{assert.throws(()=>retrieve(""));assert.throws(()=>retrieve("rhythm",{limit:100}));});
test("no invented taste score",()=>{let r=inspectDNA(dna);assert.equal(r.tasteScore,null);assert.equal(r.status,"review-required");assert.equal(r.missingPhases.length,3);});
test("collapsed mechanism diagnostic",()=>{const d=structuredClone(dna);d.routes.forEach(x=>x.family="same family");assert.ok(inspectDNA(d).structuralIssues.some(x=>x.code==="concept-collapse"));});
test("missing surface proofs",()=>assert.ok(inspectDNA(dna).structuralIssues.some(x=>x.code==="surface-coverage")));
test("duplicate routes",()=>{const d=structuredClone(dna);d.routes.push(d.routes[0]);assert.throws(()=>inspectDNA(d));});
test("invalid carton dimensions",()=>{for(const width of [-1,NaN,Infinity,5,501])assert.throws(()=>cartonSVG({width,height:80,depth:30,glue:12,bleed:3}));});
test("net is explicitly prototype with fold cuts",()=>{const s=cartonSVG({width:80,height:120,depth:40,glue:18,bleed:3});assert.ok(s.includes("PROTOTYPE ONLY")&&s.includes("stroke-dasharray"));assert.ok(!s.includes("GS1"));});
test("legacy illustration surface roles changed",()=>{const a=makeCraft(fixture);assert.ok(a["poster.svg"].includes('id="frame"'));assert.ok(a["board.svg"].includes('id="wheel-left"'));assert.ok(a["board.svg"].includes('stroke-width="1"'));});

test("explicit poster typography and no internal status label",()=>{const a=makeCraft(fixture)["poster.svg"];assert.ok(a.includes('font-family="Inter"'));assert.ok(!a.includes("fictional / proposal"));});
