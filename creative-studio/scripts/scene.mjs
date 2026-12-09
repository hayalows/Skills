import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));
const idOK=s=>typeof s==="string"&&/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(s);
const hex=s=>typeof s==="string"&&/^#[0-9a-f]{6}$/i.test(s);
const range=(n,min,max)=>Number.isFinite(n)&&n>=min&&n<=max;
export function compileScene(s){
 if(s?.schemaVersion!==1||!range(s.width,64,6000)||!range(s.height,64,6000)||!hex(s.background))throw Error("Invalid canvas");
 if(!Array.isArray(s.layers)||!s.layers.length||s.layers.length>1000||!Array.isArray(s.required)||!s.required.length||new Set(s.required).size!==s.required.length)throw Error("Missing authored layers or required IDs");
 if(!s.palette||Object.values(s.palette).some(v=>!hex(v)))throw Error("Invalid semantic palette");
 const ids=new Set();
 const color=c=>{if(c==="none")return c;if(!Object.hasOwn(s.palette,c))throw Error("Unknown colour role: "+c);return s.palette[c]};
 const n=(v)=>{if(!range(v,-12000,12000))throw Error("Invalid coordinate");return v};
 const out=s.layers.map(l=>{
 if(!idOK(l.id)||ids.has(l.id))throw Error("Missing or duplicate layer ID");ids.add(l.id);
 const attr='id="'+l.id+'"';
 if(l.type==="rect"){if(!range(l.w,0.01,12000)||!range(l.h,0.01,12000))throw Error("Invalid rect size");return '<rect '+attr+' x="'+n(l.x)+'" y="'+n(l.y)+'" width="'+l.w+'" height="'+l.h+'" fill="'+color(l.fill)+'"/>'}
 if(l.type==="ellipse"){if(!range(l.rx,.01,12000)||!range(l.ry,.01,12000))throw Error("Invalid ellipse");return '<ellipse '+attr+' cx="'+n(l.cx)+'" cy="'+n(l.cy)+'" rx="'+l.rx+'" ry="'+l.ry+'" fill="'+color(l.fill)+'"/>'}
 if(l.type==="path"){
 if(typeof l.d!=="string"||l.d.length>150000||!/^M[0-9eE+.,\sMLHVCSQTAZmlhvcsqtaz-]+$/.test(l.d))throw Error("Invalid path");
 let stroke="";if(l.stroke){if(!range(l.strokeWidth,.1,400))throw Error("Invalid stroke");stroke=' stroke="'+color(l.stroke)+'" stroke-width="'+l.strokeWidth+'" stroke-linecap="round"'}
 return '<path '+attr+' d="'+l.d+'" fill="'+color(l.fill||"none")+'" fill-rule="evenodd"'+stroke+'/>';
 }
 if(l.type==="text"){
 if(typeof l.text!=="string"||!l.text.trim()||l.text.length>500||!idOK(l.fontRole)||!s.fonts||!Object.hasOwn(s.fonts,l.fontRole)||typeof s.fonts[l.fontRole]!=="string"||!/^[\p{L}\p{N} _.-]{1,100}$/u.test(s.fonts[l.fontRole])||!range(l.size,5,1000)||!range(l.weight??400,100,900))throw Error("Missing explicit type specification");
 return '<text '+attr+' x="'+n(l.x)+'" y="'+n(l.y)+'" font-family="'+esc(s.fonts[l.fontRole])+'" font-size="'+l.size+'" font-weight="'+(l.weight??400)+'" fill="'+color(l.fill)+'">'+esc(l.text)+'</text>';
 }
 throw Error("Unsupported layer type");
 });
 if(s.required.some(k=>!ids.has(k)))throw Error("Missing required layer in source");
 return {svg:'<svg xmlns="http://www.w3.org/2000/svg" width="'+s.width+'" height="'+s.height+'" viewBox="0 0 '+s.width+' '+s.height+'"><rect width="100%" height="100%" fill="'+s.background+'"/>'+out.join("")+'</svg>',required:s.required,review:"actual raster inspection and font proof pending"};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 try{const [input,out]=process.argv.slice(2);if(!input||!out)throw Error("Usage: scene.mjs scene.json new.svg");const r=compileScene(JSON.parse(readFileSync(input,"utf8")));writeFileSync(out,r.svg,{flag:"wx"});console.log(JSON.stringify({required:r.required,review:r.review}));}catch(e){console.error(e.message);process.exitCode=1}
}
