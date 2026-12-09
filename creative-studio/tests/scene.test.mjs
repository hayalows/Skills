import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {compileScene} from "../scripts/scene.mjs";
const s=JSON.parse(readFileSync(new URL("../examples/scene-study.json",import.meta.url)));
test("author-defined layout and font retained",()=>{let r=compileScene(s);assert.ok(r.svg.includes('font-family="Inter"'));assert.ok(r.svg.includes('id="groove-2"'));assert.deepEqual(r.required,s.required);});
test("cannot substitute undeclared colour",()=>{let b=structuredClone(s);b.layers[0].fill="missing";assert.throws(()=>compileScene(b));});
test("cannot silently omit layer",()=>{let b=structuredClone(s);b.layers.pop();assert.throws(()=>compileScene(b));});
test("unsafe path rejected",()=>{let b=structuredClone(s);b.layers[1].d="M0 0 invalid";assert.throws(()=>compileScene(b));});
test("text escaped and explicit font enforced",()=>{let b=structuredClone(s);b.layers[0].text="A & B";assert.ok(compileScene(b).svg.includes("A &amp; B"));b.layers[0].fontRole="none";assert.throws(()=>compileScene(b));});
