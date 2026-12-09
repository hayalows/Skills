import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {shotBrief} from "../scripts/shot-brief.mjs";
const q=JSON.parse(readFileSync(new URL("../examples/visual-shot.json",import.meta.url)));
test("actual proposition and composition carried to provider-neutral shot",()=>{const r=shotBrief(q.brand,q.shot);assert.ok(r.prompt.includes(q.brand.signature)&&r.prompt.includes(q.shot.composition));assert.ok(r.prompt.includes("Leave the protected logo"));assert.deepEqual(r.postProduction.copy,q.shot.copy);assert.equal(r.status,"brief-prepared-not-generated");});
test("existing brand cannot invent logo",()=>{const b={...q.brand,existingBrand:true};assert.throws(()=>shotBrief(b,q.shot));b.master={id:"original",sha256:"a".repeat(64)};assert.equal(shotBrief(b,q.shot).postProduction.logoPolicy,"place-verified-original");});
test("missing creative direction blocked",()=>assert.throws(()=>shotBrief(q.brand,{...q.shot,composition:""})));

test("physical application requests require clean plane and review",()=>{const r=shotBrief(q.brand,{...q.shot,surface:"packaging"});assert.equal(r.mockupPreflight.required,true);assert.ok(r.prompt.includes("No folds, seams"));assert.equal(r.referenceHandoff.requiresLockedMasterBeforeBrandedOutput,true);});
