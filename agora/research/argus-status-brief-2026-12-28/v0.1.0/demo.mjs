import {renderBrief} from './status-brief.mjs';
const old={version:'fictional.1',runId:'demo-paper-kite',recordedStatus:'running',currentSeal:null,historicalReceipt:true,observer:'unknown',lastKnownReason:null,liveObserved:null,bindingBudget:null,localScope:true};
console.log(renderBrief(old).text);
