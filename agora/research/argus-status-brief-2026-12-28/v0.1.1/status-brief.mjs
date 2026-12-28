// Pure reporting over an already-normalized, inert JSON record. No host adapter.
export const VERSION = '0.1.1';
const fields = ['version','runId','recordedStatus','currentSeal','historicalReceipt','observer','lastKnownReason','liveObserved','bindingBudget','localScope'];
const clearStatus = new Set(['complete','completed','verified','succeeded','success','verified-complete']);
const reasons = new Set(['terminal-failure','budget','unknown-effect','stale','other']);
const read = (o,k) => o !== null && typeof o === 'object' && Object.hasOwn(o,k) ? Object.getOwnPropertyDescriptor(o,k)?.value : undefined;
const tri = v => v === false || v === true || v === null;
const norm = v => typeof v === 'string' ? v.trim().toLowerCase().replaceAll('_','-') : '';
const token = v => typeof v === 'string' && /^[\w.:/@+ -]{1,120}$/.test(v) && v.trim().length>0;
const safeId = v => token(v) ? v : 'UNKNOWN';
const budgetValues = ['sessions','units','both','unknown',null];
const observerValues = ['clear','hold','unknown','not-applicable'];
const word = v => v === true ? 'present' : v === false ? 'absent' : 'unknown';
const dict = v => !!v && typeof v === 'object' && !Array.isArray(v);
function utc(v) {
  if(typeof v !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?(?:Z|\+00:00)$/.test(v)) return false;
  const iso = v.replace(/\+00:00$/,'Z').replace(/(?:\.(\d+))?Z$/,(_,n)=>'.'+(n??'').padEnd(3,'0')+'Z');
  const date = new Date(iso); // explicit input only; never reads the clock
  return Number.isFinite(date.valueOf()) && date.toISOString() === iso;
}
const viz = {'terminal-failure':'Terminal failure','budget':'Budget limit','unknown-effect':'Outcome of an earlier effect is unknown','stale':'Evidence marked stale','other':'Other supported reason','unknown':'UNKNOWN'};
const tips = {
  input:'Inspect the source snapshot for missing or malformed fields.',
  conflict:'Compare the current record, seal, and observer evidence.',
  unknownEffect:'Inspect the existing effect record and receipt for its outcome.',
  hold:'Inspect the observer hold and its supporting evidence.',
  budget:'Inspect the budget ledger for the binding limit.',
  failure:'Inspect the terminal failure record and diagnostic evidence.',
  stale:'Inspect evidence timestamps and the last recorded observation.',
  live:'Inspect the most recent independent liveness observation.',
  reason:'Inspect recorded evidence for the last-known reason.',
  receipt:'Compare the historical receipt with the current seal.',
  seal:'Inspect the current seal and its documented scope.'
};
export function projectStatus(snapshot) {
  const issues=[];
  const get=k=>read(snapshot,k);
  if(!dict(snapshot)) issues.push('invalid:snapshot');
  for(const k of fields) if(get(k)===undefined) issues.push('missing:'+k);
  const v=get('version'), id=get('runId'), raw=get('recordedStatus'), seal=get('currentSeal'), hist=get('historicalReceipt'), live=get('liveObserved'), scope=get('localScope'), r=get('lastKnownReason'), ob=get('observer'), b=get('bindingBudget'), time=get('observedAt');
  for(const [k,x,ok] of [['version',v,token(v)],['runId',id,token(id)],['recordedStatus',raw,token(raw)],['currentSeal',seal,tri(seal)],['historicalReceipt',hist,tri(hist)],['observer',ob,observerValues.includes(ob)],['liveObserved',live,tri(live)],['bindingBudget',b,budgetValues.includes(b)],['localScope',scope,typeof scope==='boolean'],['observedAt',time,utc(time)]]) if(x!==undefined&&!ok) issues.push('invalid:'+k);
  const kind=read(r,'kind'), supported=read(r,'supported'), detail=read(r,'detail');
  const reasonValid=dict(r)&&reasons.has(kind)&&typeof supported==='boolean'&&typeof detail==='string';
  if(r!==undefined&&r!==null&&!reasonValid) issues.push('invalid:lastKnownReason');
  // A structurally valid reason with a blank detail is still insufficient evidence.
  const reasonSupported=reasonValid&&supported===true&&detail.trim().length>0;
  const lastKnownReason=reasonSupported?kind:'unknown';
  const status=norm(raw); const positive=clearStatus.has(status);
  const adverse=['failed','terminal-failure','disputed','recovery-required','stale','requires-recovery','blocked','capped','budget-exhausted','unresolved','unknown-effect','running','aborted','incomplete','cancelled','canceled','pending','paused','held','waiting','waiting-host'].includes(status);
  const problemKind=['terminal-failure','budget','unknown-effect','stale'].includes(lastKnownReason);
  const invalid=issues.length>0;
  if(seal===true && (adverse || ob==='hold' || problemKind)) issues.push('conflict:seal-and-adverse-evidence');
  if(positive && (seal===false || ob==='hold' || problemKind)) issues.push('conflict:recorded-success-and-adverse-evidence');
  // A positive label is reporting, not evidence. Even a clear observer is not proof of end-to-end verification.
  const conflict=issues.some(x=>x.startsWith('conflict:'));
  const observer=observerValues.includes(ob)?ob:'unknown';
  const qualified= !invalid && !conflict && positive && seal===true && (observer==='clear' || observer==='not-applicable'&&scope===true) && (r===null || reasonSupported&&!problemKind);
  const currentVerification=invalid?'unknown':conflict?'conflicting':observer==='hold'?'held':qualified?(scope===true?'sealed-local-only':'sealed-in-reported-scope'):seal===false?'not-sealed':'unknown';
  const bindingBudget=['sessions','units','both'].includes(b)?b:'unknown';
  const liveness=live===true?'observed-at-snapshot':live===false?'not-observed-at-snapshot':'unknown';
  let next=lastKnownReason==='unknown-effect'||status==='unknown-effect'?'unknownEffect':invalid?'input':observer==='hold'?'hold':conflict?'conflict':lastKnownReason==='terminal-failure'?'failure':lastKnownReason==='budget'?'budget':lastKnownReason==='stale'?'stale':status==='running'&&live!==true?'live':!reasonSupported&&adverse?'reason':hist===true&&seal!==true?'receipt':'seal';
  return {version:safeId(v),runId:safeId(id),recordedStatus:safeId(raw),currentSeal:word(seal),historicalReceipt:word(hist),observer,currentVerification,scope:scope===true?'local-only':scope===false?'not-marked-local':'unknown',endToEnd:'not-established',lastKnownReason,bindingBudget,liveness,observedAt:utc(time)?time:null,nextInspection:tips[next],actionAuthority:'none',issues};
}
export function renderBrief(snapshot) {
  const p=projectStatus(snapshot);
  const observation=p.liveness==='observed-at-snapshot'?'seen at observation, not a live check':p.liveness==='not-observed-at-snapshot'?'not observed (not proof it stopped)':'unknown';
  const suffix=p.lastKnownReason==='budget'||p.bindingBudget!=='unknown'?'; binding budget: '+p.bindingBudget:'';
  const text=[
    p.runId+' ('+p.version+'), recorded: '+p.recordedStatus+'.',
    'Current verification: '+p.currentVerification+'; current seal: '+p.currentSeal+'; historical receipt: '+p.historicalReceipt+'; observer: '+p.observer+'.',
    'Scope: '+p.scope+'; end-to-end verification not established. Liveness: '+observation+(p.observedAt?' at '+p.observedAt:'')+'.',
    'Last-known reason: '+viz[p.lastKnownReason]+suffix+'. '+p.nextInspection
  ].join('\n');
  return {text,projection:p};
}
