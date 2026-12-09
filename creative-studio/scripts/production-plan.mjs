// Host maps natural-language intent to this small contract. No provider calls here.
export function productionPlan(q){
 const full=["full-brand","refresh"].includes(q.mode),logo=["logo","logo-refine"].includes(q.mode),visual=["full-brand","refresh","graphic","campaign","illustration","mascot","packaging","motion","logo","logo-refine"].includes(q.mode);
 if(!visual)return null;
 const existing=q.mode==="refresh"||q.mode==="logo-refine"||q.existingBrand===true,redesign=existing&&q.redesignAuthorized===true;
 const logoReadOnly=logo&&existing&&!redesign;
 const medium=logoReadOnly?"precision":q.productionMode??(full?"combined":["graphic","campaign","illustration","mascot","packaging"].includes(q.mode)?"visual-led":"precision");
 if(!["combined","visual-led","precision"].includes(medium))throw Error("Unknown production mode");
 const imageRequested=medium!=="precision";
 const imageStatus=!imageRequested?"not-requested":q.imageGenerationAvailable===true?"available":q.imageGenerationAvailable===false?"unavailable":"host-check-required";
 const pdf=!logoReadOnly&&(q.pdfRequested===true||(full&&q.pdfRequested!==false));
 return {mode:medium,existingBrand:existing,identityPolicy:existing&&!redesign?"preserve-exact":"new-or-authorized-redesign",assetDiscovery:existing?"required-before-production":"conditional",
 imageStatus,visualMethod:imageRequested?"image-led plus deterministic precision":"precision",
 requireOriginalAssetPlacement:existing&&!redesign,
 publication:pdf?{format:"pdf",pages:full?[25,40]:null,scope:"authored editorial publication; override by explicit brief"}:null,
 requiredOutputs:[...(logoReadOnly?["read-only-logo-findings"]:logo?["concept-exploration","identity-masters","logo-proofs","handover"]:full?["strategy-and-rationale","concept-exploration","identity-masters","application-visuals","handover"]:["requested-artwork"]),...(pdf?["verified-pdf"]:[])],
 constraints:["no invented existing logo","do not send private assets to an unapproved provider","image model output is not exact master artwork","review actual rendered work","no premature completion"],
 execution:"planned-not-executed",imageFallback:imageStatus==="unavailable"?"disclose and use suitable licensed or authored visuals; do not fake generation":null};
}
