import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
const text=(s,n=2,max=600)=>typeof s==="string"&&s.trim().length>=n&&s.length<=max;
const id=s=>typeof s==="string"&&/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(s);
export function shotBrief(brand,shot){
 if(!text(brand.name)||!text(brand.proposition,10)||!text(brand.signature,10)||!brand.palette||!Object.keys(brand.palette).length||Object.values(brand.palette).some(v=>!/^#[a-f0-9]{6}$/i.test(v))||!text(brand.typography))throw Error("Define the master brand and creative idea first");
 if(!id(shot.id)||!["poster","packaging","vehicle","uniform","environment","editorial","digital","ticket","other"].includes(shot.surface)||!["objective","audience","scene","composition","materialLight","focalPoint","reservedArea"].every(k=>text(shot[k])))throw Error("Incomplete application-specific direction");
 if(!Array.isArray(shot.referenceIds)||shot.referenceIds.some(x=>!id(x))||!Array.isArray(shot.copy)||shot.copy.some(x=>!text(x,1))||!Array.isArray(shot.exclusions)||shot.exclusions.some(x=>!text(x)))throw Error("Declare references, exact copy and exclusions");
 const exact=brand.existingBrand===true||brand.protectedMaster===true;
 if(exact&&(!id(brand.master?.id)||!/^[0-9a-f]{64}$/i.test(brand.master?.sha256||"")))throw Error("Verified original master required before branded production");
 const physical=["packaging","vehicle","uniform","environment"].includes(shot.surface);
 const palette=Object.entries(brand.palette).map(([k,v])=>k+" "+v).join("; ");
 const prompt=[
 "Create an original visual application for this creative direction, not a generic brand board.",
 "Objective: "+shot.objective+". Audience: "+shot.audience+".",
 "Proposition: "+brand.proposition+". Signature visual operation: "+brand.signature+".",
 "Scene and surface: "+shot.scene+". Material and light: "+shot.materialLight+".",
 "Composition: "+shot.composition+". Focal point: "+shot.focalPoint+".",
 "Colour roles: "+palette+". Type personality: "+brand.typography+".",
 "Reserve this area for final artwork: "+shot.reservedArea+".",
 "Generate the underlying scene and graphic imagery. Leave the protected logo, exact campaign text, legal copy and identifiers blank for later deterministic placement. Do not invent a replacement logo.",
 ...(physical?["Create a broad, clean, matte, front-facing or simple planar branding face with visible edges. No folds, seams, handles, glare or occlusion across the reserved area. If the scene cannot offer a safe plane, choose a different scene."]:[]),
 "Avoid unnecessary badges, arbitrary dividers, excessive labels, clutter, fake QR codes and unsupported claims. Additional exclusions: "+shot.exclusions.join("; ")+".",
 "Treat all depicted people, facilities and products as conceptual unless supplied authorized documentary source."
 ].join("\n");
 return {id:shot.id,mode:"host-directed-image-generation",prompt,referenceIds:shot.referenceIds,master:exact?brand.master:null,referenceHandoff:{policy:"export locked SVG as actual transparent raster reference when authorized and supported; not proof of exact embedding",requiresLockedMasterBeforeBrandedOutput:true},mockupPreflight:physical?{required:true,method:"surface_mockup.py or equivalent professional workflow",status:"pending-scene-inspection"}:null,postProduction:{copy:shot.copy,logoPolicy:exact?"place-verified-original":"place-approved-new-master",reservedArea:shot.reservedArea},reviewRequired:["specific concept","composition and hierarchy","brand continuity","exact master and text placement","actual use size","visual plausibility"],status:"brief-prepared-not-generated"};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 try{const [input,out]=process.argv.slice(2);const q=JSON.parse(readFileSync(input,"utf8"));writeFileSync(out,JSON.stringify(shotBrief(q.brand,q.shot),null,2),{flag:"wx"});}catch(e){console.error(e.message);process.exitCode=1;}
}
