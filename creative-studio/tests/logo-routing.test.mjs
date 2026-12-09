import assert from "node:assert/strict";
import {planRequest} from "../scripts/core.mjs";
const has=(p,k)=>p.modules.includes(k);
const L="logo-design-intelligence";
for(const mode of ["logo","logo-refine","full-brand","refresh"]){
 const p=planRequest({mode});assert.ok(has(p,L));assert.ok(has(p,"identity-studio"));assert.ok(has(p,"goldweight"));assert.equal(p.readOnly,false);
 assert.ok(p.stages.find(s=>s.id==="concepts").skills.includes(L));assert.ok(p.stages.find(s=>s.id==="assurance").skills.includes(L));
}
for(const mode of ["graphic","campaign","motion","packaging","naming","strategy","audit"]){assert.ok(!has(planRequest({mode}),L),mode+" must not redesign logos");}
const a=planRequest({mode:"logo-audit"});assert.equal(a.readOnly,true);assert.ok(has(a,L));assert.ok(!a.stages.some(s=>["identity","concepts","production"].includes(s.id)));
const b=planRequest({mode:"audit",logoScope:true});assert.equal(b.readOnly,true);assert.ok(has(b,L));
assert.equal(planRequest({mode:"logo-refine"}).logoMethod.assetPolicy,"preserve-approved-unless-explicitly-authorized");
assert.equal(planRequest({mode:"product-ui"}).owner,"product-design-os");
assert.ok(planRequest({mode:"logo",church:true}).stages[0].skills.includes("church-visual-identity"));
console.log("Logo specialist routing checks passed");
