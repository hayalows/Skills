import {runEvidenceWorkflow} from "../../agent-team-architect/scripts/evidence-workflow.mjs";
// Host supplies trusted actual verifier adapters, not worker-authored evidence.
export async function reviewCreative(config){return runEvidenceWorkflow({...config,maxRepairs:Math.min(2,config.maxRepairs??2)});}
