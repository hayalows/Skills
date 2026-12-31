import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const pkg=JSON.parse(fs.readFileSync(new URL('../package.json',import.meta.url),'utf8'));
const hosts=['codex','opencode','claude','gemini','external'];
const help=`AGORA ${pkg.version} · standalone local goal runner

Start in a trusted project. The selected platform runs its own sessions; no other CLI is required.
  agora doctor codex --json
  agora init "Fix the importer" --platform codex --artifact src/importer.js --protect test/importer.test.js --max-sessions 6 --check node --test test/importer.test.js
  agora start [directory] [--json] [--budget USD] [--max-cycles N] [--profile NAME] [--platform HOST]
  agora resume [directory] [--json] (saved limits only; put . before options for this directory)
  agora amend DIRECTORY --window-sec N | --session-timeout-sec N | --max-attempts-per-node N --reason TEXT (records amendment only)
Use run instead of init + start for immediate execution. init is always offline.
  agora status | inspect | report | pause | resume | stop | archive [directory]
  agora native --help              opt-in private native-owner research (Node 24+)
  agora assess-plan PLAN_JSON [--require-execution]  inspect native or serial plan without running checks
  agora inspect-recovery DIRECTORY [--json]  inactive local v1 recovery diagnostics (always HOLD)
  agora skill [--path]              read this installation's agent guidance or print its path
  agora info --json                 machine-readable contract
  agora models [platform]           executable discovery, not a live model catalogue
  agora legacy run|init ...         old single-check behavior; not independent verification
  agora host-launch|host-return TICKET     trusted operator journal (opt-in; witness JSON on stdin)
  agora --version
  agora verify-install [manifest-sha256]  verify installed package and optional trusted digest

Before --check: --platform HOST (required), --model ID, --effort LEVEL, --artifact FILE (repeat), --protect FILE (repeat),
--protect-external ABS_FILE (repeat), --host-journal ABS_PRIVATE_DIR (POSIX single-output external handoff), --interrupt-policy stop-on-unknown|retry-repeatable,\n--review-protocol scoped-v2|rc1-compat (default scoped-v2), --inline-review-text true|false,\n--max-sessions N, --session-timeout-sec SECONDS, --window-sec SECONDS, --check-timeout-sec SECONDS, --est-cost-per-agent USD, --profile standard|deep|persistent|ultra|research, --budget USD (default $1 estimated reservation; not a billing cap).
Everything after --check is the exact executable and its arguments. Choose trusted, deterministic checks.
Use a disposable worktree or real sandbox. A file integrity check is not an OS permission boundary.`;
const info = {schemaVersion:1,name:pkg.name,version:pkg.version,node:pkg.engines.node,
  hosts,requiresOtherHosts:false,quickGoalMode:'independent',freshVerifier:true,reviewProtocolDefault:'scoped-v2',
  skillCommand:'agora skill',
  commands:['skill','init','run','start','status','inspect','report','pause','resume','amend','stop','archive','doctor','providers','models','info','legacy','verify-install','host-launch','host-return','native','assess-plan','inspect-recovery'],
  extractions:{success:'status === "complete" and verification.mode === "independent" for strict goals',financial:'budgetUsd is a reservation estimate, not an enforceable provider spending cap'},
  protocol:{external:'AGORA_WORKER: absolute trusted executable, stdin JSON request, stdout JSON result; diagnostics go to stderr'}};
function relPath(v){
  if (!v||/[\x00-\x1f:]/u.test(v)||path.isAbsolute(v)||path.win32.isAbsolute(v)||v.split(/[\\/]/).some(x=>x==='..'||x===''||x==='.')||v.split(/[\\/]/).some(x=>x==='.agora'||x==='.agora-history'||x==='.git')||v==='agora.json') throw Error('Expected a workspace-relative file, not a runtime or parent path: '+v);
  return v.replaceAll('\\','/');
}
async function quick(goal,tail,base) {
  if(!goal?.trim()||goal.startsWith('--')) throw Error('Give a quoted objective first.');
  const i=tail.indexOf('--check');
  if (i<0||!(tail[i+1]??'').trim()) throw Error('Supply --check followed by a trusted verification command.');
  const opts=Object.create(null), artifacts=[], protectedFiles=[], protectedExternalFiles=[];
  for(let j=0;j<i;j+=2){
    const flag=tail[j], value=tail[j+1];
    if(j+1>=i||!value||value.startsWith('--')) throw Error('Missing value for '+flag);
    if(flag==='--protect-external'){
      if(!path.isAbsolute(value)||protectedExternalFiles.includes(value))throw Error('Provide a distinct absolute trusted external file.');
      protectedExternalFiles.push(value);continue;
    }
    if(flag==='--artifact'||flag==='--protect'){const a=flag==='--artifact'?artifacts:protectedFiles;const p=relPath(value);if(a.includes(p)) throw Error('Duplicate file: '+p);a.push(p);continue;}
    if(!['--platform','--profile','--budget','--model','--effort','--interrupt-policy','--review-protocol','--inline-review-text','--host-journal','--max-sessions','--session-timeout-sec','--window-sec','--check-timeout-sec','--est-cost-per-agent'].includes(flag)||Object.hasOwn(opts,flag)) throw Error('Unknown or repeated option: '+flag);
    opts[flag]=value;
  }
  if(!hosts.includes(opts['--platform'])) throw Error('Choose one --platform: '+hosts.join(', '));
  if(!artifacts.length) throw Error('Declare at least one --artifact FILE before --check. Use legacy only for old check-only plans.');
  if(artifacts.some(x=>protectedFiles.includes(x))) throw Error('A result cannot also be a protected input.');
  const profile=opts['--profile']??'persistent';
  if(!['standard','deep','persistent','ultra','research'].includes(profile)) throw Error('Unknown profile: '+profile);
  const maxSessions=Number(opts['--max-sessions']??6);
  if(!Number.isSafeInteger(maxSessions)||maxSessions<2) throw Error('Independent verification needs --max-sessions of at least 2.');
  const limits={profile,maxSessions,maxCycles:maxSessions,maxAttemptsPerNode:maxSessions,budgetUsd:1};
  for(const [flag,key] of [['--session-timeout-sec','sessionTimeoutSec'],['--window-sec','windowSec']]){
    if(opts[flag]!==undefined){const v=Number(opts[flag]);const {validateTimeLimit}=await import(new URL('time-limits.mjs',base));validateTimeLimit(key,v);limits[key]=v;}
  }
  if(opts['--check-timeout-sec']!==undefined){const v=Number(opts['--check-timeout-sec']);if(!Number.isSafeInteger(v)||v<1||v>3600)throw Error('Provide --check-timeout-sec in whole seconds (1..3600).');limits.checkTimeoutSec=v;}
  if(opts['--est-cost-per-agent']!==undefined){const v=Number(opts['--est-cost-per-agent']);if(!Number.isFinite(v)||v<0.000001)throw Error('Provide a finite --est-cost-per-agent of at least 0.000001 USD.');limits.estCostPerAgent=v;}
  if(opts['--budget']!==undefined){const b=Number(opts['--budget']);if(!Number.isFinite(b)||b<=0) throw Error('Enter a positive finite USD estimate.');limits.budgetUsd=b;}
  const hostJournal=opts['--host-journal'];
  if(hostJournal!==undefined&&(opts['--platform']!=='external'||!path.isAbsolute(hostJournal)||opts['--interrupt-policy']==='retry-repeatable'||opts['--review-protocol']==='rc1-compat'))throw Error('Host journal needs strict scoped external stop-on-unknown');
  const platform=opts['--platform'],effort=opts['--effort'],interruptPolicy=opts['--interrupt-policy'],reviewProtocol=opts['--review-protocol']??'scoped-v2';
  const inlineText=opts['--inline-review-text'];if(inlineText!==undefined&&!['true','false'].includes(inlineText))throw Error('Choose --inline-review-text true or false.');
  if(!['scoped-v2','rc1-compat'].includes(reviewProtocol)) throw Error('Choose --review-protocol scoped-v2 or rc1-compat.');
  if(interruptPolicy&&!['stop-on-unknown','retry-repeatable'].includes(interruptPolicy)) throw Error('Choose --interrupt-policy stop-on-unknown or retry-repeatable.');
  if(effort&&(!/^[a-z][a-z0-9_-]{0,30}$/i.test(effort)||!opts['--model'])) throw Error('Use --effort LEVEL with an explicitly pinned --model ID.');
  if(effort&&platform==='gemini') throw Error('Gemini effort override has not been verified by this adapter.');
  return {objective:goal,platform,...(effort?{effort}:{}),allowedPlatforms:[platform],models:opts['--model']?{[platform]:opts['--model']}:{},
    limits,verification:{mode:'independent',reviewProtocol,...(hostJournal?{hostJournal}:{}),...(inlineText!==undefined?{inlineReviewText:inlineText==='true'}:{}),protectedFiles,...(protectedExternalFiles.length?{protectedExternalFiles}:{}),...(interruptPolicy?{interruptPolicy}:{})},criteria:[{id:'goal',description:goal,artifacts,check:tail.slice(i+1)}]};
}
// Lifecycle options must not silently imply a limit that the engine will ignore.
// Preserve the existing directory-first contract and supported start overrides;
// resume always uses its durable limits. Do this before importing the engine,
// which may acquire ownership, clear STOP/PAUSE, or dispatch.
function validateLifecycleOptions(cmd,rest) {
  if(!rest.length)return; // bare start/resume retain their current-directory meaning
  const usage=cmd==='start'
    ? 'Use agora start [directory] [--json] [--budget USD] [--max-cycles N] [--profile NAME] [--platform HOST]. Specify . before options for the current directory.'
    : 'Use agora resume [directory] [--json]. Resume uses the saved limits; specify . before options for the current directory.';
  const fail=message=>{throw Error(message+' '+usage);};
  if(!rest[0].trim()||rest[0].startsWith('-'))fail('Project directory must precede options.');
  const allowed=cmd==='start'?new Set(['--budget','--max-cycles','--profile','--platform']):new Set();
  const seen=new Set();
  for(let i=1;i<rest.length;i++){
    const option=rest[i];
    if(option==='--json')continue;
    if(!allowed.has(option))fail('Unsupported '+cmd+' option or extra argument: '+option.split('=')[0]+'.');
    if(seen.has(option))fail('Repeated '+cmd+' option: '+option+'.');
    seen.add(option);
    const value=rest[++i];
    if(value===undefined||!value.trim()||value.startsWith('--'))fail('Missing value for '+option+'.');
    if(option==='--budget'&&(!Number.isFinite(Number(value))||Number(value)<0))fail('Invalid --budget.');
    if(option==='--max-cycles'&&(!Number.isSafeInteger(Number(value))||Number(value)<1))fail('Invalid --max-cycles.');
    if(option==='--profile'&&!['standard','deep','persistent','ultra','research','custom'].includes(value))fail('Invalid --profile.');
    if(option==='--platform'&&!hosts.includes(value))fail('Invalid --platform.');
  }
}
// Only classify what the validated native predicate syntax reads. This is not
// data-flow analysis: references may be unused at runtime or tautological.
// A literal or static path can itself contain strings/arrays resembling ASTs.
function assertionSources(expr) {
  const found={outputs:new Set(),planInputs:new Set(),predecessorArtifacts:new Set()};
  function visit(e) {
    switch(e[0]) {
      case 'literal': case 'var': return;
      case 'input': found.planInputs.add(e[1]);return;
      case 'output': found.outputs.add(e[1]);return;
      case 'dep': found.predecessorArtifacts.add(e[1]+'.'+e[2]);return;
      case 'quote': found.planInputs.add(e[1]);e.slice(3).forEach(visit);return;
      case 'type': case 'has': case 'uniqueBy': visit(e[1]);return;
      case 'all': case 'any': case 'map': case 'filter': visit(e[2]);visit(e[3]);return;
      default: e.slice(1).forEach(visit);
    }
  }
  visit(expr);
  return Object.fromEntries(Object.entries(found).map(([k,v])=>[k,[...v].sort()]));
}
async function assessPlan(args,base) {
  const usage='Usage: agora assess-plan PLAN_JSON [--require-execution] [--json]';
  // Explicit file only; no run root, ledger, network, sessions or worker data.
  const [file,...opts]=args;
  if(!file||file.startsWith('-')||new Set(opts).size!==opts.length||
      opts.some(x=>!['--require-execution','--json'].includes(x)))throw Error(usage);
  const {MAX_PLAN,strict,sha}=await import('./native-owner/protocol.mjs');
  const {validateNativePlan,isOwnerPlan}=await import('./native-owner/native-app-state.mjs');
  const before=fs.lstatSync(file,{bigint:true});
  if(!before.isFile()||before.size<=0n||before.size>BigInt(MAX_PLAN))throw Error('Expected a bounded regular plan file');
  const fd=fs.openSync(file,fs.constants.O_RDONLY|(process.platform==='win32'?0:((fs.constants.O_NONBLOCK??0)|(fs.constants.O_NOFOLLOW??0))));
  let raw;
  try{
    const st=fs.fstatSync(fd,{bigint:true});
    if(!st.isFile()||st.size!==before.size||st.dev!==before.dev||st.ino!==before.ino)throw Error('Plan file changed while opening');
    const buf=Buffer.alloc(Number(st.size)+1);let used=0;
    while(used<buf.length){const n=fs.readSync(fd,buf,used,buf.length-used,null);if(!n)break;used+=n;}
    const after=fs.fstatSync(fd,{bigint:true});
    if(used!==Number(st.size)||after.size!==st.size||after.mtimeNs!==st.mtimeNs||after.ctimeNs!==st.ctimeNs)throw Error('Plan file changed during read');
    raw=buf.subarray(0,used);
  }finally{fs.closeSync(fd);}
  // Serial plans use JSON numeric values (e.g. fractional cost/time). Native
  // plans still use their original duplicate-rejecting, integer-only parser.
  const ordinary=JSON.parse(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(raw));
  if(!isOwnerPlan(ordinary)&&ordinary?.sourceScope===undefined&&!String(ordinary?.schema??'').startsWith('agora-native-')){
    if(ordinary?.verification!=null&&ordinary.verification.mode!=='independent')throw Error('Unknown verification mode');
    const {validate,PROFILES}=await import(new URL('controller.mjs',base));
    const {serialPlanFeasibility}=await import(new URL('plan-feasibility.mjs',base));
    const limits=ordinary?.limits??{};
    validate(ordinary,limits);
    const independent=ordinary.verification?.mode==='independent';
    if(independent){
      if(!Number.isSafeInteger(limits.maxSessions??16)||(limits.maxSessions??16)<1)throw Error('Invalid maxSessions');
      for(const c of ordinary.criteria)if(!c.check?.length||!((Array.isArray(c.artifacts)&&c.artifacts.length)||c.deliverable?.file))throw Error('Independent criterion requires a trusted check and declared outputs: '+c.id);
    }
    const requireExecution=opts.includes('--require-execution');
    console.log(JSON.stringify({schema:'agora-plan-assurance-inspection-v1',status:requireExecution?'EXECUTION_REQUIREMENT_UNMET':independent?'SERIAL_EXECUTABLE_CHECKS_DECLARED':'LEGACY_PLAN_ONLY',
      planFileSha256:sha(raw),checker:independent?'operator-executable-argv':'legacy',runsDeliveredCode:false,artifactExecutionVerified:false,requireExecution,
      feasibility:serialPlanFeasibility(ordinary,limits,PROFILES),
      nextStep:'Static assessment cannot prove check quality, artifact binding, or execution. Run the original independently verified goal with trusted protected inputs and inspect executable results.'},null,2));
    if(requireExecution)process.exitCode=2;
    return;
  }
  const plan=strict(raw,{kind:'control',maxBytes:MAX_PLAN,canonical:false});
  if(!isOwnerPlan(plan))throw Error('Expected a native owner plan or serial executable plan.');
  validateNativePlan(plan);
  const requireExecution=opts.includes('--require-execution');
  const criteria=plan.criteria.map(c=>({id:c.id,assertions:c.assertions.map(a=>({id:a.id,...assertionSources(a.expr)}))}));
  const assertions=criteria.flatMap(c=>c.assertions);
  const summary={assertions:assertions.length,outputWithoutPlanInputsOrPredecessors:assertions.filter(a=>a.outputs.length&&!a.planInputs.length&&!a.predecessorArtifacts.length).length,
    withoutArtifactReferences:assertions.filter(a=>!a.outputs.length&&!a.predecessorArtifacts.length).length};
  const result={schema:'agora-plan-assurance-inspection-v1',status:requireExecution?'EXECUTION_REQUIREMENT_UNMET':'DECLARATIVE_SCOPE_ONLY',planFileSha256:sha(raw),
    checker:'assert-json-v1',runsDeliveredCode:false,artifactExecutionVerified:false,requireExecution,summary,criteria,
    nextStep:'For executable behavior use a separate operator-owned protected test with strict serial --protect and --check in a disposable isolated workspace. Run it against the exact delivered files. JSON assertions are not execution evidence.'};
  console.log(JSON.stringify(result,null,2));if(requireExecution)process.exitCode=2;
}
function validHost(host) { if (!hosts.includes(host)) throw Error('Unknown platform: '+host);return host; }
export async function main(args,base) {
  const [cmd,...rest]=args;
  if(process.env.AGORA_WORKER_CONTEXT==='1' && ['init','run','start','resume','amend','stop','pause','archive','legacy','host-launch','host-return','native','inspect-recovery'].includes(cmd)) throw Error('Nested AGORA orchestration is disabled inside worker sessions.');
  if(!cmd||['help','-h','--help'].includes(cmd)) {console.log(help);return;}

  if(cmd==='inspect-recovery'){
    if(rest.length<1||rest.length>2||!rest[0]||rest[0].startsWith('-')||rest.length===2&&rest[1]!=='--json')throw Error('Usage: agora inspect-recovery DIRECTORY [--json]');
    const {inspectRecovery}=await import(new URL('recovery-inspection.mjs',base));
    console.log(JSON.stringify(inspectRecovery(rest[0]),null,2));
    process.exitCode=2;return;
  }
  if(cmd==='assess-plan'){await assessPlan(rest,base);return;}
  if(cmd==='native'){
    const hold=(reason)=>{console.log(JSON.stringify({status:'HOLD',reason,controllerAuthority:false,nativeHostVerified:false}));process.exitCode=2};
    if(rest.length===0||rest.length===1&&['--help','help','-h'].includes(rest[0])){console.log('Experimental owner-recorded native helper (Node 24+; no automatic role dispatch or server). Commands: init|status|adopt|intent|observe|check|verify|stop|resume ROOT EXACT_APP_PARENT [args]. Native checks only test JSON assertions; use agora assess-plan PLAN_JSON --require-execution to screen an executable goal. Unknown original: HOLD, never replay.');return;}
    if(Number(process.versions.node.split('.')[0])<24){hold('Native mode requires Node 24 or newer; stable serial unchanged');return;}
    let available=false;try{const {DatabaseSync}=await import('node:sqlite');const db=new DatabaseSync(':memory:',{timeout:0,allowExtension:false});try{db.exec('BEGIN IMMEDIATE');available=db.isTransaction===true;db.exec('ROLLBACK');available=available&&db.isTransaction===false}finally{db.close()}}catch{}if(!available){hold('Native SQLite capability unavailable');return;}
    const {spawnSync}=await import('node:child_process');const file=fileURLToPath(new URL('./native-owner/agora-native.mjs',import.meta.url));const env={...process.env};delete env.NODE_OPTIONS;delete env.NODE_PATH;
    const r=spawnSync(process.execPath,['--no-warnings',file,...rest],{env,shell:false,windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:120000,maxBuffer:2097152});
    if(r.error||r.signal||![0,2].includes(r.status)||!Buffer.isBuffer(r.stdout)){hold('Native command outcome unavailable; inspect original root, do not replay');return;}
    let v;try{v=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(r.stdout));if(!v||typeof v.status!=='string'||v.controllerAuthority!==false||v.nativeHostVerified===true)throw Error('scope')}catch{hold('Native response unavailable; inspect original root, do not replay');return;}
    if(v.status==='OWNER_LOCAL_INTENT_READBACK_ONLY'){try{if(r.status!==0)throw Error('unqualified child outcome');const {advanceOwnerHandoffWall,bytes}=await import('./native-owner/protocol.mjs');const handoff=advanceOwnerHandoffWall(v.handoff,Date.now());if(!handoff)throw Error('expired or rollback');v.handoff=handoff;process.stdout.write(Buffer.concat([bytes(v),Buffer.from('\n')]));process.exitCode=0;return;}catch{hold('Original committed intent expired or wall regressed before installed handoff; inspect original root, do not replay');return;}}
    process.stdout.write(r.stdout);process.exitCode=r.status;return;
  }
  if(cmd==='host-launch'||cmd==='host-return'){
    if(rest.length!==1)throw Error('Supply the ticket UUID and a host-attested JSON record on stdin');
    const {recordHost}=await import(new URL('host-handoff-v1.mjs',base));let parts=[],n=0;
    for await(const b of process.stdin){n+=b.length;if(n>96*1024)throw Error('Host record too large');parts.push(b);}
    console.log(JSON.stringify(recordHost(process.cwd(),cmd==='host-launch'?'launch':'return',rest[0],Buffer.concat(parts).toString('utf8'))));return;
  }
  if(cmd==='skill') {
    if(rest.length>1||(rest.length===1&&rest[0]!=='--path')) throw Error('Usage: agora skill [--path]');
    const file=fileURLToPath(new URL('../SKILL.md',import.meta.url));
    if(rest[0]==='--path') console.log(file);
    else process.stdout.write(fs.readFileSync(file,'utf8'));
    return;
  }
  if(cmd==='verify-install') {
    if(rest.length>1 || (rest[0] && !/^[a-f0-9]{64}$/i.test(rest[0])))throw Error('Usage: agora verify-install [trusted manifest SHA-256]');
    const {verifyInstalled}=await import('./verify-install.mjs');
    const result=verifyInstalled();
    if(rest[0]&&result.manifestDigest!==rest[0].toLowerCase()){result.ok=false;result.issues=[...(result.issues??[]),'Trusted package manifest digest does not match'];}
    console.log(JSON.stringify(result,null,2));if(!result.ok)process.exitCode=1;
    return;
  }
  if(cmd==='--version'||cmd==='version'){if(rest.length) throw Error('version takes no arguments');console.log(pkg.version);return;}
  if(cmd==='info') {if(rest.some(x=>x!=='--json')) throw Error('Usage: agora info --json');console.log(JSON.stringify(info,null,2));return;}
  // Keep the old doctor <project-directory> form, without routing a typo as a working provider.
  const legacyDoctorPath=cmd==='doctor' && rest.length===1 && fs.existsSync(rest[0]) && fs.statSync(rest[0]).isDirectory() && !hosts.includes(rest[0]);
  if(['doctor','providers','models'].includes(cmd)&&!legacyDoctorPath){
    let other=rest.filter(x=>x!=='--json');
    if(other[0]==='--platform'&&other.length===2)other=other.slice(1);
    if(other.length>1) throw Error('Usage: agora '+cmd+' [platform] [--json]');
    const selected=other[0]? [validHost(other[0])] : cmd==='models'?['opencode']:hosts;
    const {getAdapter}=await import(new URL('adapters.mjs',base));
    const providers=selected.map(id=>{const d=getAdapter(id).detect();return {id,available:!!d.available,executable:d.executable??null,version:d.version??null,authHint:d.authStatus??null,capabilities:d.capabilities??[],liveExecutionVerified:false};});
    if(rest.includes('--json')) console.log(JSON.stringify({schemaVersion:1,ok:true,activeProbe:false,providers},null,2));
    else {for(const p of providers) console.log(p.id+': '+(p.available?'found '+p.executable:'not found')+'; '+p.authHint);console.log('Discovery does not launch a model or prove login, billing, or a working session.');}
    return;
  }
  if(['status','inspect','report'].includes(cmd)){
    const parts=rest.filter(x=>x!=='--json');
    if(parts.length>1||parts[0]?.startsWith('-')) throw Error('Usage: agora '+cmd+' [directory] [--json]');
    const dir=parts[0]||'.',config=path.join(dir,'agora.json');
    const {controlDirectoryAbsent}=await import(new URL('checkpoint.mjs',base));
    let spec=null;
    if(controlDirectoryAbsent(dir)&&fs.existsSync(config))spec=JSON.parse(fs.readFileSync(config,'utf8'));
    // Recheck the observed absence after reading the plan. A newly acquired
    // owner or checkpoint is diagnosed by the normal state reader instead.
    if(spec!==null&&controlDirectoryAbsent(dir)){
      const requestedMode=spec.verification?.mode??'legacy';
      const nodes=Object.fromEntries((spec.criteria??[]).map(c=>[c.id,{state:'pending',attempts:0}]));
      if(requestedMode==='independent'){
        // Match the durable runtime report schema, but never report a plan as verified.
        const {strictSummary}=await import(new URL('strict-v1.mjs',base));
        const summary=strictSummary({status:'planned',stopReason:null,reviewProtocol:spec.verification?.reviewProtocol??'scoped-v2',
          cycles:0,spentUsd:0,reservedUsd:0,reportedUsd:0,estimatedUsd:0,sessionCount:0,maxSessions:spec.limits?.maxSessions??16,ledger:[],nodes});
        console.log(JSON.stringify({schemaVersion:1,...summary,verification:{...summary.verification,requestedMode,verified:false}},null,2));
      } else console.log(JSON.stringify({schemaVersion:1,status:'planned',verification:{requestedMode,verified:false},sessionCount:0,nodes},null,2));
      return;
    }
    process.argv=[process.argv[0],process.argv[1],cmd,dir];
  }
  if(cmd==='start'||cmd==='resume')validateLifecycleOptions(cmd,rest);
  if(cmd==='run'||cmd==='init'){
    const spec=await quick(rest[0],rest.slice(1),base);
    if(fs.existsSync('.agora')) throw Error('Existing AGORA state. Use status/resume, not a second job.');
    fs.writeFileSync('agora.json',JSON.stringify(spec,null,2)+'\n',{flag:'wx',mode:0o600});
    if(cmd==='init'){
      const {PROFILES}=await import(new URL('controller.mjs',base));
      const {serialPlanFeasibility}=await import(new URL('plan-feasibility.mjs',base));
      const feasibility=serialPlanFeasibility(spec,spec.limits,PROFILES);
      console.log(JSON.stringify({schemaVersion:1,status:'planned',plan:'agora.json',platform:spec.platform,verification:'independent',reviewProtocol:spec.verification.reviewProtocol,maxSessions:spec.limits.maxSessions,feasibility}));return;
    }
    // Delegate signal handling/status and error codes to the exact installed engine.
    process.argv=[process.argv[0],process.argv[1],'start','.'];
  } else if(cmd==='legacy') {
    if(!['run','init'].includes(rest[0])) throw Error('Usage: agora legacy run|init ...');
    console.error('Legacy single-check mode: do not treat completion as independent verification.');
    process.argv=[process.argv[0],process.argv[1],...rest];
  }
  await import(new URL('agora.mjs',base));
}
