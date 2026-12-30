const directoryView = document.querySelector("#directory-view");
const detailView = document.querySelector("#detail-view");
const grid = document.querySelector("#skill-grid");
const filtersEl = document.querySelector("#filters");
const searchInput = document.querySelector("#search-input");
const resultsCount = document.querySelector("#results-count");
const emptyState = document.querySelector("#empty-state");
const clearFilters = document.querySelector("#clear-filters");
const detail = document.querySelector("#skill-detail");
const template = document.querySelector("#skill-card-template");

let skills = [];
let specialists = [];
let libraryMode = 'specialists';
const allItems=()=>libraryMode==='specialists'?specialists:skills;
function setMode(mode){libraryMode=mode;document.querySelectorAll('[name=library-view]').forEach(i=>i.checked=i.value===mode);activeCategory='All';renderFilters();renderCards();}
let currentView = 0;
let activeCategory = "All";
let query = "";
let directoryReturn = null;
const isProductDesign = slug => slug === "product-design-os";
let loadingLibrary = false;
let libraryReady = false;
const taskTerms = {
 "master-craft":"combine skills complex interdisciplinary work objective choose methods",
 research:"fact check investigate verify sources model release latest news evidence",
 reasoning:"resume interrupted work continue after crash checkpoint recovery persistent craft decisions compare options",
 engineering:"fix bug debug code slow search engine website performance tests",
 coordination:"delegate agents coordinate team independent reviewers",
 product:"customer needs prioritise features metrics experiments conversion",
 interface:"audit a website redesign mobile app keyboard accessibility user experience ux ui",
 brand:"design a logo brand name positioning visual identity",
 visual:"make a flyer poster carousel campaign graphics",
 writing:"write an email essay letter revise copy personal voice",
 quantitative:"check a forecast calculate break even mathematical model optimise finance",
 assurance:"review security privacy permission risks",
 reports:"make a report presentation powerpoint slides",
 release:"deploy publish verify release rollback",
 outreach:"find opportunities contact prospect cold email"
};
const normalise = (s) => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
const stopWords=new Set(["a","an","the","to","for","and","my","our","how","can","i","of","in"]);
function tokens(value){return normalise(value).split(/\s+/).filter(word=>word&&!stopWords.has(word));}
function updateFilterStates(){filtersEl.querySelectorAll(".filter").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.category===activeCategory)));}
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
          return '<a href="#/specialist/'+sibling[1]+'">'+label+'</a>';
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
    const count = category==="All" ? allItems().length : allItems().filter(s=>s.category===category).length;
    button.innerHTML = icon(category)+'<span>'+escapeHtml(category)+'</span><small>'+count+'</small>';
    button.setAttribute("aria-pressed", String(activeCategory === category));
    button.addEventListener("click", () => {
      activeCategory = category;
      updateFilterStates();
      renderCards();
    });
    filtersEl.appendChild(button);
  }
}

function score(skill) {
  if(activeCategory!=="All"&&skill.category!==activeCategory)return -1;
  const words=tokens(query);
  const topics=isProductDesign(skill.slug)?"redesign app redesign website human interface AI for UI UX design polish layout shift skeleton keyboard accessibility font loading visual taste state machine performance design system comprehensive review":"";
  const haystack=normalise([skill.name,skill.description,summaries[skill.slug],skill.category,skill.canonicalName,skill.family,skill.slug,...(skill.aliases||[]),taskTerms[skill.slug]||taskTerms[skill.family]||"",topics].join(" "));
  if(!words.length)return skill.slug==="master-craft"?100:isProductDesign(skill.slug)?90:0;
  const name=normalise(skill.name+" "+skill.slug),description=normalise(skill.description||"");
  const terms=haystack.split(" ");
  if(!words.every(word=>terms.some(term=>term===word||(word.length>=4&&term.startsWith(word)))))return -1;
  const phrase=words.join(" ");
  return (words.length>1&&normalise(topics).includes(phrase)?8:0)+(name===phrase?200:0)+(name.includes(phrase)?80:0)+words.reduce((n,w)=>n+(name.split(" ").includes(w)?12:description.split(" ").includes(w)?4:1),0);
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
  const filtered = allItems().map(skill=>({skill,score:score(skill)})).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score||a.skill.name.localeCompare(b.skill.name)).map(x=>x.skill);
  if(!libraryReady)return;
  grid.replaceChildren();
  grid.setAttribute("aria-busy","false");
  const fragment=document.createDocumentFragment();

  for (const skill of filtered) {
    const card = template.content.firstElementChild.cloneNode(true);
    card.href = libraryMode==='specialists'&&skill.slug!=='master-craft'?`#/specialist/${skill.slug}`:`#/skill/${skill.slug}`;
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
  grid.hidden = filtered.length === 0;
  clearFilters.hidden = activeCategory === "All" && !query.trim();
}

function clearAll() {
  activeCategory = "All";
  query = "";
  searchInput.value = "";
  updateFilterStates();
  renderCards();
  focusSearch();
}

async function openSkill(slug) {
  const view = ++currentView;
  if(!directoryView.hidden)directoryReturn={scroll:window.scrollY,element:document.activeElement};
  directoryView.hidden = true;
  detailView.hidden = false;
  detail.innerHTML = '<div class="loading-panel" role="status">Loading guide…</div>';
  window.scrollTo(0, 0);

  const skill = skills.find((item) => item.slug === slug || item.aliases?.includes(slug));
  if (!skill) {
    detail.innerHTML = '<div class="loading-panel">This guide is unavailable. Return to the directory to choose a public guide.</div>';
    return;
  }

  if (slug !== skill.slug) {
    slug = skill.slug;
    history.replaceState(null, "", "#/skill/" + encodeURIComponent(slug));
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
        <ul>${(full.aliases||[]).filter(s=>/^[a-z0-9-]+$/.test(s)).map(s=>'<li><a href="https://github.com/hayalows/Skills/tree/main/'+s+'">'+escapeHtml(s.replaceAll('-',' '))+'</a></li>').join('')}</ul>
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
    const heading=detail.querySelector("h1");heading.tabIndex=-1;heading.focus({preventScroll:true});
  } catch {
    if (view !== currentView) return;
    detail.innerHTML = '<div class="loading-panel" role="alert">The guide could not load. <button type="button" class="button secondary" data-retry-guide>Try again</button></div>';
    detail.querySelector("[data-retry-guide]").addEventListener("click",()=>openSkill(slug));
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
document.querySelectorAll('.site-footer a[href="#/"], .brand').forEach(link=>{
  link.addEventListener('click',event=>{
    if (directoryView.hidden || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    backToTop();
  });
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
  currentView++;
  detailView.hidden = true;
  directoryView.hidden = false;
  if(!directoryReturn) window.scrollTo(0,0);
  if(directoryReturn){const {scroll,element}=directoryReturn;directoryReturn=null;window.scrollTo({top:scroll,behavior:"instant"});if(element instanceof HTMLElement&&element.isConnected)element.focus({preventScroll:true});else searchInput.focus({preventScroll:true});}
}

async function openSpecialist(slug){
  const view=++currentView
  if(!directoryView.hidden)directoryReturn={scroll:window.scrollY,element:document.activeElement}
  directoryView.hidden=true;detailView.hidden=false
  detail.innerHTML='<div class="loading-panel" role="status">Loading skill…</div>'
  const item=specialists.find(s=>s.slug===slug)
  if(!item){detail.innerHTML="<h1 tabindex=\"-1\">Skill not found</h1><p>Return to the library to choose an available skill.</p>";detail.querySelector("h1").focus();return}
  if(item.slug==='master-craft'){openSkill(item.slug);return}
  window.scrollTo(0,0)
  const reviewed=item.status==='professional'
  detail.innerHTML='<header class="detail-header"><p class="detail-description specialist-type"></p><h1 tabindex="-1"></h1><p class="detail-description specialist-description"></p><p class="specialist-check"></p><div class="detail-actions"><a class="button secondary specialist-source">GitHub source</a><a class="button secondary specialist-download" hidden>Download reviewed entry</a></div><p class="task-hint specialist-note"></p></header><article class="skill-document" aria-label="Reviewed specialist instructions"></article>'
  detail.querySelector('h1').textContent=item.name
  detail.querySelector('.specialist-type').textContent=item.category+' · '+(reviewed?'Reviewed specialist':'Source only')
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
      const version=body.match(/^Version (\d+\.\d+\.\d+)/m);
      if(isProductDesign(slug)&&version)detail.querySelector('.specialist-type').textContent+=' · v'+version[1];
      detail.querySelector('.skill-document').innerHTML=renderMarkdown(body,slug)
      addContents();
      addSpecialistPrompt(item,body,view);
    }catch{if(view===currentView){const doc=detail.querySelector(".skill-document");doc.innerHTML='<p role="alert">The skill could not load. Use the source link or retry.</p><button type="button" class="button secondary" data-retry-specialist>Try again</button>';doc.querySelector("[data-retry-specialist]").addEventListener("click",()=>openSpecialist(slug));}}
  }
  if(view===currentView)detail.querySelector('h1').focus({preventScroll:true})
}

function route() {
  stopReading();
  if(!libraryReady)return;
  const specialist=location.hash.match(/^#\/specialist\/([a-z0-9-]+)$/);
  if(specialist)return openSpecialist(specialist[1]);
  const match = location.hash.match(/^#\/skill\/([^/?#]+)/);
  if (!match) return showDirectory();
  let slug;
  try { slug = decodeURIComponent(match[1]); }
  catch { return showDirectory(); }
  openSkill(slug);
}

async function init() {
  if(loadingLibrary)return;
  loadingLibrary=true;
  document.querySelector("#load-error").hidden=true;
  resultsCount.textContent="Loading skills…";
  grid.hidden=false;grid.setAttribute("aria-busy","true");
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
      if(state && !query && !searchInput.value) {
        libraryMode=state.libraryMode==="guides"?"guides":"specialists";
        document.querySelectorAll("[name=library-view]").forEach(i=>i.checked=i.value===libraryMode);
        if(allItems().some(s=>s.category===state.activeCategory))activeCategory=state.activeCategory;
        if(typeof state.query==="string")query=searchInput.value=state.query;
      }
    } catch {}
    document.querySelector("#full-count").textContent = specialists.length;
    document.querySelector("#guide-count").innerHTML = `Guides <b>${skills.length}</b>`;
    renderFilters();
    renderCards();
    route();
  } catch {
    resultsCount.textContent = "The library could not be loaded.";
    grid.replaceChildren();grid.setAttribute("aria-busy","false");grid.hidden=true;
    document.querySelector("#load-error").hidden=false;
  } finally {loadingLibrary=false;}
}

searchInput.addEventListener("input", () => {
  query = searchInput.value;
  renderCards();
});
clearFilters.addEventListener("click", clearAll);
document.querySelectorAll("[data-clear]").forEach((button) => button.addEventListener("click", clearAll));
window.addEventListener("hashchange", route);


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
