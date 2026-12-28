import fs from 'node:fs';import {createHash} from 'node:crypto';
import {hash} from './common.mjs';
export const validEpoch=e=>typeof e==='string'&&/^[a-f0-9]{64}$/.test(e);
export function hostEpoch(){const raw=fs.readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim();if(!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(raw))throw Error('cannot establish Linux local boot epoch');return hash('linux-monotonic-boot:'+raw);}
export function canResume(z,epoch){return z.status==='complete'||validEpoch(epoch)&&epoch===z.epoch;}
const ok=(v,text)=>{if(!v)throw Error('execution witness: '+text);};
export const tm=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<Number.MAX_SAFE_INTEGER;
export const sid=v=>typeof v==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v);
const pid=v=>Number.isSafeInteger(v)&&v>0;
function shape(x,keys){ok(x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k)),'unexpected witness schema');}
export function raw(file,max=2**20){const st=fs.lstatSync(file);ok(st.isFile()&&st.size<=max,'invalid witness file');const b=fs.readFileSync(file);ok(b.length<=max,'oversized witness');return {value:JSON.parse(b.toString('utf8')),digest:createHash('sha256').update(b).digest('hex')};}
export function sameDigest(actual,expected){ok(typeof expected==='string'&&expected===actual.digest,'exact recorded bytes changed');}
function base(a,r,p){ok(a.ticket===r.ticket&&a.bind===r.binding&&a.epoch===p.epoch&&validEpoch(p.epoch),'unbound role or clock epoch');}
export function packet(p,r,z){ok(p.ticket===r.ticket&&p.criterion===r.criterion&&p.run===z.run&&p.role===r.role&&p.epoch===z.epoch&&validEpoch(z.epoch)&&p.grantedAt===r.grant&&tm(r.grant),'invalid grant/epoch');}
export function arrival(a,r,p){
 shape(a,['type','sid','pid','t','ticket','bind','epoch','brokerPid','received']);base(a,r,p);
 ok(a.type==='arrival'&&sid(a.sid)&&pid(a.pid)&&pid(a.brokerPid)&&a.pid!==a.brokerPid&&tm(a.t)&&tm(a.received)&&a.t>=r.grant&&a.received>=a.t,'invalid arrival chronology or identity');
 ok((!r.sessionId||r.sessionId===a.sid)&&(!r.pid||r.pid===a.pid)&&(!r.brokerPid||r.brokerPid===a.brokerPid),'conflicting observed identity');
}
export function release(a,r,p){shape(a,['ticket','bind','epoch','t']);base(a,r,p);ok(tm(a.t)&&tm(r.arrivalReceived)&&a.t>=r.arrivalReceived,'release predates arrival observation');}
export function returned(a,r,p){
 shape(a,['type','ticket','bind','sid','pid','begin','end','answer','epoch','brokerPid','received']);base(a,r,p);
 ok(a.type==='returned'&&a.sid===r.sessionId&&a.pid===r.pid&&a.brokerPid===r.brokerPid&&tm(a.begin)&&tm(a.end)&&tm(a.received)&&tm(r.releasedAt)&&a.begin>=r.releasedAt&&a.end>=a.begin&&a.received>=a.end,'unbound return or reversed execution clock');
 ok(a.answer&&typeof a.answer==='object'&&!Array.isArray(a.answer),'missing result data');
}
export function cancellation(a,r,p){shape(a,['ticket','bind','epoch','t']);base(a,r,p);ok(tm(a.t)&&a.t>=r.grant,'cancel predates grant');}
export function exited(a,r,p,cancel=null){
 shape(a,['ticket','bind','sid','pid','brokerPid','epoch','code','signal','ended','stopping','stopReason','stopAt']);base(a,r,p);
 ok(a.sid===r.sessionId&&pid(a.pid)&&pid(a.brokerPid)&&a.pid!==a.brokerPid&&(!r.pid||a.pid===r.pid)&&(!r.brokerPid||a.brokerPid===r.brokerPid)&&tm(a.ended)&&a.ended>=r.grant,'unbound exit or reversed grant clock');
 ok((Number.isSafeInteger(a.code)&&a.code>=0&&a.code<=255&&a.signal===null)||(a.code===null&&typeof a.signal==='string'&&/^SIG[A-Z0-9]+$/.test(a.signal)),'exit code and signal contradict');
 ok(typeof a.stopping==='boolean'&&a.stopping===(a.stopReason!==null)&&[null,'operator-stop','deadline','protocol-error'].includes(a.stopReason),'invalid cancellation classification');
 if(a.stopping)ok(tm(a.stopAt)&&a.stopAt>=r.grant&&a.ended>=a.stopAt,'stop/exit clock invalid');else ok(a.stopAt===null,'unexpected stop timestamp');
 if(a.stopReason==='operator-stop'){ok(cancel!==null,'cancelled without operator witness');cancellation(cancel,r,p);ok(a.stopAt>=cancel.t,'broker acted before cancellation request');}
 if(r.arrivalReceived!==undefined)ok(a.ended>=r.arrivalReceived,'exit predates arrival');
 if(r.releasedAt!==undefined)ok(a.ended>=r.releasedAt,'exit predates release');
 if(r.returnReceived!==undefined)ok(a.ended>=r.returnReceived,'exit predates returned evidence');
}
export function successfulExit(a,r){return a.code===0&&a.signal===null&&r.reply!==undefined&&![ 'deadline','protocol-error'].includes(a.stopReason);}
export function operatorSettled(a){return a.stopReason==='operator-stop'&&(a.code!==0||a.signal!==null);}

