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
function setQuery(value){query=value;searchInput.value=value;renderCards();}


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

function inlineMarkdown(value) {
  let text = escapeHtml(value);
  text = text.replace(/`([^`]+)`/g, "<code>$1</code>");
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  return text;
}

function renderMarkdown(markdown) {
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

function renderFilters() {
  filtersEl.innerHTML = "";
  const categories = categoryOrder.filter((category) => category === "All" || allItems().some((skill) => skill.category === category));
  for (const category of categories) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "filter";
    button.dataset.category = category;
    button.textContent = `${category} ${category === "All" ? allItems().length : allItems().filter(s=>s.category===category).length}`;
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
  const haystack=normalise([skill.name,skill.description,skill.category,skill.canonicalName,skill.family,skill.slug,...(skill.aliases||[]),taskTerms[skill.slug]||taskTerms[skill.family]||"",isProductDesign(skill.slug)?"AI for UI UX design polish layout shift skeleton keyboard accessibility font loading visual taste state machine performance design system comprehensive review":""].join(" "));
  if(!words.length)return skill.slug==="master-craft"?100:0;
  const name=normalise(skill.name+" "+skill.slug),description=normalise(skill.description||"");
  const terms=haystack.split(" ");
  if(!words.every(word=>terms.some(term=>term===word||(word.length>=4&&term.startsWith(word)))))return -1;
  const phrase=words.join(" ");
  return (name===phrase?200:0)+(name.includes(phrase)?80:0)+words.reduce((n,w)=>n+(name.split(" ").includes(w)?12:description.split(" ").includes(w)?4:1),0);
}

function renderCards() {
  const filtered = allItems().map(skill=>({skill,score:score(skill)})).filter(x=>x.score>=0).sort((a,b)=>b.score-a.score||a.skill.name.localeCompare(b.skill.name)).map(x=>x.skill);
  if(!libraryReady)return;
  grid.replaceChildren();
  grid.setAttribute("aria-busy","false");
  const fragment=document.createDocumentFragment();

  for (const skill of filtered) {
    const card = template.content.firstElementChild.cloneNode(true);
    card.href = libraryMode==='specialists'&&skill.slug!=='master-craft'?`#/specialist/${skill.slug}`:`#/skill/${skill.slug}`;
    if(libraryMode==='specialists')card.querySelector(".card-status").textContent=skill.status==='professional'?'Professional pack':skill.status==='source-only'?'Source only':'Start here';
    if (skill.featured||skill.slug==="master-craft") {card.classList.add("is-featured");card.querySelector(".card-status").textContent="Start here";}
    card.querySelector(".card-category").textContent = skill.category;
    card.querySelector(".card-title").textContent = skill.name;
    card.querySelector(".card-description").textContent = skill.description;
    card.querySelector(".card-action").textContent=libraryMode==="guides"?"Open guide":skill.status==="source-only"?"View source details":"Read skill";
    card.setAttribute("aria-label", `Open ${skill.name}`);
    fragment.appendChild(card);
  }
  grid.appendChild(fragment);

  resultsCount.textContent = `${filtered.length} skill${filtered.length === 1 ? "" : "s"} shown`;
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
            <button class="button" type="button" data-copy-prompt>Copy use prompt</button>
            <button class="button secondary" type="button" data-download>Download Guide</button>
          </div>
          <p class="copy-status" role="status"></p>
          <textarea id="manual-copy" readonly hidden aria-label="Prompt for manual copying"></textarea>
        </div>
        <div class="source-links"><a href="https://github.com/hayalows/Skills/tree/main#start-in-a-minute">Full professional installation ↗</a>${full.slug==="master-craft"?' · <a href="https://github.com/hayalows/Skills/blob/main/master-craft/SKILL.md">Master Craft source ↗</a>':''}</div>
      </header>
      <article class="skill-document" aria-label="Guide instructions">${renderMarkdown(full.markdown)}</article>
      <section class="specialist-panel" aria-labelledby="specialist-title" ${full.aliases?.length?'':'hidden'}>
        <h2 id="specialist-title">Full specialist methods</h2>
        <p>These are the source methods behind this guide. Read or install them for technical depth.</p>
        <ul>${(full.aliases||[]).filter(s=>/^[a-z0-9-]+$/.test(s)).map(s=>'<li><a href="https://github.com/hayalows/Skills/tree/main/'+s+'">'+escapeHtml(s.replaceAll('-',' '))+' ↗</a></li>').join('')}</ul>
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

function addContents(){
  const doc=detail.querySelector('.skill-document'),headings=[...doc.querySelectorAll('h2')];
  if(headings.length<2)return;
  const nav=document.createElement('nav');nav.className='contents';nav.setAttribute('aria-label','On this page');
  const label=document.createElement('h2');label.textContent='On this page';nav.append(label);
  const list=document.createElement('ul');
  headings.forEach((h,i)=>{const li=document.createElement('li'),b=document.createElement('button');
    b.type='button';b.textContent=h.textContent;h.tabIndex=-1;h.id='section-'+i;
    b.addEventListener('click',()=>{h.scrollIntoView({block:'start',behavior:'instant'});h.focus({preventScroll:true})});
    li.append(b);list.append(li)});
  nav.append(list);doc.before(nav);
}
function addSpecialistPrompt(item,body,view){
  const panel=document.createElement('section');panel.className='task-panel';
  panel.innerHTML='<label for="specialist-task">Use this skill for a task</label><textarea id="specialist-task" rows="3" placeholder="Describe the outcome and constraints."></textarea><p class="task-hint">Copy the instructions into your assistant. Your task stays in this browser.</p><button class="button" type="button" data-copy-specialist>Copy task prompt</button><p class="copy-status" role="status"></p><textarea readonly hidden class="specialist-manual" aria-label="Prompt for manual copying"></textarea>';
  detail.querySelector('.detail-header').append(panel);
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
  detail.innerHTML='<header class="detail-header"><p class="detail-description specialist-type"></p><h1 tabindex="-1"></h1><p class="detail-description specialist-description"></p><p class="specialist-check"></p><div class="detail-actions"><a class="button specialist-source">Read full source on GitHub ↗</a><a class="button secondary specialist-download" hidden>Download reviewed entry</a></div><p class="task-hint specialist-note"></p></header><article class="skill-document" aria-label="Reviewed specialist instructions"></article>'
  detail.querySelector('h1').textContent=item.name
  detail.querySelector('.specialist-type').textContent=item.category+' · '+(reviewed?'Reviewed specialist':'Source only')
  detail.querySelector('.specialist-description').textContent=item.description
  detail.querySelector('.specialist-check').textContent='Verification: '+item.check
  detail.querySelector('.specialist-source').href=item.source
  detail.querySelector('.specialist-note').textContent=reviewed?'Reviewed professional entry. Full references, scripts, assets and their licences are available in the professional installation or source repository.':'Direct invocation / source only. The public catalogue does not copy owner-specific examples, restricted assets or operational instructions.'
  if(reviewed){
    const a=detail.querySelector('.specialist-download')
    a.href=isProductDesign(slug)?'/bundles/product-design-os-full.md':'/specialists/'+encodeURIComponent(slug)+'.md';a.download=isProductDesign(slug)?'product-design-os-full.md':slug+'.md';a.hidden=false
    if(isProductDesign(slug)) { a.textContent='Download complete skill'; detail.querySelector('.specialist-note').textContent='Product Design OS 1.1.0 automatically applies all 16 review methods as relevant. Read and copy the core instructions and integrated review below; download the complete Markdown bundle for all supporting references.'; }
    try{
      const readingUrl=isProductDesign(slug)?'/bundles/product-design-os-review.md':a.href;
      const r=await fetch(readingUrl);if(!r.ok)throw Error('Unavailable')
      const md=await r.text();if(view!==currentView)return
      const body=md.replace(/\n<!--[\s\S]*?-->\s*$/,'')
      detail.querySelector('.skill-document').innerHTML=renderMarkdown(body)
      addContents();
      addSpecialistPrompt(item,body,view);
    }catch{if(view===currentView){const doc=detail.querySelector(".skill-document");doc.innerHTML='<p role="alert">The skill could not load. Use the source link or retry.</p><button type="button" class="button secondary" data-retry-specialist>Try again</button>';doc.querySelector("[data-retry-specialist]").addEventListener("click",()=>openSpecialist(slug));}}
  }
  if(view===currentView)detail.querySelector('h1').focus({preventScroll:true})
}

function route() {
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
    document.querySelector("#skill-count").textContent = specialists.length;
    document.querySelector("#full-count").textContent = specialists.length;
    document.querySelector("#guide-count").textContent = `${skills.length} guides`;
    document.querySelector("#category-count").textContent = new Set(skills.map((skill) => skill.category)).size;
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
document.querySelectorAll("[data-search]").forEach(button=>button.addEventListener("click",()=>{activeCategory="All";updateFilterStates();setQuery(button.dataset.search);focusSearch();}));
init();
