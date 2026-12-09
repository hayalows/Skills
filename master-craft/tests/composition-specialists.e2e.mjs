import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {plan} from "../scripts/plan.mjs";
const inv=JSON.parse(execFileSync(process.execPath,[fileURLToPath(new URL("../scripts/inventory.mjs",import.meta.url)),"--local","--json"],{encoding:"utf8"}));
const paths=["form-and-signal/SKILL.md","human-poster-craft/SKILL.md"];
for(const path of paths){const s=inv.skills.find(s=>s.path===path);assert.ok(s?.description);assert.equal(s.routing.default_role,"specialist");}
const p=plan({mode:"create",host:"none",substantial:true,productDesign:false,measureProduct:false,validateModel:false,hostedBuild:false,releaseAuthorized:false,freshnessRequired:false,releaseToolAvailable:false,creativeStudio:true,specialists:paths},inv);
assert.deepEqual(p.blockers,[]);assert.ok(p.skills.includes("creative-studio/SKILL.md"));for(const path of paths){assert.ok(p.skills.includes(path));assert.equal(p.specialistRoles[path],"specialist");}
