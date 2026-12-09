import test from "node:test";
import assert from "node:assert/strict";
import {imageHandoff} from "../scripts/image-handoff.mjs";
test("new scene does not invent reference",()=>{const r=imageHandoff({freshGenerationAvailable:true});assert.equal(r.action,"generate-new-scene");assert.equal(r.referenceId,null);});
test("local path is not host attachment",()=>assert.equal(imageHandoff({intent:"edit",editingAvailable:true,reference:{id:"/mnt/data/logo.png",hostConfirmed:true,userIdentified:true}}).action,"request-reference"));
test("unconfirmed image rejected",()=>assert.equal(imageHandoff({intent:"reference-guided-scene",editingAvailable:true,reference:{id:"example",hostConfirmed:false,userIdentified:true}}).status,"blocked-image-target"));
test("identified confirmed reference accepted for planning",()=>assert.equal(imageHandoff({intent:"edit",editingAvailable:true,reference:{id:"fixture-reference",hostConfirmed:true,userIdentified:true}}).action,"edit-reference"));
test("target rejection stops further image calls",()=>assert.equal(imageHandoff({freshGenerationAvailable:true,previousError:"missing-image-target"}).action,"stop-image-calls"));
test("unsupported generation labelled unavailable",()=>assert.equal(imageHandoff().status,"image-unavailable"));
