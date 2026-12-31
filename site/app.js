const directoryView = document.querySelector("#directory-view");
const detailView = document.querySelector("#detail-view");
const grid = document.querySelector("#skill-grid");
const filtersEl = document.querySelector("#filters");
const searchInput = document.querySelector("#search-input");
const resultsCount = document.querySelector("#results-count");
const emptyState = document.querySelector("#empty-state");
const emptyHint = document.querySelector("#empty-hint");
const clearCategory = document.querySelector("[data-clear-category]");
const clearFilters = document.querySelector("#clear-filters");
const detail = document.querySelector("#skill-detail");
const template = document.querySelector("#skill-card-template");

let skills = [];
let specialists = [];
let libraryMode = 'specialists';
let directoryStateTouched = false;
const allItems=()=>libraryMode==='specialists'?specialists:skills;
function setMode(mode){
  directoryStateTouched=true;
  libraryMode=mode==='guides'?'guides':'specialists';
  document.querySelectorAll('[name=library-view]').forEach(i=>i.checked=i.value===libraryMode);
  activeCategory='All';
  renderFilters();
  renderCards();
}
let currentView = 0;
let activeCategory = "All";
let query = "";
let directoryReturn = null;
const libraryTitle = "Hayalows Skills";
const detailTitle = name => name + " · " + libraryTitle;
const staticDetail = !detailView.hidden && detail.querySelector("h1")
  ? { path: location.pathname.replace(/\/$/, ""), html: detail.innerHTML }
  : null;
let activeRoute = null;
function skillPath(slug) { return "/skill/" + encodeURIComponent(slug); }
function specialistPath(slug) {
  return slug === "master-craft" ? skillPath(slug) : "/specialist/" + encodeURIComponent(slug);
}
function setTitle(value) { document.title = value ? detailTitle(value) : libraryTitle; }
function syncRouteMeta(target) {
  const site = "https://skills.hayalows.com";
  const guide = target.kind === "skill" && skills.find(s=>s.slug===target.slug);
  const specialist = target.kind === "specialist" && specialists.find(s=>s.slug===target.slug);
  const item = guide || specialist;
  const missing = target.kind === "missing";
  const description = item
    ? item.description
    : missing ? "This link is unavailable. Find an available skill in the library."
    : "A public library of reusable Hayalows instructions for AI assistants.";
  const title = item ? detailTitle(item.name) : missing ? detailTitle("Page not found") : libraryTitle;
  const canonical = missing ? null : site + target.path;
  const link = document.head.querySelector('link[rel="canonical"]');
  if (canonical) {
    const node = link || document.createElement("link");
    node.rel="canonical";node.href=canonical;if(!link)document.head.append(node);
  } else link?.remove();
  function meta(attribute,key,value) {
    const old=document.head.querySelector('meta['+attribute+'="'+key+'"]');
    if (value===null) { old?.remove();return; }
    const node=old||document.createElement("meta");
    node.setAttribute(attribute,key);node.content=value;if(!old)document.head.append(node);
  }
  meta("name","robots",missing || specialist?.status==="source-only"?"noindex, follow":"index, follow");
  meta("name","description",description);
  meta("property","og:type",item?"article":"website");
  meta("property","og:title",title);
  meta("property","og:description",description);
  meta("property","og:url",canonical);
  meta("name","twitter:title",title);
  meta("name","twitter:description",description);
  const jsonLd=document.head.querySelector('script[type="application/ld+json"]');
  // On direct requests the static build owns the full structured data.
  // Clear a previous page's record rather than misrepresent a new SPA location.
  if(jsonLd) {
    try { if (JSON.parse(jsonLd.textContent).url !== canonical) jsonLd.remove(); }
    catch { jsonLd.remove(); }
  }
}
function focusDetailHeading() {
  const heading = detail.querySelector("h1");
  if (heading) { heading.tabIndex = -1; heading.focus({preventScroll:true}); }
}
function rememberDirectory() {
  if (!directoryView.hidden) {
    directoryReturn = {scroll:window.scrollY, element:document.activeElement};
  }
}
function beginDetail() {
  rememberDirectory();
  directoryView.hidden = true;
  detailView.hidden = false;
  window.scrollTo({top:0,behavior:"instant"});
  return ++currentView;
}
function showNotFound() {
  beginDetail();
  setTitle("Page not found");
  detail.innerHTML = '<header class="detail-header"><p class="detail-description">Page not found</p><h1>That skill isn’t here.</h1><p class="detail-description">The link may be out of date. Return to the library to find an available skill.</p><a class="button" href="/">Back to the library</a></header>';
  focusDetailHeading();
}
function preserveStaticError(path, retry) {
  if (staticDetail?.path !== path) return false;
  detail.innerHTML = staticDetail.html;
  const warning = document.createElement("div");
  warning.className = "loading-panel";
  warning.setAttribute("role","alert");
  warning.innerHTML = 'The interactive reading view could not load. You can still read this page or <button type="button" class="button secondary">Try again</button>.';
  warning.querySelector("button").addEventListener("click",retry);
  detail.prepend(warning);
  focusDetailHeading();
  return true;
}
const isProductDesign = slug => slug === "product-design-os";
let loadingLibrary = false;
let libraryReady = false;
const taskTerms = {
 "master-craft":"combine skills complex interdisciplinary work objective choose methods",
 "persistent-craft":"resume interrupted work",
 "product-design-os":"redesign dashboard design interface ux ui",
 research:"fact check investigate verify sources model release latest news evidence",
 reasoning:"resume interrupted work continue after crash checkpoint recovery persistent craft decisions compare options",
 engineering:"fix bug bugs debug debugging code slow search engine website performance tests software",
 coordination:"delegate agents coordinate team independent reviewers",
 product:"customer needs prioritise features metrics experiments conversion",
 interface:"audit a website redesign dashboard form onboarding search layout mobile app keyboard accessibility user experience ux ui",
 brand:"design a logo brand name positioning visual identity",
 visual:"make a flyer poster carousel campaign graphics",
 writing:"write an email essay letter revise copy personal voice",
 quantitative:"check a forecast calculate break even mathematical model optimise finance",
 assurance:"review security privacy permission risks quality assurance",
 reports:"make a report presentation powerpoint slides",
 release:"deploy publish verify release rollback website web app deployment",
 outreach:"find opportunities contact prospect cold email"
};
const normalise = (value) => String(value ?? "").toLowerCase().normalize("NFKD")
  .replace(/\p{M}/gu,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
const stopWords=new Set(["a","an","the","to","for","and","my","our","how","can","i","of","in","is","it","be","as","with","on","by","please","help","me","want","need","would","like","this","that","you","your","skill","skills","guide","guides"]);
function tokens(value){return normalise(value).split(/\s+/).filter(Boolean);}
function queryTerms(value) {
  const all=tokens(value), meaningful=all.filter(word=>!stopWords.has(word));
  // Keep standalone short words searchable (e.g. "a", "the"); do not turn
  // punctuation, a non-Latin query, or a stop-word-only query into "show all".
  return [...new Set(meaningful.length?meaningful:all)];
}
function tokenPrefix(terms,word) {return terms.some(term=>term.startsWith(word));}
function containsPhrase(haystack,phrase) {return (' '+haystack+' ').includes(' '+phrase+' ');}
function updateFilterStates(){
  filtersEl.querySelectorAll(".filter").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.category===activeCategory)));
  if(activeCategory==="All")filtersEl.scrollLeft=0;
}
function focusSearch(){searchInput.scrollIntoView({block:"center",behavior:"instant"});searchInput.focus({preventScroll:true});}


const categoryOrder = ["All", "Product & UX", "Design & Frontend", "Engineering", "Writing", "Brand", "Reports & Research", "Workflow"];

function escapeHtml(value = "") {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function formatInline(value,slug) {
  let text = escapeHtml(value);
  text = text.replace(/`([^`]+)`/g, "<code>$1</code>");
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  // Resolve only repo-relative resources from a reviewed specialist entry.
  if (slug) {
    text = text.replace(/\[([^\]]+)\]\((\.\.\/)?([\w-]+(?:\/[\w-]+)*\.(?:md|txt|mjs))\)/g,
      (_, label, parent, path) => {
        const target = parent ? path : slug+'/'+path;
        const sibling = target.match(/^([a-z0-9-]+)\/SKILL\.md$/);
        if (sibling && specialists.some(item=>item.slug===sibling[1])) {
          return '<a href="'+specialistPath(sibling[1])+'">'+label+'</a>';
        }
        return '<a href="https://github.com/hayalows/Skills/blob/main/'+target+'" target="_blank" rel="noreferrer">'+label+'</a>';
      });
  }
  return text;
}

function renderMarkdown(markdown,slug="") {
  const inlineMarkdown = value => formatInline(value,slug);
  const body = markdown.replace(/^---\n[\s\S]*?\n---\n?/, "").trim();
  const lines = body.split(/\r?\n/);
  const html = [];
  let paragraph = [];
  let listType = null;
  let inCode = false;
  let code = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    html.push(`<p>${inlineMarkdown(paragraph.join(" "))}</p>`);
    paragraph = [];
  };
  const closeList = () => {
    if (!listType) return;
    html.push(`</${listType}>`);
    listType = null;
  };
  let table = [];
  const cells = (row) => row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
  const flushTable = () => {
    if (!table.length) return;
    const rows = table;
    table = [];
    const hasHeader = rows.length > 1 && /^\s*\|?[\s:|-]+\|?\s*$/.test(rows[1]) && rows[1].includes("-");
    if (!hasHeader) {
      html.push(`<p>${inlineMarkdown(rows.join(" "))}</p>`);
      return;
    }
    const head = cells(rows[0]).map((cell) => `<th scope="col">${inlineMarkdown(cell)}</th>`).join("");
    const body = rows.slice(2).map((row) => `<tr>${cells(row).map((cell) => `<td>${inlineMarkdown(cell)}</td>`).join("")}</tr>`).join("");
    html.push(`<div class="table-scroll" role="region" aria-label="Table" tabindex="0"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`);
  };

  for (const line of lines) {
    if (line.trim().startsWith("```")) {
      flushParagraph();
      closeList();
      if (!inCode) {
        inCode = true;
        code = [];
      } else {
        html.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
        inCode = false;
      }
      continue;
    }
    if (inCode) {
      code.push(line);
      continue;
    }
    if (line.trim().startsWith("|")) {
      flushParagraph();
      closeList();
      table.push(line);
      continue;
    }
    flushTable();
    if (!line.trim()) {
      flushParagraph();
      closeList();
      continue;
    }

    const heading = line.match(/^(#{1,4})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      closeList();
      const level = heading[1].length;
      if (level === 1 && !html.length) continue; // The detail header already names the first guide.
      const renderedLevel=level===1?2:level;
      html.push(`<h${renderedLevel}>${inlineMarkdown(heading[2])}</h${renderedLevel}>`);
      continue;
    }

    if (/^---+$/.test(line.trim())) {
      flushParagraph();
      closeList();
      html.push("<hr>");
      continue;
    }

    const unordered = line.match(/^\s*[-*]\s+(.+)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);
    if (unordered || ordered) {
      flushParagraph();
      const nextType = unordered ? "ul" : "ol";
      if (listType !== nextType) {
        closeList();
        listType = nextType;
        html.push(`<${listType}>`);
      }
      html.push(`<li>${inlineMarkdown((unordered || ordered)[1])}</li>`);
      continue;
    }

    if (line.trim()===">") { flushParagraph(); closeList(); continue; }
    if (line.startsWith("> ")) {
      flushParagraph();
      closeList();
      html.push(`<blockquote>${inlineMarkdown(line.slice(2))}</blockquote>`);
      continue;
    }

    paragraph.push(line.trim());
  }

  flushParagraph();
  closeList();
  flushTable();
  if (inCode) html.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
  return html.join("\n");
}

const symbols = {
  All:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  "Product & UX":"M3 4h18v16H3zM3 9h18M9 9v11",
  Engineering:"m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18",
  Writing:"m4 15 12-12 5 5-12 12-6 1zM13 6l5 5",
  Brand:"m12 2 10 10-10 10L2 12zM12 7v10M7 12h10",
  "Reports & Research":"M3 3v18h18M8 16v-5m5 5V5m5 11V8",
  Workflow:"M3 3h7v7H3zM14 14h7v7h-7zM7 10v7h7m0-11h6m-3-3v6",
  master:"m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"
};
function icon(key) {
  return '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+symbols[key]+'"/></svg>';
}

function renderFilters() {
  filtersEl.innerHTML = "";
  const categories = categoryOrder.filter((category) => category === "All" || allItems().some((skill) => skill.category === category));
  for (const category of categories) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "filter";
    button.dataset.category = category;
    button.innerHTML = icon(category)+'<span>'+escapeHtml(category)+'</span><small></small>';
    button.setAttribute("aria-pressed", String(activeCategory === category));
    button.addEventListener("click", () => {
      directoryStateTouched = true;
      activeCategory = category;
      updateFilterStates();
      renderCards();
    });
    filtersEl.appendChild(button);
  }
}

// Search the identity first. For short inputs, word prefixes are limited to
// names, slugs and published aliases; exact acronyms can also match task terms.
// Longer terms may match word prefixes anywhere in the public description.
function score(skill,words,rawQuery,hasQuery) {
  if(!hasQuery)return skill.slug==="master-craft"?100:isProductDesign(skill.slug)?90:0;
  if(!words.length)return -1;
  const topics=isProductDesign(skill.slug)?"redesign app website dashboard human interface AI UI UX design polish layout shift skeleton keyboard accessibility font loading visual taste state machine performance design system comprehensive review":"";
  const identity=normalise([skill.name,skill.slug,skill.canonicalName,...(skill.aliases||[])].join(" "));
  const title=normalise(skill.name), titleTerms=tokens(title);
  const identityTerms=tokens(identity), disciplineTerms=tokens([skill.category,skill.family].join(" "));
  const ownTask=normalise(taskTerms[skill.slug]);
  const task=normalise([ownTask,taskTerms[skill.family],topics].join(" "));
  const contextTerms=tokens([skill.description,summaries[skill.slug],task].join(" "));
  let relevance=0;
  for (const word of words) {
    const length=[...word].length;
    let weight=0;
    if(titleTerms.includes(word)) weight=24;
    else if(identityTerms.includes(word)) weight=18;
    else if(tokenPrefix(titleTerms,word)) weight=12;
    else if(tokenPrefix(identityTerms,word)) weight=9;
    else if(length>=2 && disciplineTerms.includes(word)) weight=6;
    else if(length>=2 && contextTerms.includes(word) && !stopWords.has(word)) weight=4;
    else if(length>=4 && tokenPrefix(disciplineTerms,word)) weight=3;
    else if(length>=4 && tokenPrefix(contextTerms,word)) weight=1;
    // Match compounds in public titles (e.g. "copy writing" or "copywriting"),
    // never arbitrary substrings in a long description.
    else if(length>=4 && identityTerms.some(term=>term.includes(word))) weight=2;
    if(!weight)return -1;
    relevance+=weight;
  }
  const phrase=words.join(" ");
  return relevance+(title===rawQuery||title===phrase?200:0)+(containsPhrase(title,phrase)?80:0)
    +(words.length>1&&containsPhrase(task,phrase)?8:0)
    +(skill.family&&words.length>1&&containsPhrase(ownTask,phrase)?16:0);
}

const summaries = {
  "master-craft":"Describe what you want to do. Master Craft picks the skills, puts them in order and tells you what to check.",
  "product-design-os":"Design a screen or improve an existing one. Check how people find their way, complete a task and recover from mistakes.",
  "agent-team-architect":"Split work across agents and give a separate reviewer clear criteria for checking the result.",
  "behavioral-interaction-design":"Help people start a task or return to it without pressuring them to stay.",
  "business-craft":"Review your offer, pricing, sales and costs to decide what to change next.",
  "consulting-grade-reports-decks":"Turn a decision into a report or slide deck with supporting charts and sources.",
  "create-opportunities":"Find a specific need and plan a small project that shows how you could help.",
  "creative-studio":"Explore several visual concepts, pick a direction and carry it through a set of finished designs.",
  "deep-intelligence":"Investigate a question, compare independent sources and test competing explanations.",
  "design-taste-frontend":"Build a page around real content and refine its layout, spacing and typography.",
  "engineering-workshop":"Reproduce a software bug, trace its cause and test the fix where the failure began.",
  "form-and-signal":"Try different layouts for the same artwork using scale, type and colour to guide the eye.",
  "gemini-frontend-design":"Plan the opening of a webpage, choose imagery and review how the whole page reads.",
  "goldweight":"Check cultural references, local names and character support before using them in a design.",
  "graphic-design-taste":"Choose a grid and arrange text and images so the reader sees the main point first.",
  "human-copywriting":"Write sales copy that answers a reader’s doubts and supports the offer with evidence.",
  "human-poster-craft":"Simplify a poster’s message and compare three layouts before refining the artwork.",
  "identity-studio":"Create alternative SVG concepts and prepare the artwork for a blind review.",
  "interface-workshop":"Build and test a specific interaction, including what happens before and after a click.",
  "logo-design-intelligence":"Develop a logo symbol and lettering, refine their proportions and test how they work together.",
  "lunour-brand-strategy":"Clarify who the brand serves and decide between a refresh and a full rebrand.",
  "lunour-naming":"Explore names for a brand and compare candidates against the naming brief.",
  "model-assurance":"Check a forecast or model by tracing formulas, repeating a calculation and changing assumptions.",
  "persistent-craft":"Resume interrupted work by finding the first unfinished step and checking what still holds.",
  "premium-editorial-report-pdf":"Lay out a report or slide deck with readable charts, source notes and a clear page sequence.",
  "product-evidence":"Plan how to measure a product change and decide if the results support a wider rollout.",
  "proof-studio":"Inspect finished artwork for alignment errors and check what draws the eye first.",
  "thoughtful-cold-email":"Write a first email around a verified detail and make it easy for the recipient to reply.",
  "ui-ux-craft":"Use design research to explain a layout decision and check how it affects the user’s task.",
  "vercel-deployment-steward":"Check the Vercel project, deployment limits and rollback options before publishing.",
  "visual-intelligence":"Study a design reference, record its source and apply a useful idea to your own work.",
  "website-ux-audit":"Walk through a website without editing it. Identify where people may get stuck and rank the fixes."
};
function renderCards() {
  if(!libraryReady)return;
  const words=queryTerms(query),rawQuery=normalise(query),hasQuery=Boolean(query.trim());
  const matches=allItems().map(skill=>({skill,score:score(skill,words,rawQuery,hasQuery)}))
    .filter(x=>x.score>=0);
  const counts=new Map();
  for(const {skill} of matches)counts.set(skill.category,(counts.get(skill.category)||0)+1);
  filtersEl.querySelectorAll(".filter").forEach(button=>{
    const category=button.dataset.category;
    const count=category==="All"?matches.length:(counts.get(category)||0);
    button.querySelector("small").textContent=count;
  });
  const filtered=matches.filter(({skill})=>activeCategory==="All"||skill.category===activeCategory)
    .sort((a,b)=>b.score-a.score||a.skill.name.localeCompare(b.skill.name)).map(x=>x.skill);
  grid.replaceChildren();
  grid.setAttribute("aria-busy","false");
  const fragment=document.createDocumentFragment();

  for (const skill of filtered) {
    const card = template.content.firstElementChild.cloneNode(true);
    card.href = libraryMode==='specialists'?specialistPath(skill.slug):skillPath(skill.slug);
    if(skill.status==="source-only")card.querySelector(".card-status").textContent="Source only";
    if (skill.featured||skill.slug==="master-craft") {card.classList.add("is-featured");card.querySelector(".card-status").textContent="Start here";}
    card.querySelector(".card-category").textContent = skill.category;
    card.querySelector(".card-title").textContent = skill.name;
    card.querySelector(".symbol").innerHTML=icon(skill.slug==="master-craft"?"master":skill.category);
    card.querySelector(".card-description").textContent = summaries[skill.slug] || skill.description;
    if(skill.status==="professional"||libraryMode==="guides")card.querySelector(".card-status").hidden=true;
    card.setAttribute("aria-label", `Open ${skill.name}`);
    fragment.appendChild(card);
  }
  grid.appendChild(fragment);

  const noun=libraryMode==="guides"?"guide":"skill";
  resultsCount.textContent = filtered.length+" "+noun+(filtered.length===1?"":"s");
  resultsCount.classList.toggle("sr-only",activeCategory==="All"&&!query.trim());
  try { sessionStorage.setItem("hayalows.library",JSON.stringify({libraryMode,activeCategory,query})); } catch {}
  emptyState.hidden = filtered.length !== 0;
  const otherMatches=activeCategory!=="All"&&matches.length>0&&filtered.length===0;
  clearCategory.hidden=!otherMatches;
  clearCategory.textContent=otherMatches?"Search all disciplines ("+matches.length+")":"Search all disciplines";
  emptyHint.textContent=otherMatches
    ? "No matches in "+activeCategory+". Other disciplines have results."
    : words.length ? "Try a different skill name or task." : "Enter a skill name or task to search.";
  grid.hidden = filtered.length === 0;
  clearFilters.hidden = activeCategory === "All" && !query.trim();
}

function clearAll() {
  directoryStateTouched = true;
  activeCategory = "All";
  query = "";
  searchInput.value = "";
  updateFilterStates();
  renderCards();
  focusSearch();
}

async function openSkill(slug) {
  const skill = skills.find(item => item.slug === slug);
  if (!skill) return showNotFound();
  const view = beginDetail();
  setTitle(skill.name);
  if (staticDetail?.path !== skillPath(slug)) {
    detail.innerHTML = '<div class="loading-panel" role="status">Loading guide…</div>';
  } else {
    detail.innerHTML = staticDetail.html;
  }
  try {
    const response = await fetch(`/skills/${encodeURIComponent(slug)}.json`);
    if (!response.ok) throw new Error("Failed to load skill");
    const full = await response.json();
    if (view !== currentView) return;

    detail.innerHTML = `
      <header class="detail-header">
        <div class="detail-meta">
          <span class="detail-chip primary">${escapeHtml(full.category)}</span>
          <span class="detail-chip">Public guide</span>
        </div>
        <h1>${escapeHtml(full.name)}</h1>
        <p class="detail-description">${escapeHtml(full.description)}</p>
        <div class="task-panel">
          <label for="task-objective">What would you like to accomplish?</label>
          <textarea id="task-objective" rows="3" placeholder="Describe the result, constraints and what should be verified."></textarea>
          <p class="task-hint">Optional. Your text stays in this browser. Copy the prompt into your AI assistant; this site does not run the task.</p>
          <div class="detail-actions">
            <button class="button" type="button" data-copy-prompt>Copy task prompt</button>
            <button class="button secondary" type="button" data-download>Download guide</button>
          </div>
          <p class="copy-status" role="status"></p>
          <textarea id="manual-copy" readonly hidden aria-label="Prompt for manual copying"></textarea>
        </div>
        <div class="source-links"><a href="https://github.com/hayalows/Skills/tree/main#start-in-a-minute">Full professional installation</a>${full.slug==="master-craft"?' · <a href="https://github.com/hayalows/Skills/blob/main/master-craft/SKILL.md">Master Craft source</a>':''}</div>
      </header>
      <article class="skill-document" aria-label="Guide instructions">${renderMarkdown(full.markdown)}</article>
      <section class="specialist-panel" aria-labelledby="specialist-title" ${full.aliases?.length?'':'hidden'}>
        <h2 id="specialist-title">Full specialist methods</h2>
        <p>These are the source methods behind this guide. Read or install them for technical depth.</p>
        <ul>${(full.aliases||[]).filter(s=>/^[a-z0-9-]+$/.test(s)).map(s=>'<li><a href="'+(specialists.some(item=>item.slug===s)?specialistPath(s):'https://github.com/hayalows/Skills/tree/main/'+s)+'">'+escapeHtml(s.replaceAll('-',' '))+'</a></li>').join('')}</ul>
      </section>
    `;

    detail.querySelector("[data-copy-prompt]").addEventListener("click", async (event) => {
      const button = event.currentTarget;
      const task=detail.querySelector("#task-objective").value.trim();
      const prompt = `Use ${full.name} within my permissions. My task is: ${task||"[describe the result]"}.\n\n${full.markdown}`;
      const status=detail.querySelector(".copy-status");
      const manual=detail.querySelector("#manual-copy");
      try {
        await navigator.clipboard.writeText(prompt);
        manual.hidden=true;
        status.textContent="Prompt copied. Paste it into your AI assistant.";
      } catch {
        manual.hidden=false;
        manual.value=prompt;
        manual.focus();manual.select();
        status.textContent="Automatic copy is unavailable. Select and copy the prompt below.";
      }
    });

    detail.querySelector("[data-download]").addEventListener("click", () => {
      const anchor = document.createElement("a");
      anchor.href = "/bundles/" + full.slug + ".md";
      anchor.download = full.slug + ".md";
      anchor.click();

    });

    addContents();
    focusDetailHeading();
  } catch {
    if (view !== currentView) return;
    if (preserveStaticError(skillPath(slug),()=>openSkill(slug))) return;
    detail.innerHTML = '<header class="detail-header"><h1></h1><p role="alert">The guide could not load.</p><button type="button" class="button secondary" data-retry-guide>Try again</button></header>';
    detail.querySelector("h1").textContent=skill.name;
    detail.querySelector("[data-retry-guide]").addEventListener("click",()=>openSkill(slug));
    focusDetailHeading();
  }
}

let stopReading = () => {};

function backToTop() {
  const heading = directoryView.hidden ? detail.querySelector('h1') : document.querySelector('#hero-title');
  if (heading) {
    heading.tabIndex = -1;
    heading.focus({preventScroll:true});
  }
  window.scrollTo({top:0,behavior:'instant'});
}
document.querySelector('#back-top').addEventListener('click',backToTop);
document.addEventListener("click",event=>{
  if (!libraryReady || event.defaultPrevented || event.button !== 0 ||
      event.ctrlKey || event.metaKey || event.shiftKey || event.altKey ||
      !(event.target instanceof Element)) return;
  const link = event.target.closest("a[href]");
  if (!link || link.hasAttribute("download") || (link.target && link.target !== "_self")) return;
  const url = new URL(link.href,location.href);
  if (url.origin !== location.origin || (url.hash && !url.hash.startsWith("#/"))) return;
  const target = resolveRoute(url);
  if (target.kind === "missing") return; // Let actual missing URLs return HTTP 404.
  const next = target.path + url.search;
  event.preventDefault();
  if (activeRoute === target.path && location.pathname+location.search===next) {
    if (location.hash) history.pushState(null,"",next);
    if (target.kind === "directory") backToTop();
    return;
  }
  if (!directoryView.hidden && target.kind !== "directory") link.focus({preventScroll:true});
  history.pushState(null,"",next);
  route();
});

function addContents() {
  stopReading();
  const article = detail.querySelector('.skill-document');
  const headings = [...article.querySelectorAll('h2')];
  if (headings.length < 2) return;

  const nav = document.createElement('nav');
  nav.className = 'contents';
  nav.setAttribute('aria-label','On this page');
  nav.setAttribute('aria-live','off');
  nav.innerHTML = `
    <div class="contents-head">
      <h2>On this page</h2>
      <span class="position" aria-hidden="true"></span>
    </div>
    <ul></ul>
    <label class="section-picker">
      <span class="sr-only">On this page</span>
      <select></select>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="m3 6 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>
    </label>
    <button type="button" class="reader-top" aria-label="Back to top of instructions">
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M9 16V3M3 9l6-6 6 6" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>
      <span>Back to top</span>
    </button>
    <a class="reader-library" href="#/">← Library</a>`;
  const list = nav.querySelector('ul');
  const picker = nav.querySelector('select');
  const position = nav.querySelector('.position');
  const buttons = headings.map((heading,index) => {
    heading.id = 'section-'+index;
    heading.tabIndex = -1;
    const li = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = heading.textContent;
    button.setAttribute('aria-controls',heading.id);
    button.addEventListener('click',()=>jump(index));
    picker.add(new Option((index+1)+'. '+heading.textContent,index));
    li.append(button);
    list.append(li);
    return button;
  });
  nav.querySelector('.reader-top').addEventListener('click',backToTop);
  picker.addEventListener('change',()=>jump(picker.selectedIndex));
  article.before(nav);

  let active = -1;
  let frame = 0;
  let selectedAt = null;
  const narrow = matchMedia('(max-width:760px)');
  function mark(index,force=false) {
    if (!force && active===index) return;
    buttons[active]?.removeAttribute('aria-current');
    active = index;
    const button = buttons[index];
    button.setAttribute('aria-current','location');
    picker.selectedIndex = index;
    position.textContent = (index+1)+' / '+headings.length;
    if (narrow.matches || list.contains(document.activeElement)) return;
    // Move only the contents list. The reader controls page scroll and focus.
    const row = button.getBoundingClientRect();
    const box = list.getBoundingClientRect();
    if (row.top < box.top) list.scrollTop += row.top-box.top-4;
    else if (row.bottom > box.bottom) list.scrollTop += row.bottom-box.bottom+4;
  }
  function jump(index) {
    const heading = headings[index];
    heading.scrollIntoView({block:'start',behavior:'instant'});
    heading.focus({preventScroll:true});
    mark(index,true);
    // Several short sections can share the last reachable scroll position.
    selectedAt = scrollY;
  }
  function sync() {
    frame = 0;
    if (selectedAt===scrollY) return;
    selectedAt = null;
    const line = Math.min(144,Math.max(narrow.matches ? 84 : 48, innerHeight*0.18));
    // A short final section may never reach the reading line.
    const atEnd = Math.ceil(scrollY+innerHeight) >= document.documentElement.scrollHeight-1;
    let index = headings.length-1;
    if (!atEnd) {
      let lo=0, hi=headings.length;
      while (lo<hi) {
        const mid=Math.floor((lo+hi)/2);
        if (headings[mid].getBoundingClientRect().top<=line) lo=mid+1;
        else hi=mid;
      }
      index=Math.max(0,lo-1);
    }
    mark(index);
  }
  function schedule() {
    if (!frame) frame=requestAnimationFrame(sync);
  }
  const events = new AbortController();
  window.addEventListener('scroll',schedule,{passive:true,signal:events.signal});
  window.addEventListener('resize',()=>{selectedAt=null; schedule();},{signal:events.signal});
  const observer = new ResizeObserver(()=>{
    if(active>=0) mark(active,true);
    schedule();
  });
  observer.observe(article);
  observer.observe(detail.querySelector('.detail-header'));
  observer.observe(nav);
  sync();
  stopReading = () => {
    events.abort();
    observer.disconnect();
    cancelAnimationFrame(frame);
    stopReading = () => {};
  };
}

function addSpecialistPrompt(item,body,view){
  const panel=document.createElement('section');panel.className='task-panel';
  panel.innerHTML='<label for="specialist-task">Use this skill for a task</label><textarea id="specialist-task" rows="3" placeholder="Describe the outcome and constraints."></textarea><p class="task-hint">Copy the instructions into your assistant. Your task stays in this browser.</p><button class="button" type="button" data-copy-specialist>Copy task prompt</button><p class="copy-status" role="status"></p><textarea readonly hidden class="specialist-manual" aria-label="Prompt for manual copying"></textarea>';
  detail.querySelector('.specialist-check').before(panel);
  panel.querySelector('[data-copy-specialist]').addEventListener('click',async()=>{
    const task=panel.querySelector('#specialist-task').value.trim();
    const prompt='Use '+item.name+' within my permissions. Task: '+(task||'[describe the result]')+'\n\n'+body;
    const status=panel.querySelector('.copy-status'),manual=panel.querySelector('.specialist-manual');
    try{await navigator.clipboard.writeText(prompt);if(view!==currentView)return;manual.hidden=true;status.textContent='Prompt copied.'}
    catch{if(view!==currentView)return;manual.hidden=false;manual.value=prompt;manual.focus();manual.select();status.textContent='Select and copy the prompt below.'}
  });
}

function showDirectory() {
  const fromDetail = directoryView.hidden;
  currentView++;
  setTitle();
  detailView.hidden = true;
  directoryView.hidden = false;
  if(directoryReturn) {
    const {scroll,element}=directoryReturn;
    directoryReturn=null;
    window.scrollTo({top:scroll,behavior:"instant"});
    if (element instanceof HTMLElement && element.isConnected && directoryView.contains(element)) {
      element.focus({preventScroll:true});
    } else {
      searchInput.focus({preventScroll:true});
    }
  } else if(fromDetail) {
    backToTop();
  }
}

async function openSpecialist(slug){
  const item=specialists.find(s=>s.slug===slug)
  if(!item)return showNotFound();
  if(item.slug==='master-craft')return openSkill(item.slug);
  const view=beginDetail();
  setTitle(item.name);
  const reviewed=item.status==='professional'
  detail.innerHTML='<header class="detail-header"><p class="detail-description specialist-type"></p><h1 tabindex="-1"></h1><p class="detail-description specialist-description"></p><p class="specialist-check"></p><div class="detail-actions"><a class="button secondary specialist-source">GitHub source</a><a class="button secondary specialist-download" hidden>Download reviewed entry</a></div><p class="task-hint specialist-note"></p></header><article class="skill-document" aria-label="Reviewed specialist instructions"></article>'
  detail.querySelector('h1').textContent=item.name
  detail.querySelector('.specialist-type').textContent=item.category+' · '+(reviewed?'Reviewed specialist':'Source only')+(item.version?' · v'+item.version:'')
  detail.querySelector('.specialist-description').textContent=summaries[item.slug] || item.description
  detail.querySelector('.specialist-check').textContent='Verification: '+item.check
  detail.querySelector('.specialist-source').href=item.source
  detail.querySelector('.specialist-note').textContent=reviewed?'Reviewed professional entry. Full references, scripts, assets and their licences are available in the professional installation or source repository.':'Direct invocation / source only. The public catalogue does not copy owner-specific examples, restricted assets or operational instructions.'
  if(reviewed){
    const a=detail.querySelector('.specialist-download')
    a.href=isProductDesign(slug)?'/bundles/product-design-os-full.md':'/specialists/'+encodeURIComponent(slug)+'.md';a.download=isProductDesign(slug)?'product-design-os-full.md':slug+'.md';a.hidden=false
    if(isProductDesign(slug)) { a.textContent='Download complete skill'; detail.querySelector('.specialist-note').textContent='Copy the instructions and review below, or download all supporting references.'; }
    try{
      const readingUrl=isProductDesign(slug)?'/bundles/product-design-os-review.md':a.href;
      const r=await fetch(readingUrl);if(!r.ok)throw Error('Unavailable')
      const md=await r.text();if(view!==currentView)return
      const body=md.replace(/\n<!--[\s\S]*?-->\s*$/,'')
      detail.querySelector('.skill-document').innerHTML=renderMarkdown(body,slug)
      addContents();
      addSpecialistPrompt(item,body,view);
    }catch{if(view===currentView){if(preserveStaticError(specialistPath(slug),()=>openSpecialist(slug)))return;const doc=detail.querySelector(".skill-document");doc.innerHTML='<p role="alert">The skill could not load. Use the source link or retry.</p><button type="button" class="button secondary" data-retry-specialist>Try again</button>';doc.querySelector("[data-retry-specialist]").addEventListener("click",()=>openSpecialist(slug));}}
  }
  if(view===currentView)focusDetailHeading();
}

// The path is the public URL. Old hash bookmarks remain supported.
function resolveRoute(url) {
  const legacy = url.hash.startsWith("#/");
  const missing = {kind:"missing",path:url.pathname+url.hash};
  const raw = legacy ? url.hash.slice(1) : url.pathname.replace(/\/$/,"") || "/";
  if (raw === "/") return {kind:"directory",path:"/"};
  const match = raw.match(legacy ? /^\/skill\/([^/?#]+)/ : /^\/skill\/([^/]+)$/);
  if (match) {
    let slug;
    try { slug=decodeURIComponent(match[1]); } catch { return missing; }
    const item=skills.find(s=>s.slug===slug || (legacy && s.aliases?.includes(slug)));
    if (!item) return missing;
    return {kind:"skill",slug:item.slug,path:skillPath(item.slug)};
  }
  const specialist=raw.match(/^\/specialist\/([a-z0-9-]+)$/);
  if (specialist) {
    const item=specialists.find(s=>s.slug===specialist[1]);
    if (!item) return missing;
    return {kind:item.slug==="master-craft"?"skill":"specialist",slug:item.slug,path:specialistPath(item.slug)};
  }
  return missing;
}
function route() {
  if (!libraryReady) return;
  const target=resolveRoute(new URL(location.href));
  // Ordinary in-page anchors (including the Skip link) do not reset the reader.
  if (target.kind!=="missing" && (location.pathname!==target.path || location.hash.startsWith("#/"))) {
    const anchor=location.hash.startsWith("#/")?"":location.hash;
    history.replaceState(history.state,"",target.path+location.search+anchor);
  }
  const key=target.kind==="missing"?"missing:"+target.path:target.path;
  if (activeRoute===key) return;
  activeRoute=key;
  syncRouteMeta(target);
  stopReading();
  if(target.kind==="skill")return openSkill(target.slug);
  if(target.kind==="specialist")return openSpecialist(target.slug);
  if(target.kind==="directory")return showDirectory();
  showNotFound();
}

async function init() {
  if(loadingLibrary)return;
  loadingLibrary=true;
  document.querySelector("#load-error").hidden=true;
  emptyState.hidden=true;
  resultsCount.textContent="Loading skills…";
  const hasStaticCards = !!grid.querySelector("a.skill-card[href]");
  grid.hidden=false;grid.setAttribute("aria-busy",String(!hasStaticCards));
  if(!grid.children.length)for(let i=0;i<4;i++){const el=document.createElement("div");el.className="catalog-placeholder";el.setAttribute("aria-hidden","true");grid.append(el)}
  try {
    const [response,fullResponse] = await Promise.all([fetch("/skill-index.json"),fetch("/specialist-index.json")]);
    if(!fullResponse.ok)throw Error("Specialist catalogue unavailable");
    specialists=await fullResponse.json();if(!Array.isArray(specialists)||!specialists.length)throw Error("Invalid specialist catalogue");
    if(!response.ok)throw Error("Library unavailable");
    const data=await response.json();if(!Array.isArray(data)||!data.length)throw Error("Invalid library");
    skills=data;libraryReady=true;
    try {
      const state=JSON.parse(sessionStorage.getItem("hayalows.library"));
      if(state && !directoryStateTouched && !query && !searchInput.value) {
        libraryMode=state.libraryMode==="guides"?"guides":"specialists";
        document.querySelectorAll("[name=library-view]").forEach(i=>i.checked=i.value===libraryMode);
        if(allItems().some(s=>s.category===state.activeCategory))activeCategory=state.activeCategory;
        if(typeof state.query==="string")query=searchInput.value=state.query;
      }
    } catch {}
    query=searchInput.value;
    document.querySelector("#full-count").textContent = specialists.length;
    document.querySelector("#guide-count").innerHTML = `Guides <b>${skills.length}</b>`;
    renderFilters();
    renderCards();
    route();
  } catch {
    resultsCount.textContent = hasStaticCards ? "Interactive search is unavailable." : "The library could not be loaded.";
    if(!hasStaticCards) {grid.replaceChildren();grid.hidden=true;}
    grid.setAttribute("aria-busy","false");
    document.querySelector("#load-error").hidden=false;
  } finally {loadingLibrary=false;}
}

function updateSearch(event) {
  directoryStateTouched=true;
  if(event.isComposing)return;
  query=searchInput.value;
  renderCards();
}
searchInput.addEventListener("input", updateSearch);
searchInput.addEventListener("compositionend", updateSearch);
searchInput.addEventListener("keydown", event=>{
  if(event.key==="Escape"&&!event.isComposing&&searchInput.value) {
    event.preventDefault();
    searchInput.value="";
    updateSearch(event);
  }
});
clearCategory.addEventListener("click",()=>{
  directoryStateTouched=true;
  activeCategory="All";
  updateFilterStates();
  renderCards();
  focusSearch();
});
clearFilters.addEventListener("click", clearAll);
document.querySelectorAll("[data-clear]").forEach((button) => button.addEventListener("click", clearAll));
history.scrollRestoration = "manual";
window.addEventListener("hashchange", route);
window.addEventListener("popstate", route);


document.querySelectorAll("[name=library-view]").forEach(input=>input.addEventListener("change",()=>setMode(input.value)));
document.querySelector("#retry-library").addEventListener("click",init);
document.addEventListener("keydown",event=>{
  if(event.key==="/"&&!directoryView.hidden&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&!event.target.matches("input,textarea,[contenteditable]")){
    event.preventDefault();focusSearch();
  }
});
init();

// Replay the page turn only when the illustration comes back into view.
const footerBook = document.querySelector('.open-book');
if (footerBook && 'IntersectionObserver' in window) {
  const observer = new IntersectionObserver(([entry]) => {
    footerBook.classList.toggle('reading', entry.intersectionRatio >= 0.5);
  }, {threshold: 0.5});
  observer.observe(footerBook);
}
