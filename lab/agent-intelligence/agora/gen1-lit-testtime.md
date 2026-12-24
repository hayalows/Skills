# Agora Gen1: Test-Time Compute, Bandits, Portfolios, and Value of Information

## Literature review and a marginal-value-of-another-agent estimator

Purpose: decide, under an equal-budget constraint, when spawning one more
(cheap) agent is worth its cost, and when that spend beats giving the budget
to a strong solo agent instead.

Context supplied for this review: a cheap model plus orchestration must beat
a strong solo agent at equal budget. Prior tasks hit a 92% solo ceiling. The
estimator below therefore uses only cheap, externally observable signals:
failed tests, disagreement among candidates, unresolved constraints, and
historical success per agent configuration. It does not use self-reported
confidence.

Status note: this is a literature synthesis plus a derived estimator. No new
experiments were run for this file. Numbers in the evidence matrix are taken
from the cited primary sources. Numbers in the worked example are labelled
illustrative and hypothetical.

---

## 1. Executive synthesis

1. **Extra test-time compute helps, with diminishing and sometimes negative
   returns.** Snell et al. (2024) show the best use of extra compute depends
   on prompt difficulty for the base model. On the hardest prompts almost
   nothing helps. On easy prompts, stronger search against a verifier can
   actively reduce accuracy by exploiting verifier errors. (Section 3, row 1)

2. **Allocating compute by predicted difficulty is worth roughly 2-4x.**
   Snell et al. report more than 4x efficiency over best-of-N with a
   compute-optimal allocation. Damani et al. (2025) learn to predict reward
   as a function of input and budget, then allocate greedily by predicted
   marginal reward. They report up to 50% less compute at no quality cost,
   or up to 10% better quality at fixed budget. A bandit formulation
   (Zuo et al., 2025) reports up to +11.10 points on MATH-500 over uniform
   allocation at the same budget. Uniform allocation wastes budget twice:
   over-sampling easy prompts that are already solved, and over-sampling
   unsolvable prompts that will never be solved by this model. (Rows 1-3)

3. **The binding constraint is usually selection, not coverage.**
   Sampling many candidates raises coverage (the chance at least one
   candidate is correct, pass@k) faster than it raises accuracy. Accuracy
   only rises if a verifier, test suite, or vote can identify the correct
   candidate. Lightman et al. (2023): with 1,860 samples per problem, a
   process reward model selected correctly 78.2% of the time, an outcome
   reward model 72.4%, and majority voting 69.6%. The gap between coverage
   and selection is where orchestration money is won or lost. (Rows 4-5)

4. **Per-instance selection among complementary solvers beats any single
   solver, if the solvers actually differ.** This is Rice's (1976) algorithm
   selection problem and the SATzilla portfolio programme (Xu et al., 2008).
   SATzilla's solvers won three gold, one silver, and one bronze at the 2007
   SAT Competition. The modern LLM version is routing and cascading:
   FrugalGPT cascades from cheap to expensive models and reports matching
   the best single model at up to 98% lower cost, or +4% accuracy over GPT-4
   at equal cost. RouteLLM reports over 85% cost reduction on MT-Bench at
   95% of GPT-4 performance. Contextual-bandit routers (MixLLM, PILOT)
   learn the routing online instead of from preference data alone.
   (Rows 8-9, 13-14)

5. **Tree search pays when intermediate feedback is real, and its margin
   collapses near a ceiling.** Tree of Thoughts raised GPT-4 on Game of 24
   from 4% (chain of thought) to 74%. Language Agent Tree Search (LATS)
   raised GPT-3.5 HumanEval from 68.1 (Reflexion) to 83.8, but GPT-4 only
   from 91.0 to 92.7. That contrast is directly relevant to a 92% solo
   ceiling: the same search machinery buys about 16 points at a weak base
   and under 2 points near the ceiling. (Rows 6-7)

6. **Value of information gives the decision rule, and it caps the prize.**
   Howard (1966) and Raiffa and Schlaifer (1961): information is worth the
   expected improvement in the decision it enables, minus its cost. At a
   92% solo ceiling with a binary correct/incorrect payoff, the expected
   value of *perfect* information about the residual failures is at most
   8 points. No allocation scheme can beat strong solo by more than that
   bound without also changing what counts as correct. Any estimator must
   therefore spend only where the expected gain is a real fraction of that
   8 points, and must be able to return "stop" everywhere else. (Row 12,
   Section 5.1)

7. **Self-reported confidence is not a usable signal.**
   Xiong et al. (2024) find verbalized confidence is systematically
   overconfident, concentrated in the 80-100% range in multiples of 5,
   with average expected calibration error above 0.377 for GPT-3, GPT-3.5,
   and Vicuna in their benchmark. Kadavath et al. (2022) find
   probability-that-true evaluations can be reasonably calibrated for
   larger models in the right format, but probability-that-I-know
   struggles to calibrate on new tasks. The safe design choice is to read
   uncertainty from behaviour (tests, disagreement, unresolved constraints,
   logged outcomes), which has a measurable likelihood, instead of from
   words, which do not. (Row 15)

---

## 2. How this review was built

Primary sources were located with web search and checked against publisher
or arXiv records: arXiv abstracts and HTML, ICLR/NeurIPS/ICML proceedings,
PMLR, JAIR, and the LMSYS/RouteLLM paper record. Secondary summaries were
used only to locate primaries, not as evidence. Where a headline number
appears in the matrix, it is the number reported in the primary source.
Where this review could not verify a number from the primary record, the
matrix says so rather than estimating one.

Scope requested and covered: test-time compute scaling; adaptive
inference and allocation; multi-armed and contextual bandits for algorithm
selection; Bayesian decision theory; value of information; Monte Carlo tree
search and tree reasoning; algorithm portfolios. Supporting literatures
included because the estimator needs them: repeated sampling and voting,
verifier selection, ensemble correlation, and confidence calibration.

---

## 3. Evidence matrix

Reading guide: "Relevance" states what the result implies for the Agora
question (cheap portfolio versus strong solo at equal budget), not for the
original paper's setting.

| # | Source | Method | Result | Limitation | Relevance |
|---|--------|--------|--------|------------|-----------|
| 1 | Snell, Lee, Xu, Kumar (2024; ICLR 2025). "Scaling LLM Test-Time Compute Optimally can be More Effective than Scaling Model Parameters." arXiv:2408.03314 | PaLM 2-S* on MATH. Two ways to spend test-time compute: parallel sampling scored by a process reward model (best-of-N, beam search), and sequential revision. Compute-optimal policy picks the setting per prompt-difficulty bin. FLOPs-matched comparison against a roughly 14x larger model. | Compute-optimal allocation improves test-time efficiency by more than 4x over best-of-N (e.g. matches best-of-N at 16 vs 64 generations in search). At matched FLOPs, the smaller model with test-time compute beat the 14x larger model on prompts where the small model already had a non-trivial success rate. Effectiveness of every method varies sharply with difficulty; on the hardest bin gains are small; on easy prompts beam search against the PRM *loses* accuracy as budget grows. | Difficulty bins in the oracle analysis use outcomes that cost far more than the generations being allocated; predicted difficulty is weaker. One model family, one benchmark (MATH). The two families (search, revision) are tuned separately; the policy never chooses between them. Test-time compute and parameters are not 1-to-1 exchangeable: at high inference volume or on hard prompts, the larger model wins. | Core evidence that (a) allocation by difficulty is worth multiples, not percent, and (b) more search can hurt. Any Agora allocator must condition on difficulty and must model a harm term, not only a gain term. The 14x result is conditional on non-trivial base success: if cheap-model success on a segment is near zero, test-time compute does not rescue it. |
| 2 | Damani et al. (2025; ICLR 2025). "Learning How Hard to Think: Input-Adaptive Allocation of LM Computation." arXiv:2410.04707 | Learn a predictor of the reward distribution given input and compute budget. Allocate a batch budget greedily to inputs with the highest predicted marginal reward. Applied to adaptive best-of-k and to cheap/expensive routing. Programming, math, and dialog suites. | Reduce computation by up to 50% at no cost to quality, or improve quality by up to 10% at fixed budget. On math and code, adaptive best-of-k matches uniform best-of-k with 25-50% less compute at moderate-to-high budgets; advantage is limited below budget 8. Routing matches the expensive decoder while calling it only 50-75% of the time (Gemma-2B/Gemma-7B pair). Gains on general chat are small (0-10% compute reduction); gains concentrate where reward variance across prompts is high. | Predictor must be learned per domain; benefit is small when prompts are homogeneous. The oracle allocator remains ahead, so prediction quality is the bottleneck. Savings claims are relative to the tested procedure pairs. | Direct template for the estimator's shape: predict marginal reward as a function of (input features, budget already spent), then allocate greedily. Also a warning: if Agora tasks are homogeneous, expect small gains; the gains at a 92% ceiling must come from the heterogeneous residual. |
| 3 | Zuo et al. (2025). "Strategic Scaling of Test-Time Compute: A Bandit Learning Approach." arXiv:2506.12721 | Formulate allocation across queries as a pure-exploration bandit: each query is an arm, a sample is a pull, solved queries are eliminated and their budget is recycled. Exploration rules prioritise unsolved queries by estimated difficulty and solvability. MATH-500, AIME25, LiveCodeBench; several models; budgets 4-32. | Up to +11.10 absolute points (15.04% relative) on MATH-500, +10.82 on AIME25, and +11.23 on LiveCodeBench over uniform allocation at the same budget (abstract figures; the MATH-500 coverage gain at average budget 8 is reported as a 3.93x efficiency gain). On standard sets the allocator saves easy queries and spends on hard ones; on hard subsets it learns to spend on solvable-hard queries and avoid unsolvable ones, using output entropy as a solvability signal. | Published critiques note the compute spent on difficulty estimation and auxiliary rollouts is not fully accounted in the efficiency claim. Gains depend on a reward oracle (PRM, judge, or ground truth). "Coverage" (at least one correct sample) gains exceed "accuracy after selection" gains in several cells. | Closest published analogue to "spawn agents until solved, then stop and reallocate." Two transferable rules: (1) elimination on verified solve, (2) repeated failure is evidence the instance is unsolvable *for this arm*, so shrink and move on. Both rules are built into the estimator in Section 6. |
| 4 | Wang et al. (2022; ICLR 2023). "Self-Consistency Improves Chain of Thought Reasoning in Language Models." arXiv:2203.11171 | Sample many diverse reasoning paths, extract final answers, return the majority answer (marginalise over paths). 40 sampled paths in the main experiments. | PaLM 540B on GSM8K: 56.5% greedy chain of thought to 74.4% with self-consistency (+17.9 points). Improvements on every arithmetic and commonsense task tested, across four model families. Agreement share of the winning answer tracks accuracy. | Majority voting fails when the majority shares one misconception; correct paths can be a minority. Cost is a multiple of single-pass decoding. Voting discards reasoning quality information. | Gives the cheap disagreement signal a theoretical basis (correct paths converge, wrong paths scatter) and its failure mode (correlated wrong paths converge too). Disagreement is evidence, not a verdict. Near a 92% ceiling, unanimous wrong agreement is the dangerous case: it looks solved and is not. Tests, not votes, must arbitrate where tests exist. |
| 5 | Lightman et al. (2023; ICLR 2024). "Let's Verify Step by Step." arXiv:2305.20050 | Compare reward models trained on outcome labels (final answer only) with process labels (each step labelled), on MATH. Select the best of N sampled solutions with the reward model. 800k step labels (PRM800K), active learning for label efficiency. | Best-of-1860 selection on a 500-problem MATH test subset: process reward model 78.2% solved, outcome reward model 72.4%, majority voting 69.6%. Process supervision also won on 234 recent AP/AMC problems not seen in training. Active learning improved label efficiency about 2.6x. | Human step labelling is expensive; the generator was GPT-4-based. Best-of-N with a learned verifier inherits verifier blind spots (see row 1, easy-prompt degradation). | Quantifies the coverage-selection gap and the value of a better selector. For Agora: budget spent on more cheap samples is wasted unless selection is strong. Executable tests are the strongest selector (near-perfect identification when coverage of the test suite is good); a learned PRM is weaker; voting is weakest. The estimator prices selection explicitly (Section 6.4) instead of assuming it. |
| 6 | Yao et al. (2023; NeurIPS 2023). "Tree of Thoughts: Deliberate Problem Solving with Large Language Models." arXiv:2305.10601 | Decompose a problem into intermediate "thoughts"; generate k candidates per state; evaluate states (value prompt or vote); search breadth-first with a beam or depth-first with backtracking. GPT-4, frozen. Tasks: Game of 24, creative writing, mini crosswords. | Game of 24: GPT-4 with chain of thought solved 4%; Tree of Thoughts solved 74% (beam width 5; width 1 already reached 45%). Gains also reported on the other two tasks. | Task-specific thought decomposition and evaluation prompts must be designed per task. The model evaluates its own partial work, so evaluator error can prune correct paths. Many more model calls than single-pass decoding; gains are task-dependent. No MCTS in the main method (BFS/DFS over prompted evaluations). | Tree search earns its keep when (a) early choices are fatal and must be revisited, and (b) partial states can be evaluated. For agent tasks, condition (b) usually means per-subproblem tests or constraint checks exist. Where no partial signal exists, a tree is an expensive way to do best-of-N. |
| 7 | Zhou et al. (2024; ICML 2024). "Language Agent Tree Search Unifies Reasoning, Acting, and Planning in Language Models." arXiv:2310.04406 | LATS: Monte Carlo tree search over LM reasoning/action steps, with LM value estimates, self-reflection, and environment feedback in the loop. Tasks: HotpotQA, HumanEval, WebShop. | HumanEval pass@1: GPT-3.5 Reflexion 68.1 to LATS 83.8; GPT-4 Reflexion 91.0 to LATS 92.7. HotpotQA with GPT-3.5: ReAct 0.32 exact match, Reflexion 0.51, LATS (combined) 0.71. WebShop (GPT-3.5): average score 53.8 (ReAct) and 64.2 (Reflexion) to 75.9 (LATS), though fine-tuned baselines retained a higher success rate (45% vs 38%). Ablations: removing the LM value heuristic or the MCTS selection each cost heavily on HotpotQA. | Search uses many more model calls than reactive methods. HumanEval configuration samples 5 solutions per expansion for up to 8 iterations, so "pass@1" is after internal search with test feedback, not first-sample accuracy. Self-generated tests can be wrong or incomplete; final scoring uses held-out tests. Metric choice matters (WebShop score vs success rate rank methods differently). | The single most relevant ceiling data point in this review: identical search machinery, +15.7 points at a 68% base, +1.7 points at a 91% base. At a 92% solo ceiling, expect tree search over the same base model to buy little. The remaining value is in *changing the base* (cheaper diverse agents plus real tests) and in *reallocating* budget across instances, not in searching one instance harder with the same model. |
| 8 | Rice (1976). "The Algorithm Selection Problem." Advances in Computers 15: 65-118 | Formal model: a problem space, an algorithm space, a performance mapping, and a feature space of cheaply measurable instance characteristics. The selector maps features to the algorithm predicted to perform best. | No single numeric result (foundational framework). It defines the terms every later portfolio uses: instance features must be cheap, and feature-extraction cost counts against performance. | Framework only; the hard parts (which features, how to learn the mapping) are left open. | Justification for the estimator's feature set. Failed tests, disagreement count, unresolved constraints, and historical success are exactly Rice-style cheap features: computable before buying more compute, and each is known to correlate with per-instance hardness or solvability. |
| 9 | Xu, Hutter, Hoos, Leyton-Brown (2008). "SATzilla: Portfolio-based Algorithm Selection for SAT." JAIR 32: 565-606 | Offline: run candidate solvers on training instances, fit empirical hardness models (per-solver performance predicted from cheap instance features), pick a portfolio subset, designate short-cutoff presolvers and a backup solver. Online: run presolvers briefly; if unsolved, predict and run the best solver. | SATzilla07 won three gold, one silver, and one bronze medal at the 2007 SAT Competition (independent verification). The portfolio significantly outperformed every constituent solver across the datasets tested. | Requires a representative training instance distribution and per-instance features; performance drops under distribution shift. Runtime prediction is noisy and censored (solvers that time out). | The presolver pattern maps directly: run one cheap agent; if tests pass, stop (most budget saved here); else predict which specialised agent (or strong solo) is worth its cost on this instance. The backup-solver concept maps to keeping the strong model as the fallback arm, bought only when its predicted marginal value clears its price. |
| 10 | Auer (2002), JMLR 3:397-422; Chu, Li, Reyzin, Schapire (2011), AISTATS. Contextual bandits / LinUCB | UCB: act optimistically under uncertainty using confidence bounds. LinUCB: assume expected reward is linear in context-action features; maintain per-arm ridge estimates and confidence widths. | Chu et al. prove regret O(sqrt(T d ln^3(KT ln(1/delta)))) with probability 1-delta for linear contextual bandits, matching an Omega(sqrt(T d)) lower bound up to logarithmic factors. | Linear-payoff assumption; regret bounds are worst-case and loose at small T. Assumes contexts are generated independently of the learner's past actions in the analysed variant. | Supplies the exploration term: an under-tried agent configuration gets an uncertainty bonus, so the allocator occasionally samples it on a new instance type and learns its success rate, instead of starving it forever. Also supplies the honest caveat: bandit guarantees are asymptotic in the number of *tasks*, so per-task allocation inside one instance needs the Bayesian view (row 11), not regret bounds. |
| 11 | Thompson (1933); Agrawal and Goyal (2012), COLT. Thompson sampling | Maintain a posterior over each arm's reward. Each round, sample once from each posterior and pull the arm with the best sampled value. Equivalently, pull arms with probability equal to the posterior probability that the arm is best. | Probability matching; near-optimal empirically, with regret analysis provided by Agrawal and Goyal (2012) where earlier theory was missing. Simple to implement with conjugate posteriors (Beta for Bernoulli success). | Sensitive to prior misspecification; assumes stationary arm rewards unless the posterior is discounted or windowed. | The practical decision rule for "which agent next." With Beta posteriors per configuration, Thompson sampling automatically balances trying a possibly-good specialist against exploiting a known-good one, with no tuning constant. Section 6.6 uses sampled marginal values, not point estimates. |
| 12 | Raiffa and Schlaifer (1961), *Applied Statistical Decision Theory*; Howard (1966). "Information Value Theory." IEEE Trans. Systems Science and Cybernetics | Bayesian decision theory: choose the action maximising expected utility under the current posterior. Value of perfect information (EVPI) = expected utility with the uncertainty resolved minus expected utility now. Value of sample information (EVSI) is the same quantity for a specific imperfect observation. Howard: the joint value of resolving several uncertainties need not equal the sum of their separate values. | EVPI upper-bounds the value of any observation about that uncertainty. EVSI is always at most EVPI. Net gain of sampling = EVSI minus observation cost; sample only while positive. These are identities under coherent Bayesian updating, so they are decision rules, not empirical claims. | Requires a utility (here: value of a correct final answer, cost of compute) and a posterior that can be updated from the observation. Coherent value-of-information is non-negative only if the decision maker can ignore bad information; a flawed selector can make real information harmful (row 1). | The estimator in Section 6 is literally EVSI minus cost, specialised to "one more agent" as the observation. It also yields the ceiling arithmetic: at 92% solo accuracy, EVPI for the residual is at most 8 points (binary payoff), so the allocator's total possible gain over a perfect-information bound is small and must be defended point by point. Howard's non-additivity warns against summing per-signal values: tests, disagreement, and unresolved constraints are correlated evidence about one latent state. |
| 13 | Chen et al. (2023). "FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance." arXiv:2305.05176 | LLM cascade: query models in cheap-to-expensive order, score each output, escalate only when the score says the answer is not yet good enough. Plus prompt adaptation and model approximation. 12 LLMs available in the study. | Match the best individual model (e.g. GPT-4) with up to 98% cost reduction, or improve accuracy over GPT-4 by 4% at the same cost. | Scorer quality gates everything; a miscalibrated acceptance score either wastes escalations or accepts wrong cheap answers. Results are on the studied query/model mix. | The cascade is the simplest form of the Agora policy: cheap first, escalate on evidence of failure. FrugalGPT's scorer is learned; Agora's substitute is executable tests where available, which are stronger than a learned scorer. Where no tests exist, Agora inherits FrugalGPT's scorer risk, plus the calibration risk in row 15. |
| 14 | Ong et al. (2024). "RouteLLM: Learning to Route LLMs with Preference Data." arXiv:2406.18665; Wang et al. (2025). "MixLLM: Dynamic Routing in Mixed Large Language Models," NAACL 2025; PILOT adaptive routing under budget constraints (2025) | RouteLLM: train routers (matrix factorisation, weighted Elo, similarity-weighted ranking, LLM-judge) on Chatbot Arena preference data to choose between a strong and a weak model per query, with a cost threshold controlling the tradeoff. MixLLM: contextual bandit router predicting per-LLM quality and cost from query embeddings, with a meta-decision rule over quality, cost, and latency, updated online. PILOT: preference-prior-informed LinUCB with an online knapsack cost policy. | RouteLLM (LMSYS report): cost reductions over 85% on MT-Bench, 45% on MMLU, 35% on GSM8K versus GPT-4-only, while retaining 95% of GPT-4 performance on MT-Bench. MixLLM and PILOT report improved quality-cost tradeoffs from online bandit feedback in their evaluations; this review did not verify a single headline number for either from the primary record, so none is quoted. | Preference-data routers assume the deployment distribution matches training; online bandit routers need reward feedback (human preference, tests, or judge) and pay exploration cost. Two-model routing is simpler than a many-arm portfolio under a hard budget. | Routing (choose cheap XOR strong before answering) and cascading (cheap, then escalate) are the two ends of one policy family. Agora needs the middle: a *sequence* of cheap attempts with elimination, priced against the strong arm at every step. MixLLM/PILOT contribute the budget-as-knapsack view: the shadow price of budget, not a fixed threshold, should gate each spawn. |
| 15 | Kadavath et al. (2022). "Language Models (Mostly) Know What They Know." arXiv:2207.05221; Xiong et al. (2024; ICLR 2024). "Can LLMs Express Their Uncertainty?" | Kadavath: ask the model P(True) for its own answer and P(I Know) for the question; test calibration across formats and scales. Xiong: benchmark verbalized confidence, token-probability confidence, and consistency-based confidence on calibration and failure prediction across five models and five dataset types. | Kadavath: larger models are reasonably calibrated on multiple-choice/true-false formats, and P(True) self-evaluation works encouragingly; P(I Know) generalises partially but struggles with calibration on new tasks. Xiong: LLMs verbalising confidence tend to be overconfident, imitating human patterns; values concentrate at 80-100% in multiples of 5; average ECE exceeded 0.377 for GPT-3, GPT-3.5, and Vicuna. Calibration and failure prediction improve with scale but remain far from ideal. | Format-sensitive: the same model can look calibrated in one elicitation and badly overconfident in another. Benchmarks are mostly QA-style; agentic tasks with tool feedback are under-studied. | Direct justification for excluding self-reported confidence from the estimator. Words like "I am 90% sure" carry little likelihood ratio, and their distribution is visibly shaped by human text priors. Behavioural signals (a test actually failed; three agents actually produced the same wrong answer; a constraint is still unresolved) have estimable error rates from logs. Use those. |
| 16 | Durrant et al. (2020). "A Diversity-aware Model for Majority Vote Ensemble Accuracy." AISTATS (PMLR 108) | Model ensemble majority accuracy as a function of individual competence and pairwise diversity (disagreement), rather than assuming independent voters as in the classical Condorcet jury theorem. | Shows the classical jury-theorem assumptions (equal competence, independence) cannot be verified in practice and can badly overstate ensemble gains; diversity, not just headcount, determines whether majority beats the average member. | Model of voting ensembles; parameters (competence, diversity) must be estimated per task family. | Caps the value of "more of the same cheap agent." If cheap agents share a base model and prompt, their errors correlate, disagreement collapses, and the effective ensemble size saturates near 1/rho (Section 6.5). Diversity must be bought deliberately (different prompts, tools, temperatures, or models) and measured from logs, not assumed. |

---

## 4. Synthesis by theme

### 4.1 Test-time compute scaling: diminishing, difficulty-dependent, sometimes negative

The empirical shape of test-time scaling is concave: early extra samples
buy a lot, later samples buy little, and past a point a verifier-guided
search can buy less than nothing (row 1). Three quantities govern where a
task sits on that curve:

- **Base success probability p for this instance and this agent.** If p is
  near zero, coverage 1 - (1-p)^k stays near zero for any affordable k.
  If p is near one, the first sample usually suffices and further samples
  only add selection risk.
- **Selection quality s.** Accuracy after selection is at most coverage,
  and in practice well below it when the selector is a vote or a learned
  reward model (row 5). With executable tests, s approaches 1 and the
  coverage curve becomes the accuracy curve.
- **Correlation rho between attempts.** Independent attempts give coverage
  1 - (1-p)^k. Correlated attempts (same model, same prompt, same failure
  mode) saturate far earlier. This is the ensemble-diversity point of
  row 16, and the count-fragmentation problem identified in recent MCTS
  analyses: many branches that are really the same strategy do not deserve
  separate exploration bonuses.

Practical consequence: "sample more" is not a policy. The policy is
"estimate p, s, and rho for this instance from cheap signals; buy the next
sample only while its expected marginal accuracy exceeds its price."

### 4.2 Adaptive allocation: predict marginal reward, spend where it is highest

Damani et al. (row 2) and Snell et al. (row 1) agree on the algorithm and
differ on timing: predict before generating (offline allocation over a
batch) or adapt during generation (best-of-k with early elimination). Zuo
et al. (row 3) add the sequential within-task version: eliminate solved
queries, recycle budget to unsolved ones, and within unsolved ones favour
solvable-hard over unsolvable.

All three agree on the failure mode of uniform allocation: it spends the
same on a prompt that needs one sample and a prompt that needs twenty, and
it keeps spending on prompts that no affordable sample count will solve.
At a 92% ceiling the third category dominates the naive budget: most of
the residual 8% is, for a given cheap arm, either solvable with a few
diverse tries or effectively unsolvable. Telling those apart from cheap
signals is the whole game.

### 4.3 Bandits and algorithm selection: two different decisions, one machinery

Keep two decisions separate, because the literatures price them differently:

1. **Across tasks (portfolio learning).** Which agent configuration tends
   to succeed on instances with these features, and at what cost? This is
   Rice/SATzilla algorithm selection (rows 8-9), learned offline from logs
   as empirical hardness models, or online as a contextual bandit
   (rows 10, 14). The output is a prior: per-configuration success
   posteriors given context features.

2. **Within a task (sequential allocation).** Given failures so far on
   *this* instance, is another attempt by configuration a worth its cost?
   This is the pure-exploration/elimination view (row 3) priced by value
   of information (row 12). The output is a stopping and switching rule.

Thompson sampling (row 11) bridges the two: the across-task posterior is
the prior, within-task outcomes update it, and each decision samples from
the updated posterior. LinUCB (row 10) is the linear-features alternative
to Beta posteriors when context features are rich and arms are many.

### 4.4 Bayesian decision theory and value of information: the pricing rule

Formal core (row 12). Let theta be the unknown state (here: whether the
incumbent candidate is correct, and whether a new agent would produce a
correct candidate). Let U be utility: 1 for a correct final answer, 0
otherwise, minus compute cost converted to the same units. An observation
(agent attempt) is worth buying exactly when

  EVSI = E[ max_a E(U | observation) ] - max_a E(U | no observation) > cost.

Two corollaries matter for Agora:

- **EVPI is an audit bound.** Before building any allocator, compute
  EVPI for the residual: (1 - 0.92) x (value of correctness) = 0.08 units
  per task in binary-payoff terms. If the allocator's measured gain over
  strong solo exceeds a defensible fraction of that bound, suspect
  leakage (test-set contamination, unequal budgets, selection on the
  evaluation metric) before celebrating.
- **Information can hurt with a bad selector.** Coherent Bayesian updating
  gives non-negative EVSI only when the decision maker may ignore the
  observation. A selector that must switch to the newest candidate, or a
  vote that a wrong new candidate can hijack, can destroy value. Row 1's
  easy-prompt degradation under beam search is exactly this. Hence the
  estimator needs an explicit harm term (Section 6.4): a new agent can
  *reduce* accuracy, and the estimator must price that.

Howard's non-additivity (row 12) also applies: failed tests, disagreement,
and unresolved constraints are three views of one latent failure, not
three independent discounts. The estimator must update one posterior from
all signals jointly, not multiply three penalties.

### 4.5 MCTS and tree reasoning: search over steps versus search over agents

Rows 6-7 support three conclusions:

1. Tree search is powerful when partial states are checkable (Game of 24
   arithmetic, unit tests, environment rewards moving the value estimate).
2. Its gains shrink fast as the base policy strengthens (LATS: +15.7
   points at a 68% base, +1.7 at a 91% base). Near a 92% ceiling, deeper
   search by the *same* model is a weak lever.
3. MCTS's UCB selection is itself a marginal-value rule at the node level:
   expand the branch whose optimistic value minus cost is highest. The
   same rule, applied at the whole-agent level with test feedback, is the
   estimator in Section 6. Agora therefore does not need both a tree over
   steps and a portfolio over agents at full strength simultaneously;
   that double search pays the exploration bonus twice. Prefer: tree
   search inside an agent only where subproblem feedback localises errors
   (unresolved constraints per subtree); portfolio allocation across
   agents everywhere else.

### 4.6 Ensembles, voting, and correlation: why headcount is not value

Self-consistency (row 4) works when correct reasoning paths converge on
one answer and wrong paths scatter. Correlated wrong paths break the
premise: shared misconceptions produce confident unanimous error, which
majority rule then ratifies (row 16). For a cheap-model portfolio the
operational translation is:

- Measure pairwise error correlation per configuration pair from logs
  (agreement rate conditional on being wrong).
- Convert headcount k to effective independent attempts
  n_eff = k / (1 + (k-1) rho_bar), which saturates at 1/rho_bar.
- Buy *difference*, not copies: a new agent earns its cost only insofar as
  its failures are not predictable from the failures already observed.
  Duplicate answers on this instance are direct evidence that rho is high
  here, whatever the historical average says.

### 4.7 Verifiers and the coverage-selection gap

Rows 1, 5, and 7 converge: generating a correct candidate and selecting
it are separate problems with separate prices. Executable tests collapse
the gap (selection is deterministic where test coverage is complete);
process reward models narrow it; voting leaves most of it open. Two
warnings:

- Tests can be incomplete. Passing visible tests is evidence, with a
  measurable false-pass rate, not proof. The estimator treats test-pass
  as a very strong signal with a calibrated error rate, not as certainty,
  unless the suite is known-complete for the task family.
- Tests can be gamed by search. Best-of-N against a weak verifier selects
  for verifier exploits (row 1). As k grows, the selected candidate is
  increasingly the one that fools the verifier. The harm term grows with
  k for learned verifiers; for executable tests it grows only through
  test incompleteness.

### 4.8 Confidence: behavioural signals over verbalised ones

Row 15 is the methodological basis for the estimator's signal restriction.
Verbalised confidence has poor calibration, a visibly artificial
distribution (80-100%, multiples of 5), and format sensitivity. Behavioural
signals have the opposite profile: a failed test is a Bernoulli outcome
with a loggable frequency; disagreement is a count; an unresolved
constraint is a checklist item; historical success is a Beta posterior
with counts. Each can be calibrated against outcomes, and calibration can
be audited. That auditability, not any claim that behavioural signals are
strong, is the reason to use them.

---

## 5. The equal-budget question, stated precisely

### 5.1 Setup

- One task instance x. Binary payoff: 1 if the final submitted artifact is
  correct, 0 otherwise. (Partial-credit generalisations replace 1/0 with a
  score; the estimator structure is unchanged.)
- Budget B, in cost units. A cheap agent attempt by configuration a costs
  c_a. The strong solo agent costs C_s per attempt. Equal budget means the
  strong-solo baseline may spend B on strong attempts (usually one attempt
  plus maybe revision), and the portfolio may spend B on any mixture.
- Strong solo accuracy on the task distribution: 0.92 (supplied context).
  Hence EVPI for residual failures is at most 0.08 per task.

### 5.2 What has to be true for cheap-plus-orchestration to win

Cheap-plus-orchestration beats strong solo at equal budget only if all of
the following hold on the residual (the instances strong solo gets wrong,
weighted by their frequency):

1. **Complementarity exists.** P(cheap portfolio succeeds | strong fails)
   is materially above zero. In portfolio terms: the virtual best solver
   (oracle choice per instance) must exceed the best single solver by
   enough to pay for selection errors and exploration. Measure this from
   logs before building anything: run both on a sample, build the 2x2
   outcome table. If cheap success is a subset of strong success (nested
   errors), orchestration cannot win at equal budget except by saving
   cost on easy instances and spending the savings on hard ones, which
   still requires some complementarity on the hard segment.
2. **Selection is strong enough.** Coverage gains must survive selection:
   s_flip high, s_harm low (Section 6.4). With executable tests this is
   usually satisfiable; with voting alone it often is not (row 5).
3. **Errors are decorrelatable.** Some purchasable diversity (prompt,
   temperature, tools, model, decomposition) must actually reduce rho.
   If every cheap configuration fails the same way on the residual, the
   portfolio is one expensive attempt repeated.
4. **Easy instances refund the budget.** Cheap-first with elimination
   (rows 3, 9, 13) must solve a large share cheaply, freeing budget for
   the residual. This is where most of the equal-budget win comes from:
   not beating strong solo head-to-head on hard instances, but not
   paying strong prices on easy ones.

If any condition fails, the honest output of the allocator is "buy strong"
or "stop", and the expected measured gain over strong solo is near zero.
That is a feature: an allocator that cannot say no will spend the EVPI
bound on noise.

---

## 6. The estimator: marginal value of another agent

### 6.1 Definition

After k attempts on instance x, let I_k be the incumbent candidate
(selected by tests/verifier/vote) and let S_k be the cheap signals observed
so far. For a candidate next configuration a (including "strong solo" as
one arm, and including "revise incumbent" as an arm if available), define

  MVOA_a = expected increase in P(final answer correct) from one attempt
           by a, minus harm, minus cost converted at the budget shadow price.

Spawn a iff max_a MVOA_a > 0. Choose the argmax. Stop when no arm clears
zero, or when a verified solve has eliminated the instance.

Units: probability points of correctness. Value of a correct answer = 1.
Cost conversion: lambda = marginal accuracy per cost unit of the best
alternative spend, estimated from the strong arm's local scaling curve
(Section 6.7). With value normalised to 1, term lambda * c_a is in
accuracy points.

### 6.2 Decomposition (gain minus harm)

Let

- r_hat = P(I_k correct | S_k): incumbent correctness probability given signals.
- p_bar_a = E[p_a | S_k, history]: posterior mean probability that arm a
  produces a correct candidate on this instance.
- s_flip,a = P(selector ends with a's candidate | a's candidate correct,
  incumbent wrong, S_k).
- s_harm,a = P(selector ends with a wrong candidate | incumbent correct,
  a's candidate wrong, S_k).

Then the expected accuracy change from one attempt by a is

  gain_a = (1 - r_hat) * p_bar_a * s_flip,a
  harm_a = r_hat * (1 - p_bar_a) * s_harm,a
  MVOA_a = gain_a - harm_a - lambda * c_a

Derivation: the attempt changes the outcome only in two cases. If the
incumbent is wrong (probability 1 - r_hat) and the new candidate is correct
and selected, accuracy rises by 1. If the incumbent is correct and the new
(wrong) candidate displaces it, accuracy falls by 1. All other cases leave
the submitted answer's correctness unchanged in expectation. This is the
EVSI expression of Section 4.4 specialised to a binary outcome, with the
harm term making explicit what coherent-updating arguments hide: the
selector, not the sampler, decides whether information helps.

Special cases worth naming:

- **Executable tests, incumbent fails them:** r_hat is small (only the
  false-failure rate of the suite keeps it above zero), s_flip is near 1
  if the new candidate passes tests the incumbent failed, s_harm near 0.
  MVOA reduces to approximately p_bar_a - lambda*c_a. Buy attempts while
  the posterior success probability of the next diverse attempt exceeds
  its price.
- **Executable tests, incumbent passes them:** r_hat near 1. MVOA is
  negative for every arm. Stop. This is the presolver/elimination rule
  (rows 3, 9). Only override if the historical false-pass rate of the
  suite on this task family is material, in which case r_hat is set to
  1 minus that rate and a confirming second opinion can be priced.
- **Vote/PRM selection only:** s_flip and s_harm are both material and
  must be estimated from logs per task family. As k grows, s_harm grows
  (more chances to hijack the incumbent). MVOA turns negative earlier
  than intuition suggests. This is the formal version of row 1's
  easy-prompt degradation.

### 6.3 The success posterior p_bar_a from cheap signals

Prior per configuration, from history (Rice/SATzilla empirical hardness
model, row 9; contextual bandit, row 10): group past episodes by cheap
context features x (task family, constraint count, tool availability,
difficulty proxies computable before generation). For configuration a,
maintain Beta(alpha_a(x), beta_a(x)) over its per-instance success
probability. Fit by counts in the group, with shrinkage toward the global
per-configuration Beta when the group is small. Cap alpha+beta (prior
strength) at a modest value such as 20 so the prior cannot overwhelm
within-instance evidence; treat the cap as a robustness choice to be
tuned on logs, not a finding.

Within-instance update. Attempts on this instance are evidence about this
instance's difficulty for correlated configurations. With s_i(a) verified
successes and n_i(b) attempts by configuration b on this instance, and
rho_{a,b} in [0,1] the historical error correlation between a and b:

  p_bar_a = (alpha_a + s_i(a)) / (alpha_a + beta_a + n_i(a)
                                   + SUM_{b != a} rho_{a,b} * n_i(b))

Properties, each corresponding to a published rule:

- Repeated failures by a itself shrink p_bar_a geometrically in effect:
  this is the unsolvable-instance shrinkage of row 3, and the reason the
  allocator stops burning budget on hopeless instances.
- Failures by a *different* configuration b transfer only in proportion
  to rho_{a,b}: diverse specialists are not condemned by each other's
  failures (portfolio complementarity, rows 9, 16).
- A verified success by a ends the matter via elimination (r_hat = 1
  branch), so successes rarely need discounting; the formula matters
  mainly in the all-failures-so-far regime, which is where the money is.

Where each requested cheap signal enters:

| Signal | How it enters | Why it is trustworthy |
|---|---|---|
| Failed tests (count and identity) | Verified failures increment n_i(b) for the attempting configuration; a pass triggers elimination or sets r_hat. Which tests failed (by constraint id) selects *which* specialist arm gets the prior boost for the next spawn. | Bernoulli outcomes with loggable frequencies; identity of failure localises the subproblem. |
| Disagreement count | Distinct answers m, top-answer share v, and duplicate rate update the online estimate of rho on this instance and the r_hat calibration (Section 6.5). Many distinct wrong answers with no test pass: high entropy, coverage may still contain a solution, selection is the bottleneck. All attempts identical and wrong: rho near 1 here, n_eff near 1, MVOA collapses. | Countable from outputs; no model introspection involved. |
| Unresolved constraints (count and type) | u enters r_hat (incumbent with open constraints is unlikely correct; calibrated weight) and arm selection (choose the arm whose historical success is highest on this constraint type, i.e. condition alpha_a on constraint-type features). Stagnant u across attempts is failure evidence sharing the rho discount, not a fresh penalty each time (non-additivity, Section 4.4). | Checklist state from the environment, not from the model. |
| Historical success | alpha_a(x), beta_a(x), rho_{a,b}, s_flip, s_harm, and r_hat calibration are all estimated from logged (features, signals, attempts, verified outcomes). | Counts over past episodes; every parameter is auditable and refittable. |

### 6.4 Selector parameters s_flip and s_harm

Estimate per task family from logs: among episodes where an incumbent was
wrong and a later candidate was correct, how often did selection end with
a correct candidate (s_flip)? Among episodes where the incumbent was
correct and a later candidate was wrong, how often did selection degrade
(s_harm)? Defaults by selector type, to be replaced by log estimates:

- Executable tests with good coverage: s_flip near 1, s_harm near 0.
  Degradation: s_flip falls when tests are weak (correct candidate may
  not pass, or several pass and tie-breaking is arbitrary); s_harm rises
  with the suite's false-pass rate.
- Process reward model: both estimated; expect s_flip materially below
  1 (row 5: even a strong PRM selected correctly 78.2% at best-of-1860).
- Majority vote: s_flip and s_harm are linked through vote share; a new
  wrong candidate that matches the plurality wrong answer is the main
  harm path. Estimate jointly with the r_hat calibration.

Selection quality is therefore a priced input, not an assumption. If logs
show s_flip is low for a task family, the estimator correctly refuses to
buy samples there and the remaining lever is improving the verifier, not
adding agents.

### 6.5 Disagreement, correlation, and effective attempts

Convert attempts to effective independent attempts with the standard
correlated-Bernoulli discount. With mean pairwise error correlation
rho_bar on this instance,

  n_eff = k / (1 + (k-1) * rho_bar),  saturating at 1/rho_bar.

Coverage under correlation is then approximately 1 - (1-p_bar)^{n_eff},
not 1 - (1-p_bar)^k. Two uses:

1. **Sanity cap on promised gains.** Any plan whose projected gain assumes
   independence must be recomputed with n_eff. With rho_bar = 0.5, ten
   attempts are worth about 1.8 independent ones; with rho_bar = 0.2,
   about 3.6. Ignoring this is the most common way multi-agent proposals
   overstate themselves (row 16).
2. **Online rho estimate.** Duplicate wrong answers raise the local rho
   estimate; distinct failures lower it. A simple running estimate:
   rho_local from the fraction of attempt pairs on this instance that
   produced the same (wrong) answer, shrunk toward the historical
   rho_{a,b} for the pair. Disagreement count is thus not a vague
   "uncertainty" vibe; it is the sufficient statistic for how much new
   information the next attempt can possibly carry.

### 6.6 Which arm next: Thompson sampling over MVOA

Point estimates of p_bar_a hide posterior uncertainty, which is exactly
what an under-tried specialist needs (rows 10-11). Procedure per decision:

1. For each arm a (cheap configurations, strong solo, revise if available),
   draw p_tilde_a from Beta(alpha_a + s_i(a), beta_a + n_eff,i(a)), where
   n_eff,i(a) is the rho-discounted within-instance attempt count from
   Section 6.3.
2. Compute MVOA_tilde_a with p_tilde_a in place of p_bar_a.
3. Take the best sampled arm if its sampled MVOA exceeds 0; otherwise stop.

Across many tasks this matches each arm with probability approximately
equal to its posterior probability of being the best buy, which is the
Thompson property (row 11). Early in deployment it explores specialists;
as posteriors concentrate it exploits. A UCB variant (add an exploration
bonus proportional to posterior standard deviation) is an acceptable
substitute; Thompson sampling needs no bonus constant, so it is the
recommendation here.

### 6.7 Pricing cost against strong solo: the shadow price lambda

The strong agent is just arm S with cost C_s and its own success posterior
q_bar(x) from its hardness model. Two equivalent gating rules:

- **Per-spawn gate (used in MVOA):** lambda = expected accuracy gain per
  cost unit from spending the same money on arm S at the margin,
  (q_bar_gain) / C_s, estimated from the strong arm's logged scaling
  behaviour on this task family (typically near zero if strong solo is
  already run once and saturated; larger if strong revision helps).
  Spawn cheap arm a only if its gain per cost exceeds lambda.
- **Bundle comparison (audit):** expected portfolio accuracy within
  budget B, computed by simulating the stopping rule on logged posteriors,
  versus q at budget B for strong alone. Report both at the same B,
  always. Any comparison at unequal budget is marketing, not evidence.

At a 92% ceiling, lambda for additional strong spend is usually small on
easy instances (already solved) and on hopeless instances (strong also
fails; row 1). It is largest exactly on the solvable-hard residual, which
is where the cheap portfolio must win on gain-per-cost or not at all.

### 6.8 The estimator, assembled

```
Signals per instance after k attempts:
  tests:        pass/fail per candidate, failing test ids
  disagreement: distinct answers, vote share v, duplicate pairs
  constraints:  unresolved count u and types, change since last attempt
  history:      per-arm Beta(alpha,beta), pairwise rho, selector stats

Estimate:
  r_hat      = P(incumbent correct | signals)          [calibrated on logs]
  rho_local  = shrunk duplicate-based error correlation [Section 6.5]
  p_bar_a    = (alpha_a + s_i(a)) /
               (alpha_a + beta_a + n_i(a) + SUM_b rho_ab n_i(b))
  s_flip,s_harm from selector logs for this task family
  lambda     = marginal accuracy per cost of strong arm at this budget

For each arm a in {cheap configs..., strong, revise}:
  draw p_tilde_a ~ Beta(alpha_a + s_i(a), beta_a + n_eff(a))
  MVOA_tilde_a = (1-r_hat) * p_tilde_a * s_flip_a
               - r_hat * (1-p_tilde_a) * s_harm_a
               - lambda * c_a

Decision:
  if any candidate verified-pass and false-pass rate negligible: STOP
  elif max_a MVOA_tilde_a > 0: spawn argmax arm
  else: STOP (submit incumbent, or escalate to strong arm only if the
        strong arm itself clears the gate when evaluated as an arm)
```

Cold-start calibration for r_hat (placeholders to be replaced by fitted
values from the first logged episodes; stated here so the rule is runnable
on day one, explicitly not empirical findings):

- Verified test pass by incumbent: r_hat = 1 - (suite false-pass rate),
  default false-pass rate 0.02 until measured.
- Tests fail, or no tests: r_hat starts from the historical base rate of
  "best candidate so far is actually correct" for the task family, then
  adjusts down with unresolved constraints u and up with vote share v,
  via a logistic model fitted on logs:
  logit(r_hat) = t0 + t1*v - t2*u_norm + t3*test_pass_fraction.
  Fit t by logistic regression on past episodes; until enough episodes
  exist, use conservative values (small r_hat when tests fail) so the
  allocator errs toward buying diverse attempts on unsolved instances
  and toward stopping only on verified passes.

### 6.9 Worked illustration (hypothetical numbers, not measurements)

Suppose cost units: strong attempt = 10, cheap attempt = 1, budget B = 10
per instance on average. Segments are invented to show the arithmetic and
to land strong solo at 92%. Do not quote as results.

| Segment | Share | Strong q | Cheap behaviour | Portfolio policy | Portfolio success |
|---|---|---|---|---|---|
| A: easy for cheap | 75% | 0.98 | p = 0.80 per attempt, tests verify | Cheap first; stop on pass (avg 1.2 attempts) | 0.995 |
| B: hard but solvable, diverse failures | 17% | 0.88 | p = 0.30, rho = 0.2 across configs | Spend refunded budget here: up to 7 diverse attempts, tests select | about 0.92 |
| C: hard, correlated cheap failures | 8% | 0.44 | p = 0.02, rho = 0.8 | Cheap posterior collapses after about 3 failures; estimator escalates to strong arm once | 0.44 (strong arm) |

Strong solo overall: 0.75*0.98 + 0.17*0.88 + 0.08*0.44 = 0.920.
Portfolio overall: 0.75*0.995 + 0.17*0.92 + 0.08*0.44 = 0.938.
Average portfolio spend: 0.75*1.2 + 0.17*7 + 0.08*(3 cheap + 1 strong = 13,
capped by reallocation) which must be checked against B = 10 on average:
0.9 + 1.19 + 1.04 = 3.13 cost units, well under budget, leaving headroom
to buy more attempts in B or to bank savings. The point of the example is
the mechanism, not the totals: the win comes from (1) refusing to pay
strong prices in segment A, (2) converting the refund into diverse
attempts in segment B where p_bar has not collapsed and s_flip is high,
and (3) refusing to burn budget in segment C beyond what identifies it
as segment C, then using the strong arm there at its own gate. Remove
tests (s_flip falls to vote levels), or set rho = 0.9 in segment B, and
the same arithmetic no longer beats 0.92. That sensitivity is the
estimator working as intended.

### 6.10 Stopping rules (summary)

Stop spawning when any of these holds:

1. Verified solve with negligible false-pass rate (elimination).
2. max_a MVOA_tilde_a <= 0: no arm's expected gain beats its harm plus price.
3. Posterior collapse: p_bar for every affordable arm below the price
   threshold (the instance is unsolvable for this portfolio at this
   budget; row 3). One strong-arm evaluation may still be run through
   the same gate before giving up.
4. Saturation: n_eff at the 1/rho_bar cap and marginal coverage gain
   under the cap below price (Section 6.5).
5. Budget exhausted. Budget is a hard constraint, priced continuously by
   lambda, not a target to be spent.

---

## 7. When cheap-plus-orchestration cannot beat strong solo

State these plainly in any proposal, with the log measurements that would
detect each:

1. **Nested errors.** Cheap successes are a subset of strong successes
   and segment-A savings are small (strong is already cheap relative to
   the work). Test: 2x2 outcome table on a common sample; complementarity
   near zero after conditioning on difficulty.
2. **No selector.** No executable tests and no verifier better than
   voting: s_flip low, s_harm rising in k (rows 1, 5). Coverage rises,
   accuracy does not. Test: coverage-selection gap per task family.
3. **Undiluted correlation.** All affordable diversity leaves rho high on
   the residual (shared base-model misconceptions). Test: conditional
   wrong-agreement rate on strong-failure instances specifically, not
   overall.
4. **Homogeneous tasks.** Little variance in difficulty across instances:
   adaptive allocation has nothing to reallocate (row 2's chat result).
   Test: distribution of per-instance p_bar; if it is a spike, gains are
   capped.
5. **Ceiling is information, not compute.** Residual failures need facts
   or tools no affordable arm has (row 12: EVPI for compute-style
   observations is near zero; the valuable observation is a different
   kind, e.g. retrieval or execution). Test: manual audit of residual
   failures; if extra samples from any config never contain a correct
   candidate (coverage at large k is flat), stop buying samples and buy
   the missing capability instead.

---

## 8. Logging and calibration protocol

The estimator is only as good as its fitted parameters. Minimum per-episode
log: instance features (Rice features: task family, constraint counts and
types, difficulty proxies), arm configuration id, cost spent, candidate
answer id (for duplicate/disagreement computation), per-test pass/fail,
unresolved constraints before and after, verifier/vote outcome, final
verified correctness (held-out tests or human/ground-truth label where
available). From these logs, fit and periodically refit:

- alpha_a(x), beta_a(x): per-arm success posteriors by feature group,
  with shrinkage (Section 6.3).
- rho_{a,b}: pairwise error correlation, estimated from joint wrong
  outcomes, with the instance-local duplicate update (Section 6.5).
- s_flip, s_harm: selector confusion statistics per task family and
  selector type (Section 6.4).
- r_hat calibration: logistic or isotonic fit of incumbent correctness on
  (test outcomes, vote share, unresolved constraints) (Section 6.8). Audit
  with reliability curves; refit on schedule and after any prompt/model
  change, since all parameters are configuration-specific.
- lambda: strong-arm marginal accuracy per cost by budget level, from
  logged strong attempts including revisions (Section 6.7).

Evaluation discipline:

- Always compare at equal total budget B, counting *all* spend: attempts,
  verifier calls, feature computation, and escalation. Row 3's published
  critique is the standing warning that estimation overhead must be inside
  the budget line.
- Report the virtual-best (oracle portfolio) accuracy and the
  coverage-selection gap alongside realised accuracy, so reviewers can see
  whether losses come from generation, correlation, or selection.
- Pre-register the stopping rule before measuring gains at the 92%
  ceiling. With at most 8 points of headroom, undisciplined threshold
  tuning can manufacture a spurious fraction of a point; hold out a
  frozen evaluation set for the final number.
- Track calibration of r_hat and p_bar_a (reliability diagrams per task
  family). A miscalibrated posterior does not merely add noise; it
  systematically overbuys attempts on hopeless instances and underbuys on
  solvable-hard ones, which is precisely the allocation error the system
  exists to prevent.

---

## 9. Bottom line for Agora Gen1

1. Buy cheap first attempts everywhere; eliminate on verified pass. This
   refunds most of the strong-solo budget on easy instances (rows 3, 9, 13).
2. Price every further spawn with MVOA (Section 6.8): posterior success
   probability from history and within-instance failures, discounted by
   measured error correlation, multiplied by measured selection quality,
   minus measured harm, minus budget shadow price. No self-reported
   confidence anywhere in the chain (row 15).
3. Spend the refund on the solvable-hard residual: diverse failures,
   high disagreement, unresolved constraints that are shrinking. Refuse
   to spend it on collapsed posteriors and unanimous correlated failures;
   escalate those instances to the strong arm only through the same gate.
4. Expect the total gain over 92% to be a defended fraction of the
   8-point EVPI bound, not a new scaling curve. The literature's large
   multipliers (4x efficiency, double-digit points) were measured far
   from ceilings, or against uniform baselines. Near 92%, LATS's
   +1.7 points at a 91% base (row 7) is the honest scale of expectation
   for search alone; allocation across instances and arms is where the
   remaining points must be earned.

---

## 10. Primary references

- Agrawal, S. and Goyal, N. (2012). Analysis of Thompson Sampling for the
  Multi-armed Bandit Problem. COLT / PMLR 23:39-39.26.
- Auer, P. (2002). Using Confidence Bounds for Exploitation-Exploration
  Trade-offs. Journal of Machine Learning Research 3:397-422.
- Chen, L. et al. (2023). FrugalGPT: How to Use Large Language Models While
  Reducing Cost and Improving Performance. arXiv:2305.05176.
- Chu, W., Li, L., Reyzin, L., and Schapire, R. (2011). Contextual Bandits
  with Linear Payoff Functions. AISTATS / PMLR 15.
- Damani, M. et al. (2025). Learning How Hard to Think: Input-Adaptive
  Allocation of LM Computation. ICLR 2025. arXiv:2410.04707.
- Durrant, R. et al. (2020). A Diversity-aware Model for Majority Vote
  Ensemble Accuracy. AISTATS / PMLR 108.
- Howard, R. A. (1966). Information Value Theory. IEEE Transactions on
  Systems Science and Cybernetics.
- Kadavath, S. et al. (2022). Language Models (Mostly) Know What They Know.
  arXiv:2207.05221.
- Lightman, H. et al. (2023). Let's Verify Step by Step. ICLR 2024.
  arXiv:2305.20050.
- Ong, D. et al. (2024). RouteLLM: Learning to Route LLMs with Preference
  Data. arXiv:2406.18665. LMSYS report, 2024.
- Raiffa, H. and Schlaifer, R. (1961). Applied Statistical Decision
  Theory. Harvard Business School Press.
- Rice, J. R. (1976). The Algorithm Selection Problem. Advances in
  Computers 15:65-118.
- Snell, C., Lee, J., Xu, K., and Kumar, A. (2024). Scaling LLM Test-Time
  Compute Optimally can be More Effective than Scaling Model Parameters.
  ICLR 2025. arXiv:2408.03314.
- Thompson, W. R. (1933). On the Likelihood that One Unknown Probability
  Exceeds Another in View of the Evidence of Two Samples. Biometrika 25.
- Wang, X. et al. (2022). Self-Consistency Improves Chain of Thought
  Reasoning in Language Models. ICLR 2023. arXiv:2203.11171.
- Wang, Y. et al. (2025). MixLLM: Dynamic Routing in Mixed Large Language
  Models. NAACL 2025.
- Xiong, M. et al. (2024). Can LLMs Express Their Uncertainty? An
  Empirical Evaluation of Confidence Elicitation in LLMs. ICLR 2024.
- Xu, L., Hutter, F., Hoos, H. H., and Leyton-Brown, K. (2008). SATzilla:
  Portfolio-based Algorithm Selection for SAT. Journal of Artificial
  Intelligence Research 32:565-606.
- Yao, S. et al. (2023). Tree of Thoughts: Deliberate Problem Solving with
  Large Language Models. NeurIPS 2023. arXiv:2305.10601.
- Zhou, A. et al. (2024). Language Agent Tree Search Unifies Reasoning,
  Acting, and Planning in Language Models. ICML 2024 / PMLR 235.
  arXiv:2310.04406.
- Zuo, B. et al. (2025). Strategic Scaling of Test-Time Compute: A Bandit
  Learning Approach. arXiv:2506.12721.
