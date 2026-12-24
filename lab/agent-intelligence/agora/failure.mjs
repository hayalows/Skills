// Recursive failure-recovery routing (Phase IV).
// Classify by observable signal, then route to a distinct recovery strategy.

export const FAILURE_CATEGORIES = [
  'incorrect_assumption', 'insufficient_information', 'reasoning_error',
  'calculation_error', 'implementation_defect', 'missing_dependency',
  'coordination_failure', 'incorrect_integration', 'context_loss',
  'verification_failure', 'resource_exhaustion', 'tool_failure',
  'ambiguous_instructions', 'missing_deliverable',
];

const RECOVERY = {
  incorrect_assumption: 'independent_reformulation',
  insufficient_information: 'evidence_specialist',
  reasoning_error: 'alternative_decomposition',
  calculation_error: 'deterministic_recomputation',
  implementation_defect: 'targeted_repair_with_tests',
  missing_dependency: 'dependency_reorder',
  coordination_failure: 'single_owner_remerge',
  incorrect_integration: 'artifact_diff_and_remerge',
  context_loss: 'checkpoint_restore',
  verification_failure: 'independent_replication',
  resource_exhaustion: 'stop_and_report_partial',
  tool_failure: 'bounded_retry_then_alternate_tool',
  ambiguous_instructions: 'precedence_rule_lookup',
  missing_deliverable: 'deliverable_existence_check_and_rewrite',
};

export function classifyFailure(sig = {}) {
  if (sig.toolError) return 'tool_failure';
  if (sig.deliverableMissing) return 'missing_deliverable';
  if (sig.budgetExhausted) return 'resource_exhaustion';
  if (sig.testsFail && sig.wrongAssumption) return 'incorrect_assumption';
  if (sig.testsFail) return 'implementation_defect';
  if (sig.numericMismatch) return 'calculation_error';
  if (sig.missingInput) return 'insufficient_information';
  if (sig.blockedByDependency) return 'missing_dependency';
  if (sig.mergeConflict) return 'incorrect_integration';
  if (sig.agentsDisagree) return 'coordination_failure';
  if (sig.checkpointTorn) return 'context_loss';
  if (sig.verifierDisagrees) return 'verification_failure';
  if (sig.specContradicts) return 'ambiguous_instructions';
  if (sig.logicFlaw) return 'reasoning_error';
  return 'reasoning_error';
}

export function recoveryFor(category) {
  if (!FAILURE_CATEGORIES.includes(category)) throw new Error(`bad category ${category}`);
  return RECOVERY[category];
}

// Never route to "same agent retries same approach": every recovery names a
// structurally different action (different agent, method, or evidence source).
export function recoveryPlan(category, attemptHistory = []) {
  const strategy = recoveryFor(category);
  const repeated = attemptHistory.filter(a => a.strategy === strategy).length;
  return {
    category, strategy,
    escalate: repeated >= 1,
    note: repeated >= 1
      ? 'strategy already failed once; escalate to independent replication with a different decomposition'
      : 'first use of this recovery strategy',
  };
}
