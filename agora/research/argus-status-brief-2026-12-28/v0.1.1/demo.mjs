import {renderBrief} from './status-brief.mjs';
const old={version:'fictional.1',runId:'demo-paper-kite',recordedStatus:'running',currentSeal:null,historicalReceipt:true,observer:'unknown',lastKnownReason:null,liveObserved:null,bindingBudget:null,localScope:true};
console.log(renderBrief(old).text);

console.log('\nFictional blank-detail example:');
console.log(renderBrief({...old,runId:'demo-blank-detail',recordedStatus:'blocked',currentSeal:false,observer:'clear',lastKnownReason:{kind:'terminal-failure',detail:'  ',supported:true}}).text);
