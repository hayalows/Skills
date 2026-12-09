// Reverse-tuck structural prototype. Inspired by Gemini V2; independently bounded geometry.
// No fake barcode, regulatory approval or universal manufacturer dimensions.
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
export function cartonSVG(spec){
 const {width:w,height:h,depth:d,glue:g,bleed:b}=spec;
 if(![w,h,d,g,b].every(Number.isFinite)||w<25||w>500||h<30||h>800||d<15||d>250||g<8||g>Math.min(w,40)||b<1||b>10)throw Error("Unsupported carton prototype dimensions");
 const x=[g,g+d,g+d+w,g+2*d+w,g+2*d+2*w],t=Math.min(18,d*.45),y=d+t,z=y+h,W=x[4],H=z+d+t;
 const cuts=[],folds=[];
 cuts.push("M"+x[0]+" "+y+"L0 "+(y+4)+"V"+(z-4)+"L"+x[0]+" "+z);
 for(let i=0;i<4;i++){
 const a=x[i],c=x[i+1],mid=(a+c)/2;
 for(const sign of [-1,1]){
 const edge=sign<0?y:z;
 const lid=(sign<0&&i===1)||(sign>0&&i===3),dust=i%2===0;
 if(lid){const f=edge+sign*d,tip=f+sign*t;
 cuts.push("M"+a+" "+edge+"V"+f+"Q"+a+" "+tip+" "+(a+5)+" "+tip+"H"+(c-5)+"Q"+c+" "+tip+" "+c+" "+f+"V"+edge);
 folds.push("M"+a+" "+edge+"H"+c,"M"+a+" "+f+"H"+c);
 }else if(dust){const tip=edge+sign*d*.65;cuts.push("M"+a+" "+edge+"L"+(a+3)+" "+tip+"H"+(c-3)+"L"+c+" "+edge);folds.push("M"+a+" "+edge+"H"+c);}
 else cuts.push("M"+a+" "+edge+"H"+(mid-5)+"Q"+mid+" "+(edge-sign*5)+" "+(mid+5)+" "+edge+"H"+c);
 }}
 for(const a of x.slice(0,4))folds.push("M"+a+" "+y+"V"+z);
 cuts.push("M"+W+" "+y+"V"+z);
 const group=(list,col,dash="")=>'<g fill="none" stroke="'+col+'" stroke-width=".45" '+dash+'>'+list.map(p=>'<path d="'+p+'"/>').join("")+'</g>';
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+(W+2*b+20)+'mm" height="'+(H+2*b+40)+'mm" viewBox="'+(-b-10)+' '+(-b-10)+' '+(W+2*b+20)+' '+(H+2*b+40)+'"><title>'+esc(spec.name||"Carton")+' - structural prototype</title><rect x="'+(-b)+'" y="'+(-b)+'" width="'+(W+2*b)+'" height="'+(H+2*b)+'" fill="none" stroke="#999" stroke-dasharray="2 2"/>'+group(cuts,"#C82333")+group(folds,"#2853AA",'stroke-dasharray="2 1"')+'<text x="0" y="'+(H+9)+'" font-size="3.4">PROTOTYPE ONLY / red cut / blue fold / supplier proof required</text></svg>';
}
