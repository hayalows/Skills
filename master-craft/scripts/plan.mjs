import fs from "node:fs";
import { canonicalRole, defaultRole, roles, modes, routingError } from "./routing-policy.mjs";
import { checkExecution, executionPlan } from "./execution.mjs";
import { pathToFileURL } from "node:url";

const hosts = ["none", "unknown", "vercel", "other"];
const flags = ["substantial", "productDesign", "measureProduct", "validateModel", "hostedBuild", "releaseAuthorized", "freshnessRequired", "releaseToolAvailable"];

export function plan(intent, snapshot) {
  if (!modes.includes(intent.mode) || !hosts.includes(intent.host) ||
      flags.some((key) => typeof intent[key] !== "boolean")) {
    throw new Error("Supply a valid mode, host and explicit boolean intent flags");
  }
  const inventory = new Map(snapshot.skills.map((skill) => [skill.path, skill]));
  const readOnly = intent.mode === "inspect" || intent.mode === "answer";
  const release = !readOnly && intent.releaseAuthorized;
  const hosting = !readOnly && (release || intent.hostedBuild);
  const blockers = [];
  const stages = ["baseline"];
  const skills = [];
  const assignedRoles = Object.create(null);
  const proposals = intent.specialists ?? [];
  const explicitSkills = intent.explicitSkills ?? [];
  const requestedRoles = intent.specialistRoles ?? {};
  if (!Array.isArray(proposals) || proposals.some(v => typeof v !== "string") ||
      !Array.isArray(explicitSkills) || explicitSkills.some(v => typeof v !== "string" || !proposals.includes(v)) ||
      !requestedRoles || typeof requestedRoles !== "object" || Array.isArray(requestedRoles)) {
    throw new Error("Invalid specialist selection, explicit override or role map");
  }
  const verified = /^[0-9a-f]{40}$/i.test(snapshot.revision ?? "") &&
    ((snapshot.verified_latest === true && ["git-origin-main", "github-main"].includes(snapshot.source)) ||
      (snapshot.source === "pinned-git-commit" && intent.pinnedRevision === snapshot.revision));

  function select(file, required = false, explicit = false) {
    const skill = inventory.get(file);
    if (!skill || skill.error || !skill.description) {
      if (required) blockers.push("required-skill-unavailable:" + file);
      else throw new Error("Candidate is missing or invalid at the selected revision: " + file);
      return;
    }
    if (file === "master-craft/SKILL.md" || (skill.requires_explicit_invocation && !explicit)) {
      throw new Error("Candidate is recursive or requires explicit invocation: " + file);
    }
    const routing = skill.routing;
    if (routing !== undefined && routingError(routing)) {
      blockers.push("invalid-routing-metadata:" + file);
      return;
    }
    if (routing?.allowed_modes && !routing.allowed_modes.includes(intent.mode)) {
      blockers.push("skill-mode-rejected:" + file + ":" + intent.mode);
      return;
    }
    if (routing?.minimum_complexity === "substantial" && !intent.substantial) {
      const canOverride = routing.explicit_override === true && explicit;
      if (!canOverride) {
        blockers.push("trivial-task-skill-rejected:" + file);
        return;
      }
    }
    if (!skills.includes(file)) skills.push(file);
  }

  if (intent.substantial) select("personal-craft/SKILL.md", true);
  // The host classifies graphic/brand design; do not infer from raw words here.
  if (intent.creativeStudio === true) {
    select("creative-studio/SKILL.md", true);
    if (intent.productDesign) blockers.push("creative-product-scope-conflict");
    const otherLeads=["goldweight","identity-studio","proof-studio","lunour-naming","lunour-brand-strategy","graphic-design-taste"];
    for (const name of otherLeads) if (proposals.includes(name+"/SKILL.md")) blockers.push("creative-duplicate-owner:"+name);
  }
  const selectedPrimary = intent.primarySpecialist;
  const requestedUIOwner = proposals.includes(selectedPrimary) && inventory.get(selectedPrimary)?.routing?.exclusive_role === "ui-lead" &&
    inventory.get(selectedPrimary).routing.roles.includes("lead") && selectedPrimary !== "website-ux-audit/SKILL.md";
  const productOwner = requestedUIOwner ? selectedPrimary : "product-design-os/SKILL.md";
  if (intent.productDesign && !readOnly) select(productOwner, true, explicitSkills.includes(productOwner));
  if (intent.securityReview === true) select("security-audit/SKILL.md", true);
  if (intent.measureProduct) select("product-evidence/SKILL.md", true);
  if (intent.validateModel) select("model-assurance/SKILL.md", true);
  for (const file of proposals) {
    select(file, false, explicitSkills.includes(file));
  }
  if (hosting && intent.host === "vercel") select("vercel-deployment-steward/SKILL.md", true);

  const exclusiveOwners = new Map();
  for (const file of Object.keys(requestedRoles)) {
    if (!skills.includes(file)) blockers.push("role-for-unselected-skill:" + file);
  }
  for (const file of skills) {
    const routing = inventory.get(file)?.routing;
    const allowedRoles = routing?.roles ?? roles;
    let role = Object.hasOwn(requestedRoles, file) ? canonicalRole(requestedRoles[file]) : defaultRole(routing);
    if (!allowedRoles.includes(role)) {
      blockers.push("invalid-specialist-role:" + file);
      // Invalid roles cannot bypass exclusive ownership.
      role = defaultRole(routing);
    }
    assignedRoles[file] = role;
    if (routing?.exclusive_role && role === "lead") {
      if (exclusiveOwners.has(routing.exclusive_role)) {
        const code = "exclusive-role-conflict:" + routing.exclusive_role;
        if (!blockers.includes(code)) blockers.push(code);
      } else exclusiveOwners.set(routing.exclusive_role, file);
    }
    for (const conflict of routing?.conflicts_with ?? []) {
      for (const hit of skills.filter(other => other !== file && (other === conflict || inventory.get(other)?.name === conflict))) {
        const code = "skill-conflict:" + [file, hit].sort().join(":");
        if (!blockers.includes(code)) blockers.push(code);
      }
    }
  }

  const domainPrimary = intent.creativeStudio === true ? "creative-studio/SKILL.md" :
    intent.productDesign && !readOnly ? productOwner : null;
  const primarySpecialist = selectedPrimary ?? domainPrimary;
  if (selectedPrimary !== undefined && (!skills.includes(selectedPrimary) || assignedRoles[selectedPrimary] === "supporting" ||
      (domainPrimary && selectedPrimary !== domainPrimary) ||
      (Object.values(assignedRoles).includes("lead") && assignedRoles[selectedPrimary] !== "lead"))) {
    blockers.push("invalid-primary-specialist");
  }
  const routingBlocked = blockers.length > 0;
  if (intent.mode === "repair" && !routingBlocked) stages.push("reproduce");
  if (intent.measureProduct || intent.validateModel) stages.push("define-evidence");
  if (!routingBlocked && (intent.mode === "repair" || (intent.mode === "create" && !(intent.hostedBuild && intent.existingArtifact === true)))) stages.push("implement");
  if (intent.mode === "inspect") stages.push("inspect");
  stages.push("verify");
  if (readOnly && (intent.releaseAuthorized || intent.hostedBuild)) blockers.push("read-only-host-action-conflict");
  if (intent.mode === "release" && !release) blockers.push("release-authorization-missing");
  if (hosting && ["unknown", "none"].includes(intent.host)) blockers.push("host-unresolved");
  if (hosting && !intent.releaseToolAvailable) blockers.push("host-tool-unavailable");
  if ((hosting || intent.freshnessRequired) && !verified) blockers.push("freshness-unverified");
  if (hosting && blockers.length === 0) {
    stages.push("host-preflight");
    if (intent.hostedBuild) stages.push("hosted-build");
    if (release) stages.push("publish", "verify-production");
  }
  stages.push("report");

  return { revision: snapshot.revision, skills, specialistRoles: assignedRoles, primarySpecialist, stages, blockers };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { intent, snapshot, execution } = JSON.parse(fs.readFileSync(0, "utf8"));
    const route = plan(intent, snapshot);
    if (execution != null) {
      route.execution = checkExecution(route, intent, snapshot, execution);
    } else if (intent.substantial || intent.freshnessRequired || intent.releaseAuthorized || intent.hostedBuild ||
               route.skills.includes("security-audit/SKILL.md")) {
      route.execution = { ...executionPlan(route, intent), state: "unrecorded" };
    }
    console.log(JSON.stringify(route, null, 2));
    if (execution?.results != null && route.execution.state !== "complete") process.exitCode = 2;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
