function hexRGB(h){if(typeof h!=="string"||!/^#[0-9a-f]{6}$/i.test(h))throw Error("Expected #RRGGBB");return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255)}

function linear(v){return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4}

function luminance(h){const [r,g,b]=hexRGB(h).map(linear);return .2126*r+.7152*g+.0722*b}

function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}

function oklab(h){const [r,g,b]=hexRGB(h).map(linear);const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b),m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b),s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s]}

function distance(a,b){const x=oklab(a),y=oklab(b);return Math.hypot(...x.map((v,i)=>v-y[i]))}

function escapeXML(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]))}

function safeId(s){if(typeof s!=="string"||!/^[a-z][a-z0-9-]{0,63}$/.test(s))throw Error("Invalid ID");return s}

function number(n,min=0,max=100){if(typeof n!=="number"||!Number.isFinite(n)||n<min||n>max)throw Error("Invalid geometry");return n}

function shapeSVG(s){if(s.type==="rect"){const x=number(s.x),y=number(s.y),w=number(s.w,0.001),h=number(s.h,0.001),rx=number(s.rx??0);if(x+w>100||y+h>100||rx>Math.min(w,h)/2)throw Error("Rectangle outside bounds or radius invalid");return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}"/>`}if(s.type==="circle"){const x=number(s.cx),y=number(s.cy),r=number(s.r,.001);if(x-r<0||y-r<0||x+r>100||y+r>100)throw Error("Circle outside bounds");return `<circle cx="${x}" cy="${y}" r="${r}"/>`}if(s.type==="polygon"){if(!Array.isArray(s.points)||s.points.length<3||s.points.length>100)throw Error("Invalid points");return `<polygon points="${s.points.map(p=>{if(!Array.isArray(p)||p.length!==2)throw Error("Invalid point");return p.map(x=>number(x)).join(",")}).join(" ")}"/>`}if(s.type==="path"){if(typeof s.d!=="string"||s.d.length>4000||!/^M[0-9eE+.,\sMLHVCSQTAZmlhvcsqtaz-]+$/.test(s.d))throw Error("Invalid path syntax");return `<path fill-rule="evenodd" d="${s.d}"/>`}throw Error("Unknown shape")}

function markSVG(c,ink="#000000",ground=null,size=100){hexRGB(ink);if(ground)hexRGB(ground);number(size,1,4096);if(!Array.isArray(c.shapes)||!c.shapes.length||c.shapes.length>100)throw Error("Invalid shapes");return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">${ground?`<rect width="100" height="100" fill="${ground}"/>`:""}<g fill="${ink}">${c.shapes.map(shapeSVG).join("")}</g></svg>`}

function validate(b){if(typeof b.name!=="string"||!b.name.trim()||typeof b.idea!=="string"||!b.idea.trim())throw Error("Name and idea required");if(!b.palette||typeof b.palette!=="object"||!Object.keys(b.palette).length)throw Error("Palette required");for(const [k,v] of Object.entries(b.palette)){safeId(k);hexRGB(v)}if(!Array.isArray(b.concepts)||!b.concepts.length||b.concepts.length>48)throw Error("1–48 concepts required");const ids=new Set;for(const c of b.concepts){safeId(c.id);if(ids.has(c.id))throw Error("Duplicate concept");ids.add(c.id);if(!c.mechanism||!c.rationale)throw Error("Concept reasoning required");markSVG(c)}for(const p of b.pairings||[]){if(!Object.hasOwn(b.palette,p.fg)||!Object.hasOwn(b.palette,p.bg)||!["normal","large"].includes(p.kind))throw Error("Bad text pairing")}for(const c of b.competitors||[]){hexRGB(c.hex);if(!c.source||!c.role||!["observed","published","synthetic"].includes(c.status))throw Error("Competitor sample missing provenance")}return b}

function audit(b){validate(b);const verified=(b.competitors||[]).filter(x=>x.status!=="synthetic");return {status:"technical checks only; no quality or trademark verdict",concepts:b.concepts.length,mechanisms:new Set(b.concepts.map(c=>c.mechanism)).size,pairings:(b.pairings||[]).map(p=>{const ratio=contrast(b.palette[p.fg],b.palette[p.bg]),threshold=p.kind==="large"?3:4.5;return {...p,ratio:Number(ratio.toFixed(4)),threshold,pass:ratio>=threshold}}),competitorSamples:verified.length,syntheticExcluded:(b.competitors||[]).length-verified.length,nearest:Object.entries(b.palette).map(([role,hex])=>{const ranked=verified.map(c=>({source:c.source,role:c.role,hex:c.hex,d:distance(hex,c.hex)})).sort((a,b)=>a.d-b.d);return {role,hex,nearest:ranked[0]||null}}),pending:["visual geometry and wordmark inspection","16/24/32px raster proof","independent reviewer","font and asset rights","trademark clearance","print proof if applicable"]}}

function tokens(b){validate(b);return ":root {\n"+Object.entries(b.palette).map(([k,v])=>`  --brand-${k}: ${v};`).join("\n")+"\n}\n"}

function blindPacket(b,seed=1){validate(b);let n=Number(seed)>>>0;const a=b.concepts.slice();for(let i=a.length-1;i>0;i--){n=(Math.imul(n,1664525)+1013904223)>>>0;const j=n%(i+1);[a[i],a[j]]=[a[j],a[i]]}return a.map((c,i)=>({plate:`plate-${String(i+1).padStart(2,"0")}`,id:c.id,svg:markSVG(c,"#161616","#ffffff",240)}))}

function sheet(b){validate(b);const w=800,cols=4,cell=200,h=Math.ceil(b.concepts.length/cols)*150+70;return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#f4f3ef"/><text x="20" y="32" font-family="sans-serif" font-size="19">${escapeXML(b.name)} / monochrome explorations</text>${b.concepts.map((c,i)=>{const x=i%cols*cell,y=55+Math.floor(i/cols)*150;return `<g transform="translate(${x+50} ${y})" fill="#171717">${c.shapes.map(shapeSVG).join("")}</g><text x="${x+100}" y="${y+119}" text-anchor="middle" font-family="sans-serif" font-size="11">${escapeXML(c.id)}</text>`}).join("")}</svg>`}
export {hexRGB,luminance,contrast,oklab,distance,markSVG,validate,audit,tokens,blindPacket,sheet};
