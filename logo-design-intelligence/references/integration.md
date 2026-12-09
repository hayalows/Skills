# Proposed integration: Creative Studio 2.5.1

This branch integrates with Creative Studio 2.5.1's inspected planner and stage contract. The full native build is unchanged; verify the routing tests and full repository CI before merging. The planner does not execute a model.

## Routing proposal

Route logo creation, symbol and wordmark construction, logo review, optical repair, rebrand and responsive logo family tasks to `logo-design-intelligence`. Route general brand positioning to brand strategy first, then pass a verified brief. Route posters/social assets, motion, websites and packaging to their respective modules using the approved identity asset manifest. Never regenerate an existing supplied logo simply because a poster needs it. For brand analysis only, call audit mode rather than creation. Keep style references separate from authorized logo files.

## Inputs and outputs

Input: project_id, mode, exact_brand_name, brief, source_assets, constraints, intended_surfaces, requested_deliverables, prior_approved_identity, allowed_tools, scope, review_requirements.
Output: brief_status, assumptions, concepts[], sketch_artifacts[], chosen_candidate, vector_assets[], proof_artifacts[], quality_gate_results, rubric_evidence, similarity_review_scope, usage_rules, license_notes, decision_log, status, blockers.

Use the upstream schema where one already exists. Unknown values should remain null or be explicitly flagged. Do not invent approval or assets. Keep path references relative to the current project. Treat actual approved logo files as immutable inputs unless modification is authorized.

## Merge checklist

1. Inspect repository skill naming, metadata requirements, router, tests and current release branch; map overlaps with existing design and strategy skills.
2. Add module as a self-contained directory, without bundling original copyrighted PDFs or screenshots.
3. Add route tests for logo creation/refinement/audit, poster task using existing logo, and brand strategy handoff.
4. Compare baseline Creative Studio vs module on same blinded briefs and equivalent tool budgets. Have independent reviewers inspect actual vectors and visual proofs. Report measured effects and regressions.
5. Run technical tests and lint. Confirm all asset references and paths resolve. Only after user approval, create a branch and PR; do not assume the proposed 2.5.1 interface or version bump is correct.
