import {cartonSVG} from "./carton.mjs";
import {markSVG} from "../../identity-studio/scripts/engine.mjs";
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&apos;"}[c]));
const svg=(w,h,body)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+body+'</svg>';
const rect=(x,y,w,h,fill)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'"/>';
const text=(x,y,size,fill,s,weight=400,family="sans-serif")=>'<text x="'+x+'" y="'+y+'" font-family="'+esc(family)+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+fill+'">'+esc(s)+'</text>';
const inner=s=>s.replace(/^<svg[^>]*>/,"").replace(/<\/svg>$/,"");
export function makeCraft(b){
 if(!b.craft)throw Error("Authored craft data required; no automatic creative invention");
 const {wordmark,illustration,carton,motion,artDirection}=b.craft,p=b.palette,r=b.roles,ink=p[r.ink],paper=p[r.paper],accent=p[r.accent],onAccent=p[r.onAccent];
 const chosen=b.concepts.find(c=>c.id===b.selected);
 let x=0;const letters=wordmark.glyphs.map(g=>{const a='<path transform="translate('+x+' 0)" fill-rule="evenodd" d="'+g.d+'"/>';x+=g.advance;return a}).join("");
 const word=(colour)=>'<g fill="'+colour+'">'+letters+'</g>';
 const logo=(colour)=>inner(markSVG(chosen,colour,null,100));
 const mark=(atX,atY,size,colour)=>'<g transform="translate('+atX+' '+atY+') scale('+size/100+')">'+logo(colour)+'</g>';
 const wmark=(atX,atY,width,colour)=>'<g transform="translate('+atX+' '+atY+') scale('+width/x+')">'+word(colour)+'</g>';
 const wordmarkSVG=svg(x,100,'<title>'+esc(b.name)+' custom wordmark</title>'+word(ink));
 const layersFor=(surface)=>illustration.layers.map(l=>{const original=l.role==="ground"?paper:l.role==="accent"?accent:ink;const col=original.toLowerCase()===surface.toLowerCase()?(surface.toLowerCase()===ink.toLowerCase()?paper:ink):original;return '<g id="'+esc(l.id)+'">'+inner(markSVG({shapes:l.shapes},col,null,100))+'</g>'}).join("");
 const layers=layersFor(paper);
 const il=svg(100,100,'<title>Layered illustration</title>'+layers);
 const pattern=(w,h,col)=>'<g fill="'+col+'">'+Array.from({length:Math.ceil(w/120)+2},(_,i)=>'<path d="M'+(i*120-120)+' 0h65l-100 '+h+'h-65Z"/>').join("")+'</g>';
 const titleLines=artDirection.headlineLines;
 const poster=svg(1080,1350,rect(0,0,1080,1350,ink)+rect(0,720,1080,630,accent)+mark(75,64,92,paper)+wmark(186,84,265,paper)+titleLines.map((line,i)=>text(80,280+i*118,Math.min(108,Math.floor(1460/Math.max(10,line.length))),paper,line,800)).join("")+text(85,646,32,paper,artDirection.descriptor)+ '<g transform="translate(535 725) scale(4.8)">'+layersFor(accent)+'</g>'+text(85,1230,33,onAccent,artDirection.action,700)+text(85,1280,22,onAccent,b.status+" / proposal"));
 const board=svg(1600,1100,rect(0,0,1600,1100,paper)+rect(0,0,1600,485,ink)+text(65,65,22,paper,"CREATIVE STUDIO / IDENTITY EXPERIMENT",700)+mark(82,140,180,paper)+wmark(294,154,620,paper)+text(84,410,36,paper,b.tagline||b.idea,600)+rect(1045,55,490,375,accent)+mark(1190,130,200,onAccent)+text(1080,400,20,onAccent,artDirection.symbolTitle,700)+text(65,555,23,ink,"COLOUR SYSTEM",700)+Object.entries(p).map(([k,v],i)=>rect(65+i*175,580,160,105,v)+'<rect x="'+(65+i*175)+'" y="580" width="160" height="105" fill="none" stroke="'+ink+'" stroke-width="1"/>'+text(65+i*175,716,19,ink,k.toUpperCase())+text(65+i*175,744,18,ink,v)).join("")+rect(65,800,1470,238,ink)+text(100,870,24,paper,artDirection.worldHeadline,700)+text(100,920,22,paper,artDirection.signature)+ '<g transform="translate(1040 800) scale(2.25)">'+layersFor(ink)+'</g>'+text(65,1080,17,ink,"Concept prototype / no customer claims / independent review pending"));
 const dieline=carton?cartonSVG({...carton,name:b.name}):"";
 const sections=[["The idea",b.idea],["Name and status",b.name+" / fictional prototype"],["The symbol",chosen.rationale],["Custom lettering","Individually authored outline paths; not an installable font."],["Colour",Object.entries(p).map(([k,v])=>k+" "+v).join(" / ")],["Art direction",artDirection.signature],["Illustration","Independent editable layers."],["Advertising",artDirection.headline+" / "+artDirection.action],["Local use","Proof real WhatsApp, printed signage, language and cedi coverage before release."],["Packaging","Conceptual carton construction only; supplier and regulatory proof required."],["Motion","Storyboard and static fallback only."],["Handover","Independent review, font rights, physical proofs and name clearance pending."]];
 const html='<!doctype html><meta charset="utf-8"><title>'+esc(b.name)+' brand book</title><style>@page{size:A4 landscape;margin:0}body{margin:0;background:'+paper+';color:'+ink+';font-family:Arial,sans-serif}section{box-sizing:border-box;width:297mm;height:210mm;padding:23mm;break-after:page;position:relative}section:last-child{break-after:auto}h1{font-size:48px;line-height:1}p{font-size:23px;max-width:75%}small{position:absolute;bottom:16mm}img{max-height:105mm;max-width:100%}</style>'+sections.map(([h,t],i)=>'<section><h1>'+esc(h)+'</h1><p>'+esc(t)+'</p>'+(i===2?'<img src="board.svg">':i===3?'<img src="wordmark.svg">':i===6?'<img src="illustration.svg">':i===7?'<img src="poster.svg">':i===9?'<img src="carton-dieline.svg">':'')+'<small>CREATIVE STUDIO / '+String(i+1).padStart(2,"0")+' / PROTOTYPE</small></section>').join("");
 return {"wordmark.svg":wordmarkSVG,"mark.svg":markSVG(chosen,ink,null,100),"mark-reverse.svg":markSVG(chosen,paper,null,100),"illustration.svg":il,"carton-dieline.svg":dieline,"poster.svg":poster,"board.svg":board,"brand-book.html":html,"motion-plan.json":JSON.stringify({...motion,status:"storyboard-only"},null,2)};
}
