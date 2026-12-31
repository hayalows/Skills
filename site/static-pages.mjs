// Build readable canonical pages from the exact same approved catalogue and
// neutralised source bytes as the interactive site; never read raw unreviewed
// skill bodies here.
import fs from 'node:fs';
import {posix} from 'node:path';

const origin='https://skills.hayalows.com';
const repository='https://github.com/hayalows/Skills';
const html=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url=(kind,slug)=>{
  if(!/^[a-z0-9-]+$/.test(slug))throw Error('Invalid public slug: '+slug);
  return '/'+kind+'/'+slug;
};
const specialistUrl=slug=>url(slug==='master-craft'?'skill':'specialist',slug);
const guideUrl=slug=>url('skill',slug);
const schema=value=>JSON.stringify(value).replace(/</g,'\\u003c');

function once(text,before,after){
  if(typeof before==='string'&&text.split(before).length!==2)throw Error('Static template marker missing or duplicated: '+before.slice(0,100));
  if(before instanceof RegExp&&!before.test(text))throw Error('Static template pattern missing: '+before);
  return text.replace(before,()=>after);
}
function publicPage(template,metadata,kind){
  const canonical=origin+metadata.path;
  const title=metadata.title;
  const description=metadata.description;
  const head=[
    '<meta name="robots" content="'+(metadata.noindex?'noindex, follow':'index, follow')+'">',
    '<link rel="canonical" href="'+html(canonical)+'">',
    '<meta property="og:type" content="'+(kind==='home'?'website':'article')+'">',
    '<meta property="og:title" content="'+html(title)+'">',
    '<meta property="og:description" content="'+html(description)+'">',
    '<meta property="og:url" content="'+html(canonical)+'">',
    '<meta name="twitter:card" content="summary">',
    '<meta name="twitter:title" content="'+html(title)+'">',
    '<meta name="twitter:description" content="'+html(description)+'">',
    '<script type="application/ld+json">'+schema(metadata.structured)+'</script>'
  ].join('\n  ');
  let page=once(template,/<title>[^<]*<\/title>/,'<title>'+html(title)+'</title>');
  page=once(page,/<meta name="description" content="[^"]*">/,'<meta name="description" content="'+html(description)+'">\n  '+head);
  return page;
}

// Deliberately render plain text rather than trusting raw HTML from Markdown.
// Only checked HTTP(S), local bundle resources and bounded repo-relative
// references become links; unsupported Markdown remains readable text.
function markdownBody(source,{path,knownSpecialists,dist}){
  const body=source.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/,'').replace(/\n<!--[\s\S]*?-->\s*$/,'').trim();
  function link(target){
    if(/^https?:\/\//i.test(target)){
      try{const u=new URL(target);if(u.username||u.password)return null;return u.href;}catch{return null;}
    }
    if(!/^(?:\.\.?\/)*[\w.-]+(?:\/[\w.-]+)*(?:#[\w.-]+)?$/.test(target))return null;
    const [base,anchor]=target.split('#');
    const rel=posix.normalize(posix.join(posix.dirname(path),base));
    if(rel.startsWith('../')||rel==='..'||rel.startsWith('/'))return null;
    if(path==='master-craft/SKILL.md'&&rel.startsWith('master-craft/')){
      const bundled=rel.slice('master-craft/'.length);
      if(fs.existsSync(dist+'/bundles/'+bundled)&&fs.statSync(dist+'/bundles/'+bundled).isFile())return '/bundles/'+bundled+(anchor?'#'+anchor:'');
    }
    const sibling=rel.match(/^([a-z0-9-]+)\/SKILL\.md$/);
    if(sibling&&knownSpecialists.has(sibling[1]))return specialistUrl(sibling[1]);
    return repository+'/blob/main/'+rel.split('/').map(encodeURIComponent).join('/')+(anchor?'#'+encodeURIComponent(anchor):'');
  }
  function inline(text){
    const tokens=/`([^`]+)`|\[([^\]\n]+)\]\(([^\s)]+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*/g;
    let value='',prev=0;
    for(const m of String(text).matchAll(tokens)){
      value+=html(text.slice(prev,m.index));
      if(m[1]!==undefined)value+='<code>'+html(m[1])+'</code>';
      else if(m[2]!==undefined){const to=link(m[3]);value+=to?'<a href="'+html(to)+'">'+html(m[2])+'</a>':html(m[0]);}
      else if(m[4]!==undefined)value+='<strong>'+html(m[4])+'</strong>';
      else value+='<em>'+html(m[5])+'</em>';
      prev=m.index+m[0].length;
    }
    return value+html(text.slice(prev));
  }
  const chunks=[];
  let paragraph=[],list=null,table=[],code=null,headingCount=0;
  function flush(){
    if(paragraph.length){chunks.push('<p>'+inline(paragraph.join(' '))+'</p>');paragraph=[];}
    if(list){chunks.push('</'+list+'>');list=null;}
    if(table.length){
      const cells=row=>row.trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim());
      if(table.length>1&&/^\s*\|?[\s:|-]+\|?\s*$/.test(table[1])&&table[1].includes('-')){
        const head=cells(table[0]).map(c=>'<th scope="col">'+inline(c)+'</th>').join('');
        const rows=table.slice(2).map(r=>'<tr>'+cells(r).map(c=>'<td>'+inline(c)+'</td>').join('')+'</tr>').join('');
        chunks.push('<div class="table-scroll" role="region" aria-label="Table" tabindex="0"><table><thead><tr>'+head+'</tr></thead><tbody>'+rows+'</tbody></table></div>');
      }else chunks.push('<p>'+inline(table.join(' '))+'</p>');
      table=[];
    }
  }
  for(const line of body.split(/\r?\n/)){
    if(/^\s*```/.test(line)){
      flush();
      if(code===null)code=[];
      else{chunks.push('<pre><code>'+html(code.join('\n'))+'</code></pre>');code=null;}
      continue;
    }
    if(code!==null){code.push(line);continue;}
    if(/^\s*\|/.test(line)){
      if(!table.length)flush();
      table.push(line);continue;
    }
    if(table.length)flush();
    if(!line.trim()){flush();continue;}
    const h=line.match(/^(#{1,6})\s+(.+)$/);
    if(h){
      flush();const n=Math.min(6,Math.max(2,h[1].length)); const id=n===2?' id="section-'+(headingCount++)+'"':'';
      chunks.push('<h'+n+id+'>'+inline(h[2])+'</h'+n+'>');continue;
    }
    if(/^---+$/.test(line.trim())){flush();chunks.push('<hr>');continue;}
    const bullet=line.match(/^\s*(?:([-*])|(\d+[.)]))\s+(.+)$/);
    if(bullet){
      const kind=bullet[1]?'ul':'ol';
      if(list!==kind){flush();chunks.push('<'+kind+'>');list=kind;}
      chunks.push('<li>'+inline(bullet[3])+'</li>');continue;
    }
    if(list)flush();
    if(line.startsWith('> ')){flush();chunks.push('<blockquote>'+inline(line.slice(2))+'</blockquote>');continue;}
    paragraph.push(line.trim());
  }
  flush();
  if(code!==null)chunks.push('<pre><code>'+html(code.join('\n'))+'</code></pre>');
  return chunks.join('\n');
}

const symbols={
  'Product & UX':'M3 4h18v16H3zM3 9h18M9 9v11',
  Engineering:'m8 6-6 6 6 6m8-12 6 6-6 6M14 3l-4 18',
  Writing:'m4 15 12-12 5 5-12 12-6 1zM13 6l5 5',
  Brand:'m12 2 10 10-10 10L2 12zM12 7v10M7 12h10',
  'Reports & Research':'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
  Workflow:'M3 3h7v7H3zM14 14h7v7h-7zM7 10v7h7m0-11h6m-3-3v6',
  master:'m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5'
};
function card(item){
  const featured=item.slug==='master-craft';
  const icon=symbols[featured?'master':item.category];
  if(!icon)throw Error('Unknown icon '+item.category);
  const badge=featured?'Start here':item.status==='source-only'?'Source only':'';
  return '<a class="skill-card'+(featured?' is-featured':'')+'" href="'+specialistUrl(item.slug)+'" aria-label="Open '+html(item.name)+'">'+
    '<div class="card-topline"><span class="symbol" aria-hidden="true"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="'+icon+'"/></svg></span><span class="card-category">'+html(item.category)+'</span><span class="card-status"'+(badge?'':' hidden')+'>'+html(badge)+'</span></div>'+
    '<div><h3 class="card-title">'+html(item.name)+'</h3><p class="card-description">'+html(item.description)+'</p></div>'+
    '<span class="arrow" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 13 13 3M3 3h10v10"/></svg></span></a>';
}

export function writePublicPages({dist='dist',template,index,specialistIndex}){
  const knownSpecialists=new Set(specialistIndex.map(i=>i.slug));
  // Native URLs remain useful without JS. The existing client enhances the
  // same DOM rather than serving a crawler-only document.
  const ordered=[...specialistIndex].sort((a,b)=>(b.slug==='master-craft'?100:b.slug==='product-design-os'?90:0)-(a.slug==='master-craft'?100:a.slug==='product-design-os'?90:0)||a.name.localeCompare(b.name,'en'));
  const staticCards=ordered.map(card).join('\n');
  let shell=template.replaceAll('href="#/"','href="/"').replaceAll('href="#/skill/master-craft"','href="/skill/master-craft"');
  shell=once(shell,'<b id="full-count"></b>','<b id="full-count">'+specialistIndex.length+'</b>');
  shell=once(shell,'<span id="guide-count">Guides</span>','<span id="guide-count">Guides <b>'+index.length+'</b></span>');
  shell=once(shell,'<p id="results-count" aria-live="polite">Loading skills…</p>','<p id="results-count" aria-live="polite">'+specialistIndex.length+' skills</p>');
  shell=once(shell,/<div id="skill-grid" class="skill-grid" aria-busy="true">.*?<\/div><\/div>/s,'<div id="skill-grid" class="skill-grid" aria-busy="false">\n'+staticCards+'\n</div>');
  // The old template has a wrapper around the skeleton. Assert that a
  // replacement never leaves a stray placeholder.
  if(shell.includes('catalog-placeholder'))throw Error('Unexpected catalogue placeholders after static render');
  const fallback='<noscript><p>Search and filtering need JavaScript. You can open every skill directly below.</p><details><summary>Browse '+index.length+' public guides</summary><ul>'+index.map(i=>'<li><a href="'+guideUrl(i.slug)+'">'+html(i.name)+'</a></li>').join('')+'</ul></details></noscript>';
  shell=once(shell,'<div id="search-hint">','<div id="search-hint">'); // detect incompatible template changes
  shell=once(shell,'<div id="skill-grid"','<h2 class="sr-only">Skill catalogue</h2>'+fallback+'\n        <div id="skill-grid"');
  const title='Hayalows Skills';
  const description='A public library of reusable instructions and specialist methods for AI-assisted work across design, engineering, writing, brand, research and workflow.';
  const home={path:'/',title,description,structured:{'@context':'https://schema.org','@type':'CollectionPage',name:title,url:origin+'/',description,mainEntity:{'@type':'ItemList',numberOfItems:ordered.length,itemListElement:ordered.map((item,i)=>({'@type':'ListItem',position:i+1,name:item.name,url:origin+specialistUrl(item.slug)}))}}};
  fs.writeFileSync(dist+'/index.html',publicPage(shell,home,'home'));
  const urls=new Set(['/']),indexable=new Set(['/']);
  if(fs.existsSync(dist+'/version.html')){
    const versionPage=fs.readFileSync(dist+'/version.html','utf8');
    const title='Versions and release information | Hayalows Skills';
    const description='The source revision and skill versions included in this Hayalows Skills build.';
    fs.writeFileSync(dist+'/version.html',publicPage(versionPage,{path:'/version',title,description,structured:{
      '@context':'https://schema.org','@type':'WebPage',name:title,description,url:origin+'/version',inLanguage:'en'
    }},'home'));
    urls.add('/version');indexable.add('/version');
  }
  for(const [kind,items] of [['skill',index],['specialist',specialistIndex.filter(i=>i.slug!=='master-craft')]]){
    fs.mkdirSync(dist+'/'+kind,{recursive:true});
    for(const item of items){
      const path=url(kind,item.slug),title=item.name+' · Hayalows Skills';
      if(urls.has(path))throw Error('Duplicate canonical path '+path);urls.add(path);
      const reviewed=kind==='skill'||item.status==='professional';
      if(reviewed)indexable.add(path);
      const description=item.description;
      const sourcePath=kind==='skill'?(item.slug==='master-craft'?'master-craft/SKILL.md':'master-craft/modules/'+item.slug+'/guide.md'):item.slug+'/SKILL.md';
      const sourceUrl=kind==='skill'?repository+'/blob/main/'+sourcePath:item.source;
      const download=kind==='skill'?'/bundles/'+item.slug+'.md':item.slug==='product-design-os'?'/bundles/product-design-os-full.md':'/specialists/'+item.slug+'.md';
      const reading=kind==='skill'?JSON.parse(fs.readFileSync(dist+'/skills/'+item.slug+'.json','utf8')).markdown:reviewed?fs.readFileSync(dist+(item.slug==='product-design-os'?'/bundles/product-design-os-review.md':download),'utf8'):null;
      const label=kind==='skill'?'Public guide':reviewed?'Reviewed specialist':'Source only';
      const note=reviewed?'Read these published instructions or download the Markdown. The repository contains the full source and licences.':'Source only. This library does not reproduce private examples, restricted assets or operational instructions.';
      const details='<header class="detail-header"><p class="detail-description specialist-type">'+html(item.category)+' · '+label+(item.version?' · v'+html(item.version):'')+'</p>'+
        '<h1 tabindex="-1">'+html(item.name)+'</h1><p class="detail-description">'+html(description)+'</p>'+
        (item.check?'<p class="specialist-check">Verification: '+html(item.check)+'</p>':'')+
        '<div class="detail-actions"><a class="button secondary" href="'+html(sourceUrl)+'">GitHub source</a>'+
        (reviewed?'<a class="button secondary" href="'+download+'" download>Download '+(kind==='skill'?'guide':'reviewed entry')+'</a>':'')+
        '</div><p class="task-hint">'+note+'</p>'+
        (reviewed?'<noscript><p class="task-hint">Copy a task prompt requires JavaScript. The downloadable Markdown can be pasted into your assistant instead.</p></noscript>':'')+'</header>'+
        (reading?'<article class="skill-document" aria-label="'+(kind==='skill'?'Guide instructions':'Reviewed specialist instructions')+'">'+markdownBody(reading,{path:sourcePath,knownSpecialists,dist})+'</article>':'')+
        (kind==='skill'&&item.aliases?.length?'<section class="specialist-panel"><h2>Full specialist methods</h2><ul>'+item.aliases.filter(s=>knownSpecialists.has(s)&&s!==item.slug).map(s=>'<li><a href="'+specialistUrl(s)+'">'+html(s.replaceAll('-',' '))+'</a></li>').join('')+'</ul></section>':'');
      const structured={'@context':'https://schema.org','@type':reviewed?'TechArticle':'WebPage',name:item.name,headline:item.name,description,url:origin+path,isPartOf:{'@type':'WebSite',name:'Hayalows Skills',url:origin+'/'},inLanguage:'en'};
      let page=publicPage(once(shell,staticCards,''),{path,title,description,structured,noindex:!reviewed},reviewed?kind:'home');
      page=once(page,'<section id="directory-view">','<section id="directory-view" hidden>');
      page=once(page,'<section id="detail-view" class="detail-view" hidden aria-live="polite">','<section id="detail-view" class="detail-view" aria-live="polite">');
      page=once(page,'<div id="skill-detail"></div>','<div id="skill-detail">'+details+'</div>');
      fs.writeFileSync(dist+path+'.html',page);
    }
  }
  fs.writeFileSync(dist+'/robots.txt','User-agent: *\nAllow: /\nSitemap: '+origin+'/sitemap.xml\n');
  fs.writeFileSync(dist+'/sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[...indexable].map(p=>'  <url><loc>'+origin+p+'</loc></url>').join('\n')+'\n</urlset>\n');
}
