# AGORA mathematical formulation

## Decision problem

A task is a dependency graph G = (V, E) with node types (objective,
subproblem, hypothesis, evidence, constraint, implementation, experiment,
verification, contradiction, failed approach, repair, deliverable). The
orchestrator repeatedly chooses an allocation action a (spawn a worker,
spawn a verifier, spawn an independent attempt, repair, or stop) under a
budget B. Each action costs c(a) (tokens converted at a fixed price, plus a
time penalty) and produces evidence that updates node states.

Objective (expected utility):

  U = P(success | policy) * V - lambda_c * E[cost] - lambda_t * E[time]
      - lambda_r * P(undetected failure)

V is task value (1 in the pilot). A policy pi maps observable state s to
actions. The practical question is not whether more agents help in the
abstract, but the marginal value of the next action:

  MV(a | s) = E[U | s, take a] - E[U | s, stop]

Spawn a only if MV(a | s) > 0.

## Observable state (no self-reported confidence)

s = (failedTests, disagreement, unresolvedConstraints, graphComplexity,
verified, histSuccess, budgetLeft). graphComplexity is computed from the
graph (critical-path length and constraint density, normalised to [0,1]).

Estimated probability the current artifact is wrong:

  pWrong = clamp(0.05 + 0.45*complexity
           + min(0.30, 0.15*failedTests)
           + min(0.25, 0.10*disagreement)
           + min(0.20, 0.05*unresolved), 0, 0.95)
  if verified: pWrong *= 0.15

P(extra independent agent fixes it | wrong):

  pFix = histSuccess if measured, else 0.35 (prior; errors partially correlated)

Expected gain and net value:

  gain(a) = pWrong * pFix * V
  MV(a)   = gain(a) - c(a)

This is a value-of-information rule: an agent is recruited only when the
probability it changes the outcome, times task value, exceeds its cost.
Deterministic test failures and independent disagreement raise pWrong;
a passed independent verification collapses it; remaining budget gates
everything. This is implemented in engine.mjs (`marginalBenefit`,
`decideAllocation`) and unit-tested.

## Correlated errors

If agents share context, their errors correlate and pFix overstates. The
memory layer therefore counts agreement once per shared-context group:
promotion to the `replicated` tier requires >= 2 independent groups
(memory.mjs `promote`). Deterministic evidence (tier 4) outranks any amount
of agent agreement (tiers 1-2).

## Scheduling

Ready nodes are those whose dependencies are done. Critical-path-first
scheduling parallelises independent subproblems up to a concurrency cap.
Competing policies (fixed hierarchy, critical-path, competing teams,
VOI-gated) are implemented side by side in engine.mjs `POLICIES` so the
pilot comparison is a policy comparison, not a prompt comparison.

## Falsification

The VOI policy is falsified if, at equal measured cost, it does not beat
fixed hierarchy on calibrated tasks, or if its stop decisions leave
verifiable failures unrepaired that a fixed verifier would have caught.
