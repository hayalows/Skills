// Host capability gate, not an image-generation API. No provider calls here.
export function imageHandoff(q={}) {
 const {intent="new-scene",freshGenerationAvailable=false,editingAvailable=false,reference=null,previousError=null}=q;
 if(!["new-scene","edit","reference-guided-scene"].includes(intent))throw Error("unknown image intent");
 const usable=reference?.hostConfirmed===true&&reference?.userIdentified===true&&typeof reference?.id==="string"&&reference.id.trim().length>0&&!/^(?:sandbox:|file:|\/)/i.test(reference.id);
 if(previousError==="missing-image-target")return {action:"stop-image-calls",status:"blocked-image-target",reason:"Obtain a user-identified, host-accessible image before another edit attempt. Keep frozen PNG and unfinished delivery manifest.",fallback:"optional separately labelled synthetic proof"};
 if(intent==="edit"||intent==="reference-guided-scene"){
  if(!usable||!editingAvailable)return {action:"request-reference",status:"blocked-image-target",reason:"Local PNG path is not a verified host image reference",fallback:"optional separately labelled synthetic proof"};
  return {action:"edit-reference",status:"planned",referenceId:reference.id,exactLogo:"composite locked PNG after generation; reference alone is not exact"};
 }
 if(!freshGenerationAvailable)return {action:"no-image-call",status:"image-unavailable",fallback:"optional separately labelled synthetic proof"};
 return {action:"generate-new-scene",status:"planned",referenceId:null,brief:"One blank planar surface, no logo or text; composite locked PNG after generation"};
}

 // Evaluate actual image observation from the host; cannot authenticate aesthetic judgement.
 export function sceneAcceptance(o={}) {
  if(o.generated!==true||typeof o.outputId!=="string"||!o.outputId.trim())return {status:"blocked",reason:"no actual generated scene"};
  if(o.inspected!==true)return {status:"review-pending",reason:"open actual generated image"};
  if(o.correctProject!==true||o.blankBrandingSurface!==true||o.usablePlane!==true)return {status:"reject",reason:"wrong project, unwanted marks or unsuitable placement plane"};
  if(typeof o.observation!=="string"||o.observation.trim().length<20)return {status:"review-pending",reason:"record visible surface and scene details"};
  return {status:"accepted-clean-plate",outputId:o.outputId,next:"compose frozen PNG, inspect result, deliver publication"};
 }
