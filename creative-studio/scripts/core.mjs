import {productionPlan} from "./production-plan.mjs";
function planRequestBase(q){
 const modes=["naming","strategy","full-brand","refresh","graphic","campaign","illustration","mascot","packaging","motion","audit","product-ui","logo","logo-refine","logo-audit"];
 if(!q||!modes.includes(q.mode))throw Error("Unknown creative mode");
 if(q.mode==="product-ui")return {owner:"product-design-os",stages:[],modules:[],status:"routed-out"};
 const stageDefs={intake:["creative-director",[]],research:["research-strategy",["visual-intelligence"]],strategy:["research-strategy",["lunour-brand-strategy"]],name:["research-strategy",["lunour-naming"]],concepts:["concept-design",["logo-design-intelligence","identity-studio","graphic-design-taste"]],identity:["production",["logo-design-intelligence","identity-studio","goldweight"]],logoAudit:["checker",["logo-design-intelligence","goldweight","proof-studio"]],art:["concept-design",["graphic-design-taste"]],copy:["research-strategy",["human-copywriting"]],production:["production",["proof-studio"]],assurance:["checker",["goldweight","proof-studio"]],handoff:["creative-director",[]]};
 const mode=q.mode, production=productionPlan(q);
 const logoMode=["logo","logo-refine","logo-audit"].includes(mode);
 const logoReadOnly=mode==="logo-audit"||(logoMode&&production?.identityPolicy==="preserve-exact");
 const seq=logoReadOnly?["intake","assets","logoAudit","handoff"]:mode==="logo"?["intake","research","strategy",...(q.existingBrand===true?["assets"]:[]),"concepts","identity","assurance","handoff"]:mode==="logo-refine"?["intake","assets","logoAudit","research","concepts","identity","assurance","handoff"]:mode==="naming"?["intake","research","name","handoff"]:mode==="strategy"?["intake","research","strategy","handoff"]:mode==="full-brand"||mode==="refresh"?["intake","research","strategy",...(q.needsName===true?["name"]:[]),"concepts","identity","art","copy","production","assurance","handoff"]:mode==="audit"?["intake","research","assurance","handoff"]:["intake",...(q.research===true?["research"]:[]),"art","copy","production","assurance","handoff"];
 const effective=!logoReadOnly&&production?.identityPolicy==="preserve-exact"?seq.filter(id=>id!=="name"&&id!=="identity"&&id!=="concepts").flatMap(id=>id==="intake"?["intake","assets"]:id==="art"?["visual-concepts","art"]: [id]):seq;
 stageDefs.assets=["research-strategy",["visual-intelligence"]];stageDefs["visual-concepts"]=["concept-design",["graphic-design-taste"]];
 const stages=effective.map((id,i)=>({id,role:stageDefs[id][0],skills:stageDefs[id][1],needs:i?[effective[i-1]]:[]}));
 if(q.church===true)stages[0].skills=["church-visual-identity"];
 const assurance=stages.find(s=>s.id==="assurance");
 if(assurance&&(stages.some(s=>s.id==="identity")||(mode==="audit"&&q.logoScope===true)))assurance.skills=["logo-design-intelligence",...assurance.skills];
 return {owner:"creative-studio",mode,stages,modules:[...new Set(stages.flatMap(s=>s.skills))],specialty:["illustration","mascot","packaging","motion","campaign"].includes(mode)?mode:null,readOnly:mode==="audit"||logoReadOnly,delegation:q.delegationAuthorized===true&&q.independentAgentsAvailable===true?"authorized-host":"sequential",researchProvider:q.secondaryFirecrawlRequested===true&&q.secondaryFirecrawlAvailable===true?"firecrawl-secondary":"permitted-fallback",status:"planned",production,...(logoMode?{logoMethod:{skill:"logo-design-intelligence",mode:logoReadOnly?"audit":mode==="logo-refine"?"refine":"create",assetPolicy:logoReadOnly?"preserve-exact":"new-or-authorized-redesign",status:"suggested-not-executed"}}:{}),creativeMethod:["full-brand","refresh","campaign","graphic","illustration","mascot","packaging","motion"].includes(mode)?{references:"creative-studio/references/principal-art-direction.md",dna:["full-brand","refresh"].includes(mode)?"full":"compact",productionTools:["scene.mjs","render_audit.py",...(mode==="motion"||mode==="full-brand"?["motion_lab.py"]:[]),...(mode==="full-brand"||mode==="refresh"?["type_lab.py","pdf_proof.py"]:[])],status:"suggested-not-executed"}:null};
}

function rgb(hex){if(typeof hex!=="string"||!/^#[a-f0-9]{6}$/i.test(hex))throw Error("Invalid sRGB hex");return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)}

function luminance(hex){return rgb(hex).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0)}

function contrast(a,b){let x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}

function validId(id){return typeof id==="string"&&/^[a-z][a-z0-9-]{0,63}$/.test(id)&&!["constructor","prototype"].includes(id)}

function validateBrand(b){
 if(!b||b.schemaVersion!==1||typeof b.name!=="string"||!b.name.trim()||typeof b.idea!=="string"||!b.idea.trim())throw Error("Invalid canonical brand header");
 if(!["fictional","proposal","approved"].includes(b.status))throw Error("Invalid brand status");
 if(!b.palette||!Object.keys(b.palette).length||!b.roles)throw Error("Missing palette or roles");
 for(const [k,v] of Object.entries(b.palette)){if(!validId(k))throw Error("Invalid colour ID");rgb(v)}
 for(const k of ["paper","ink","accent","onAccent"]){if(!Object.hasOwn(b.palette,b.roles[k]))throw Error("Missing semantic role: "+k)}
 if(!Array.isArray(b.pairings)||!b.pairings.length)throw Error("Declare actual text pairs");
 for(const p of b.pairings){if(!Object.hasOwn(b.palette,p.fg)||!Object.hasOwn(b.palette,p.bg)||!["normal","large"].includes(p.kind))throw Error("Invalid pairing")}
 if(!Array.isArray(b.facts)||b.facts.some(f=>!f.id||!f.fact||!f.source||!["observed","supplied","assumption"].includes(f.status)))throw Error("Invalid facts");
 if(!Array.isArray(b.concepts)||!b.concepts.length||!b.concepts.some(c=>c.id===b.selected))throw Error("Missing selected concept");
 if(!Array.isArray(b.competitors)||b.competitors.some(c=>!c.source||!c.role||!c.date||!["observed","published","synthetic"].includes(c.status)))throw Error("Missing colour provenance");
 b.competitors.forEach(c=>rgb(c.hex));
 if(new Set(b.facts.map(f=>f.id)).size!==b.facts.length)throw Error("Duplicate fact ID");
 if(new Set(b.concepts.map(c=>c.id)).size!==b.concepts.length||b.concepts.some(c=>!validId(c.id)))throw Error("Duplicate or invalid concept ID");
 if(!b.pairings.some(p=>p.fg===b.roles.onAccent&&p.bg===b.roles.accent&&p.kind==="normal"))throw Error("Declare normal text on accent role");
 if(b.status==="approved"||(b.protectedAssets||[]).length)throw Error("Approved or protected asset build requires verified baseline adapter; use audit or a new proposal instead");
 if(b.craft){if(!Array.isArray(b.craft.wordmark?.glyphs)||!b.craft.wordmark.glyphs.length||b.craft.wordmark.glyphs.some(g=>!Number.isFinite(g.advance)||g.advance<=0||g.advance>150||typeof g.d!=="string"||g.d.length>4000||!/^M[0-9eE+.,\sMLHVCSQTAZmlhvcsqtaz-]+$/.test(g.d)))throw Error("Invalid authored glyph geometry");if(b.craft.carton&&["width","height","depth","glue","bleed"].some(k=>!Number.isFinite(b.craft.carton[k])||b.craft.carton[k]<=0||b.craft.carton[k]>1000))throw Error("Invalid conceptual carton dimensions");}
 if((b.applications||[]).some(a=>a.proofAccentRole!==undefined&&!Object.hasOwn(b.palette,a.proofAccentRole)))throw Error("Invalid application accent role");
 if(b.craft){
 const glyphs=b.craft.wordmark.glyphs;
 if(glyphs.map(g=>g.letter).join("").toUpperCase()!==b.name.replace(/\s+/g,"").toUpperCase())throw Error("Wordmark spelling must match name");
 const layers=b.craft.illustration?.layers;
 if(!Array.isArray(layers)||!layers.length||layers.some(l=>!validId(l.id)||!["ground","ink","accent"].includes(l.role)||!Array.isArray(l.shapes))||new Set(layers.map(l=>l.id)).size!==layers.length)throw Error("Invalid or duplicate illustration layer");
 const a=b.craft.artDirection;
 if(!a||!Array.isArray(a.headlineLines)||a.headlineLines.length<1||a.headlineLines.length>3||a.headlineLines.some(x=>typeof x!=="string"||!x.trim()||x.length>22)||["descriptor","symbolTitle","worldHeadline","signature","action"].some(k=>typeof a[k]!=="string"||!a[k].trim()||a[k].length>110))throw Error("Invalid authored art direction or headline lines");
 }
 return b;
}

function auditBrand(b){validateBrand(b);const pairings=b.pairings.map(p=>{const ratio=contrast(b.palette[p.fg],b.palette[p.bg]),threshold=p.kind==="large"?3:4.5;return {...p,ratio:+ratio.toFixed(4),pass:ratio>=threshold}});return {pairings,pass:pairings.every(p=>p.pass),status:"technical only",pending:["visual inspection","independent review","rights and physical proof if applicable"]}}

function adapters(b){validateBrand(b);const p=b.palette,r=b.roles,verified=b.competitors.filter(c=>c.status!=="synthetic");
 const identity={name:b.name,idea:b.idea,palette:p,pairings:b.pairings,competitors:b.competitors.map(({source,role,hex,status})=>({source,role,hex,status})),concepts:b.concepts};
 const goldweight={name:b.name,status:b.status,date:b.date||"not recorded",markets:b.markets||[],sentence:b.idea,facts:b.facts.map(f=>({fact:f.fact,source:f.source})),directions:b.directions||[],direction_reason:b.directionReason||"",symbol:b.symbol||{},logos:b.logos||{},ink:p[r.ink],paper:p[r.paper],accent:p[r.accent],colours:b.colours||[],colour_reason:b.colourReason||"",type:b.type||{},type_reason:b.typeReason||"",voice:b.voice||{},world:b.world||{},applications:b.goldweightApplications||[],cultural:b.cultural||{motifs_used:[]},market:{competitors:verified.map(c=>({name:c.source,hex:[c.hex]}))},tests:{blind:{status:"not-run"},...(b.goldweightTests||{})}};
 const proof=(b.applications||[]).filter(a=>a.layout&&a.format&&a.content).map(a=>({layout:a.layout,format:a.format,palette:{ground:p[r.paper],ink:p[r.ink],accent:p[a.proofAccentRole]||p[r.accent],muted:p[r.ink]},type:a.proofType||"editorial",content:a.content,goal:a.goal||"inform"}));
 const tokens=Object.fromEntries(Object.entries(p).map(([k,v])=>[k,{$type:"color",$value:{colorSpace:"srgb",components:rgb(v),alpha:1,hex:v}}]));
 return {identity,goldweight,proof,tokens:{color:tokens,semantic:Object.fromEntries(Object.entries(r).map(([k,v])=>[k,{$type:"color",$value:"{color."+v+"}"}]))},compatibility:{goldweightAccent:r.onAccent===r.ink&&contrast(p[r.ink],p[r.accent])>=4.5,proofFontPresetNeedsInspection:true}};
}

async function runStages(request,handlers,verify){
 const plan=planRequest(request),results=[];if(plan.status==="routed-out")return {plan,results,status:"routed-out"};
 for(const stage of plan.stages){
  const h=handlers[stage.id];if(typeof h!=="function")return {plan,results,status:"blocked",blocker:"missing handler: "+stage.id};
  try{const result=await h({stage,request:JSON.parse(JSON.stringify(request)),previous:JSON.parse(JSON.stringify(results))});
   if(!result||result.status!=="done"||!Array.isArray(result.evidence)||!result.evidence.length)return {plan,results,status:"blocked",blocker:"missing stage evidence: "+stage.id};
   if(typeof verify!=="function"||!(await verify({stage,result,request})))return {plan,results,status:"blocked",blocker:"unverified stage receipt: "+stage.id};
   results.push({...result,stage:stage.id});
  }catch(e){return {plan,results,status:"blocked",blocker:stage.id+": "+e.message}}
 }
 return {plan,results,status:"stages-complete-review-required"};
}
// Kiln (v4): every route that explores concepts starts from seeded, cliché-aware genomes.
function planRequest(q){
 const plan=planRequestBase(q);
 if(plan.owner==="creative-studio"&&!plan.readOnly&&plan.production&&["full-brand","refresh","graphic","campaign","packaging","motion","logo","logo-refine"].includes(plan.mode)){
  plan.pngFirst={status:"planned-not-executed",reference:"creative-studio/references/png-first-production.md",freeze:"python creative-studio/scripts/png_pipeline.py freeze MASTER.svg VAULT",proof:"inspect transparent PNG on light and dark surfaces",referenceAttachment:"host capability required; never assumed",imageHandoff:"creative-studio/scripts/image-handoff.mjs",placement:"verified PNG planar bridge or existing surface-aware mockup preflight",finish:"python creative-studio/scripts/png_finish.py ROOT PLAN.json",handoff:"PNG first; keep SVG source optional for user; complete requested publication after visual inspection",motion:"deterministic overlay or tracked composite; generated video is not exact by default"};
 }
 if(plan.owner!=="creative-studio")return plan;
 const staticApplication=["full-brand","refresh","graphic","campaign","packaging"].includes(plan.mode);
 const posterAudit=plan.mode==="audit"&&q.posterScope===true;
 const add=(id,...skills)=>{const stage=plan.stages.find(s=>s.id===id);if(stage)stage.skills=[...new Set([...stage.skills,...skills])];};
 if(staticApplication){add("intake","human-poster-craft");add("art","form-and-signal");add("visual-concepts","form-and-signal");add("assurance","human-poster-craft");}
 if(posterAudit)add("assurance","form-and-signal","human-poster-craft");
 plan.modules=[...new Set(plan.stages.flatMap(s=>s.skills))];
 plan.supportingSkills=(["full-brand","refresh","campaign"].includes(plan.mode)||q.substantial===true)?["personal-craft","agent-team-architect"]:[];
 if(staticApplication||posterAudit)plan.compositionMethod={status:"planned-not-executed",mode:posterAudit?"audit":"create",atlas:"form-and-signal/assets/layout-atlas.tsv",mechanisms:"form-and-signal/references/workflow.md",critique:"human-poster-craft/references/critique.md",svgCheck:"python3 human-poster-craft/scripts/check_svg.py",rules:posterAudit?["read-only findings","no replacement artwork"]:["freeze message, evidence and action before art","compare three reading paths for substantial briefs","render at actual size and 270px feed width when relevant","recompose failed crops","preserve exact approved assets","block release if required facts or action are missing"],independence:plan.delegation==="authorized-host"?"host-delegation-required":"sequential-self-review"};
 if(plan.stages&&plan.stages.some(s=>s.id==="concepts"||s.id==="visual-concepts"||(["graphic","campaign"].includes(plan.mode)&&s.id==="art"))){
  plan.divergence={required:true,command:"node creative-studio/scripts/diverge.mjs deal brief.json --md genomes.md --out genomes.json --ledger <workspace>/genome-ledger.jsonl",rule:"Tie every genome axis to a brief fact or reroll it; record the seed.",reference:"creative-studio/references/divergence-engine.md"};
 }
 if(plan.owner==="creative-studio"&&plan.production&&plan.production.mode!=="precision"){
  plan.mockupPreflight={requiredForPhotographicBrandApplications:true,masterBeforeApplications:true,reference:"creative-studio/references/application-mockup-preflight.md",tool:"python creative-studio/scripts/surface_mockup.py",status:"planned-not-executed"};
 }
 if(plan.owner==="creative-studio"&&["full-brand","refresh"].includes(plan.mode)){
  plan.book={builder:"python creative-studio/scripts/book.py build book.html out/",lint:"node creative-studio/scripts/taste-lint.mjs book.html",glyphs:"python creative-studio/scripts/fonts.py check fonts/ --need <languages>,<currency>",reference:"creative-studio/references/editorial-brand-book.md"};
 }
 return plan;
}

export {planRequest,contrast,validateBrand,auditBrand,adapters,runStages};
