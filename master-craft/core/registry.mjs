// Terms describe evidence of intent. No term can grant a tool or permission.
export const registry = {
  research: {
    title: "Research and sources", summary: "Check claims against independent evidence and reconcile discrepancies.",
    check: "Tie each decision-changing claim to dated evidence and give the strongest contrary finding.",
    cues: /research|investigat\w*|official (?:pages?|records?|sites?)|deadlines?|competitors?|sources?|look up|literature|studies|citations?|find evidence|public filings|fact[ -]?check|eligibility|scholarship requirements|current rates|verify (?:the |this )?claim/
  },
  reasoning: {
    title: "Decisions and arguments", summary: "Compare alternatives under uncertainty or test a line of reasoning.",
    check: "Show which assumption or counterexample could reverse the conclusion.",
    cues: /decid\w*|decision|choose between|weigh|trade[ -]?offs?|counterexample|argument|challenge (?:my|our) assumptions|pros and cons|think through|dilemma|reasoning/
  },
  engineering: {
    title: "Software engineering", summary: "Trace failures, change code and test behaviour.",
    check: "Record a reproduction, expected behaviour and regression result at a known revision.",
    cues: /debug\w*|bugs?|regression|slow|latency|crash\w*|failing|fails?|refactor\w*|implement\w*|cod(?:e|ing)|script|unit tests?|integration tests?|test suite|add tests?|fix(?:es)?|patch|tests|memory use|search (?:index|engine|results|quality)|performance|build (?:a |an |the )?(?:feature|api|app|service|plugin|component|tool)|database|stack trace|endpoint|runtime|repository|pull request/
  },
  coordination: {
    title: "Team coordination", summary: "Divide independent work and reconcile competing findings.",
    check: "Prove ownership, prerequisites and reviewer independence or disclose solo review.",
    cues: /agents?|subagents?|parallel\w*|delegat\w*|handoffs?|reviewers?|independent teams?|coordinate|specialists?|orchestrat\w*/
  },
  product: {
    title: "Product decisions", summary: "Identify customer needs and design useful product experiments.",
    check: "Define population, denominator, time window and a harm measure before interpreting results.",
    cues: /product (?:strategy|experiment|discovery|metrics?|requirements)|roadmap|which features|usability experiment|user (?:interviews?|feedback|needs)|funnel|conversion rate|success metrics?|a\/b|cohorts?|prioriti[sz]\w*|activation rate|churn|user retention/
  },
  interface: {
    title: "Interfaces and UX", summary: "Review or redesign screens and interactions for people using real devices.",
    check: "Inspect narrow and wide views, keyboard path, recovery and task completion. Mark missing observations.",
    cues: /ui|ux|usability|websites?|web pages?|landing page|dashboards?|accessib\w*|keyboard|wireframes?|responsive|screens?|mobile|navigation|interfaces?|prototype|checkout flow|contrast|layouts?|sign[ -]?up form|onboarding flow/
  },
  brand: {
    title: "Brand identity", summary: "Develop positioning, names, logos and a consistent identity system.",
    check: "Test recognition in a small single-colour use and one real application. State clearance limits.",
    cues: /brands?|branding|logos?|wordmark|positioning|naming|visual identity|name (?:a |the |my |our )?(?:company|product|business|startup|app|venture)/
  },
  visual: {
    title: "Visual communication", summary: "Compose a poster, campaign asset or sequence for its actual format.",
    check: "Read the final export at target size and check facts, crop, rights and contrast.",
    cues: /posters?|carousels?|flyers?|graphics?|composition|illustrat\w*|art direction|storyboard|photograph\w*|social (?:media )?assets?|image generation|banner|infographic/
  },
  writing: {
    title: "Writing and editing", summary: "Draft or revise for a reader, format and optional personal voice.",
    check: "Compare meaning and certainty against supplied material. Flag invented details.",
    cues: /writ(?:e|ing)|rewrit\w*|email|letter|essay|voice|captions?|copywriting|copy|personal statement|cover letter|tutorial|documentation|tone|posts?|draft|proofread|bio|article|message|memoir|newsletter|speech|prose|paragraph/
  },
  quantitative: {
    title: "Mathematics and models", summary: "Test a formula, forecast or optimisation against a baseline.",
    check: "Recompute a small known case, inspect units and test a boundary or sensitivity.",
    cues: /mathemat\w*|optimi[sz]ation|monte carlo|simulat\w*|financ\w* (?:models?|projections?|analysis)|forecast\w*|portfolio|profitability|cash flow|sensitivity|assumptions of (?:the )?model|valuations?|discount rate|interest rate|probabil\w*|bootstrap|confidence intervals?|statistics|regression model|prove|proof|derive|theorem|equation|spreadsheet|revenue|variance|backtest\w*|loans?|algorithm\w*|constraints? solver/
  },
  assurance: {
    title: "Security and privacy review", summary: "Check authorised evidence against defensive controls.",
    check: "Link each finding to redacted evidence, impact and a safe verification step.",
    cues: /security|privacy|permissions?|access controls?|least privilege|consent|authori[sz]ation|sensitive data|confidential|data protection|authentication|secrets|threat model|risk assessment/
  },
  reports: {
    title: "Reports and presentations", summary: "Build a decision document from traceable evidence.",
    check: "Trace figures to inputs and inspect the delivered pages for legibility and omissions.",
    cues: /decks?|slides?|presentations?|reports?|pdf|briefing|executive summary|white paper|board memo|powerpoint/
  },
  release: {
    title: "Release readiness", summary: "Separate readiness, publication and verification of a live revision.",
    check: "Match the authorised revision to target evidence and record rollback readiness.",
    cues: /deploy\w*|releases?|rollback|roll back|vercel|go live|publish|ship|rollout|push live/
  },
  outreach: {
    title: "Professional outreach", summary: "Identify a relevant opportunity and write a specific first contact.",
    check: "Verify the reason for contact and leave a draft unless sending was separately authorised.",
    cues: /cold (?:email|outreach|message)|networking|outreach|mentors?|(?:prospective|potential) (?:business partner|sponsor|clients?)|recruiter|introduce myself|job leads?|find opportunities|referral/
  }
};
