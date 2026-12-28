export const diamond={mode:"agora-data-pilot-v1",workload:"integer-reconciliation",maxSessions:8,maxUnits:8,maxAttempts:2,criteria:[
{id:"A",deps:[],values:[3,11,-5],serviceMs:120},{id:"B",deps:[],values:[8,-4,2],serviceMs:120},{id:"C",deps:["A","B"],values:[1,-7],serviceMs:0}]};
export const roots={...diamond,criteria:diamond.criteria.slice(0,2)};
