import test from "node:test";
import assert from "node:assert/strict";
import {planRequest} from "../scripts/core.mjs";
import {existsSync} from "node:fs";
const has=(p,id)=>p.stages.find(s=>s.id===id)?.skills.includes("flyer-carousel");
test("carousel routes retain static art and add the specialist",()=>{
 for(const q of [{mode:"carousel"},{mode:"graphic",carousel:true},{mode:"campaign",carousel:true}]){
  const p=planRequest(q);
  assert.equal(p.owner,"creative-studio");
  for(const stage of ["intake","art","production","assurance"]) assert.ok(has(p,stage),stage);
  assert.ok(p.modules.includes("flyer-carousel"));
  assert.ok(p.stages.find(s=>s.id==="art").skills.includes("form-and-signal"));
  assert.ok(p.stages.find(s=>s.id==="art").skills.includes("graphic-design-taste"));
  assert.equal(p.carouselMethod.status,"planned-not-executed");
  assert.equal(p.carouselMethod.exportGate,"explicit approval of current storyboard revision");
  assert.equal(p.carouselMethod.defaultWidth,1080);
  assert.equal(p.carouselMethod.defaultHeight,1350);
 }
});
test("protected and church carousel retain safeguards",()=>{
 const p=planRequest({mode:"carousel",existingBrand:true,church:true});
 assert.equal(p.production.identityPolicy,"preserve-exact");
 assert.ok(p.stages.find(s=>s.id==="intake").skills.includes("church-visual-identity"));
 assert.ok(p.stages.some(s=>s.id==="assets"));
 assert.ok(has(p,"visual-concepts"));
});
test("ordinary work does not load carousel specialist",()=>{
 for(const mode of ["graphic","campaign","logo","logo-audit","full-brand","audit","product-ui"]){
  const p=planRequest({mode});
  assert.ok(!p.modules.includes("flyer-carousel"));
  assert.equal(p.carouselMethod,undefined);
 }
 assert.ok(!planRequest({mode:"logo",carousel:true}).modules.includes("flyer-carousel"));
});
test("skill exists at declared path",()=>{
 assert.ok(existsSync(new URL("../../flyer-carousel/SKILL.md",import.meta.url)));
});
