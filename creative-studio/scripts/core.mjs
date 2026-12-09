function planRequest(q){
 const modes=["naming","strategy","full-brand","refresh","graphic","campaign","illustration","mascot","packaging","motion","audit","product-ui"];
 if(!q||!modes.includes(q.mode))throw Error("Unknown creative mode");
 if(q.mode==="product-ui")return {owner:"product-design-os",stages:[],modules:[],status:"routed-out"};
 const stageDefs={intake:["creative-director",[]],research:["research-strategy",["visual-intelligence"]],strategy:["research-strategy",["lunour-brand-strategy"]],name:["research-strategy",["lunour-naming"]],concepts:["concept-design",["identity-studio","graphic-design-taste"]],identity:["production",["identity-studio","goldweight"]],art:["concept-design",["graphic-design-taste"]],copy:["research-strategy",["human-copywriting"]],production:["production",["proof-studio"]],assurance:["checker",["goldweight","proof-studio"]],handoff:["creative-director",[]]};
 const mode=q.mode;
 const seq=mode==="naming"?["intake","research","name","handoff"]:mode==="strategy"?["intake","research","strategy","handoff"]:mode==="full-brand"||mode==="refresh"?["intake","research","strategy",...(q.needsName===true?["name"]:[]),"concepts","identity","art","copy","production","assurance","handoff"]:mode==="audit"?["intake","research","assurance","handoff"]:["intake",...(q.research===true?["research"]:[]),"art","copy","production","assurance","handoff"];
 const stages=seq.map((id,i)=>({id,role:stageDefs[id][0],skills:stageDefs[id][1],needs:i?[seq[i-1]]:[]}));
 if(q.church===true)stages[0].skills=["church-visual-identity"];
 return {owner:"creative-studio",mode,stages,modules:[...new Set(stages.flatMap(s=>s.skills))],specialty:["illustration","mascot","packaging","motion","campaign"].includes(mode)?mode:null,readOnly:mode==="audit",delegation:q.delegationAuthorized===true&&q.independentAgentsAvailable===true?"authorized-host":"sequential",researchProvider:q.secondaryFirecrawlRequested===true&&q.secondaryFirecrawlAvailable===true?"firecrawl-secondary":"permitted-fallback",status:"planned"};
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
 return b;
}

function auditBrand(b){validateBrand(b);const pairings=b.pairings.map(p=>{const ratio=contrast(b.palette[p.fg],b.palette[p.bg]),threshold=p.kind==="large"?3:4.5;return {...p,ratio:+ratio.toFixed(4),pass:ratio>=threshold}});return {pairings,pass:pairings.every(p=>p.pass),status:"technical only",pending:["visual inspection","independent review","rights and physical proof if applicable"]}}

function adapters(b){validateBrand(b);const p=b.palette,r=b.roles,verified=b.competitors.filter(c=>c.status!=="synthetic");
 const identity={name:b.name,idea:b.idea,palette:p,pairings:b.pairings,competitors:b.competitors.map(({source,role,hex,status})=>({source,role,hex,status})),concepts:b.concepts};
 const goldweight={name:b.name,status:b.status,date:b.date||"not recorded",markets:b.markets||[],sentence:b.idea,facts:b.facts.map(f=>({fact:f.fact,source:f.source})),directions:b.directions||[],direction_reason:b.directionReason||"",symbol:b.symbol||{},logos:b.logos||{},ink:p[r.ink],paper:p[r.paper],accent:p[r.accent],colours:b.colours||[],colour_reason:b.colourReason||"",type:b.type||{},type_reason:b.typeReason||"",voice:b.voice||{},world:b.world||{},applications:b.goldweightApplications||[],cultural:b.cultural||{motifs_used:[]},market:{competitors:verified.map(c=>({name:c.source,hex:[c.hex]}))},tests:{blind:{status:"not-run"},...(b.goldweightTests||{})}};
 const proof=(b.applications||[]).filter(a=>a.layout&&a.format&&a.content).map(a=>({layout:a.layout,format:a.format,palette:{ground:p[r.paper],ink:p[r.ink],accent:p[r.accent],muted:p[r.ink]},type:a.proofType||"editorial",content:a.content,goal:a.goal||"inform"}));
 const tokens=Object.fromEntries(Object.entries(p).map(([k,v])=>[k,{$type:"color",$value:{colorSpace:"srgb",components:rgb(v),alpha:1,hex:v}}]));
 return {identity,goldweight,proof,tokens:{color:tokens},compatibility:{goldweightAccent:contrast(p[r.ink],p[r.accent])>=4.5,proofFontPresetNeedsInspection:true}};
}

async function runStages(request,handlers){
 const plan=planRequest(request),results=[];if(plan.status==="routed-out")return {plan,results,status:"routed-out"};
 for(const stage of plan.stages){
  const h=handlers[stage.id];if(typeof h!=="function")return {plan,results,status:"blocked",blocker:"missing handler: "+stage.id};
  try{const result=await h({stage,request:JSON.parse(JSON.stringify(request)),previous:JSON.parse(JSON.stringify(results))});
   if(!result||result.status!=="done"||!Array.isArray(result.evidence)||!result.evidence.length)return {plan,results,status:"blocked",blocker:"missing stage evidence: "+stage.id};
   results.push({stage:stage.id,...result});
  }catch(e){return {plan,results,status:"blocked",blocker:stage.id+": "+e.message}}
 }
 return {plan,results,status:"stages-complete-review-required"};
}
export {planRequest,contrast,validateBrand,auditBrand,adapters,runStages};
