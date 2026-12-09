import {readFileSync} from "node:fs";
const DB=new URL("../references/dna-library.json",import.meta.url);
const stop=new Set(["the","and","for","with","that","from","into","without","using","this","design","brand"]);
const terms=s=>[...new Set(String(s).normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu)||[])].filter(t=>t.length>2&&!stop.has(t));
const str=(x,n=1)=>typeof x==="string"&&x.trim().length>=n;
const uniq=a=>new Set(a).size===a.length;
export function retrieve(query,{region,limit=6}={}){
 if(!str(query,3)||!Number.isInteger(limit)||limit<1||limit>100)throw Error("Bounded nonempty research query required");
 if(region&&!["africa","global"].includes(region))throw Error("Unknown region");
 const q=terms(query);if(!q.length)return [];
 const db=JSON.parse(readFileSync(DB,"utf8")).entries;
 return db.filter(e=>!region||e.region===region).map(e=>{
 const fields=[[e.problem,4],[e.mechanisms.join(" "),3],[e.principle,3],[e.project,1],[e.country,1]];
 const hits=fields.flatMap(([v,w])=>{const t=new Set(terms(v));return q.filter(k=>t.has(k)).map(k=>({term:k,weight:w}))});
 return {...e,relevance:hits.reduce((s,h)=>s+h.weight,0),matched:[...new Set(hits.map(h=>h.term))]};
 }).filter(e=>e.relevance>0).sort((a,b)=>b.relevance-a.relevance||a.id.localeCompare(b.id)).slice(0,limit);
}
export function inspectDNA(d){
 if(!d||d.schemaVersion!==1||!str(d.proposition,12)||!str(d.audience,5)||!str(d.tension,10))throw Error("Missing creative brief");
 if(!Array.isArray(d.invariants)||!d.invariants.length||!d.invariants.every(x=>str(x,5))||!Array.isArray(d.variations)||!d.variations.length||!d.variations.every(x=>str(x,5)))throw Error("Define invariant and flexible behaviour");
 if(!Array.isArray(d.routes)||d.routes.length<3||!uniq(d.routes.map(x=>x.id)))throw Error("Three distinct concept records required");
 const issues=[],families=new Set(),ops=new Set();
 for(const x of d.routes){
 if(!["id","thesis","mechanism","family","tradeoff","why","removeTest"].every(k=>str(x[k],k==="id"?1:5)))throw Error("Incomplete route");
 families.add(x.family.trim().toLowerCase());ops.add(x.mechanism.trim().toLowerCase());
 if(!Array.isArray(x.surfaces)||new Set(x.surfaces.map(s=>s.kind)).size<3)issues.push({route:x.id,code:"surface-coverage",question:"Show three distinct applications before comparing."});
 if(!Array.isArray(x.surfaces)||x.surfaces.some(s=>!str(s.artifact)||!str(s.intent,5)))issues.push({route:x.id,code:"missing-artifact",question:"Attach actual proof and intended behaviour."});
 }
 if(families.size<3||ops.size<3)issues.push({code:"concept-collapse",question:"Invent a genuinely different operation, not a different palette."});
 const selected=d.routes.find(x=>x.id===d.selected);if(!selected)throw Error("Select a route provisionally");
 const reviews=Array.isArray(d.reviews)?d.reviews:[];
 const evidence=reviews.filter(x=>str(x.artifact)&&str(x.observation,12)&&str(x.consequence,10)&&str(x.repair,10)&&["self","independent"].includes(x.kind)&&["anonymous-mark","anonymous-application","brief-aware"].includes(x.phase));
 const missingPhases=["anonymous-mark","anonymous-application","brief-aware"].filter(p=>!evidence.some(x=>x.phase===p&&x.route===d.selected));
 const rejections=d.routes.filter(x=>x.id!==d.selected&&!str(x.rejection,10)).map(x=>x.id);
 return {status:"review-required",structuralIssues:issues,mechanismFamilies:families.size,distinctMechanisms:ops.size,missingPhases,rejectionsWithoutReason:rejections,observations:evidence.length,independence:"not-established-by-metadata",tasteScore:null,note:"Labels and receipts do not establish actual diversity, visual quality or reviewer independence."};
}
