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
Use run instead of init + start for immediate execution. init is always offline.
  agora status | inspect | report | pause | resume | stop | archive [directory]
  agora skill [--path]              read this installation's agent guidance or print its path
  agora info --json                 machine-readable contract
  agora models [platform]           executable discovery, not a live model catalogue
  agora legacy run|init ...         old single-check behavior; not independent verification
  agora host-launch|host-return TICKET     trusted operator journal (opt-in; witness JSON on stdin)
  agora capsule-lab run DIRECTORY PLAN [--serial] [--barrier]  experimental fixed local data fixture only
  agora data-relay-lab run DIRECTORY PLAN  experimental host-neutral data-only cooperative relay
  agora --version
  agora verify-install [manifest-sha256]  verify installed package and optional trusted digest

Before --check: --platform HOST (required), --model ID, --effort LEVEL, --artifact FILE (repeat), --protect FILE (repeat),
--protect-external ABS_FILE (repeat), --host-journal ABS_PRIVATE_DIR (POSIX single-output external handoff), --interrupt-policy stop-on-unknown|retry-repeatable,\n--review-protocol scoped-v2|rc1-compat (default scoped-v2), --inline-review-text true|false,\n--max-sessions N, --profile standard|deep|persistent|ultra|research, --budget USD (default $1 estimated reservation; not a billing cap).
Everything after --check is the exact executable and its arguments. Choose trusted, deterministic checks.
Use a disposable worktree or real sandbox. A file integrity check is not an OS permission boundary.`;
const info = {schemaVersion:1,name:pkg.name,version:pkg.version,node:pkg.engines.node,
  hosts,requiresOtherHosts:false,quickGoalMode:'independent',freshVerifier:true,reviewProtocolDefault:'scoped-v2',
  skillCommand:'agora skill',
  commands:['skill','init','run','start','status','inspect','report','pause','resume','stop','archive','doctor','providers','models','info','legacy','verify-install','host-launch','host-return','capsule-lab','data-relay-lab'],
  extractions:{success:'status === "complete" and verification.mode === "independent" for strict goals',financial:'budgetUsd is a reservation estimate, not an enforceable provider spending cap'},
  protocol:{external:'AGORA_WORKER: absolute trusted executable, stdin JSON request, stdout JSON result; diagnostics go to stderr'}};
function relPath(v){
  if (!v||/[\x00-\x1f:]/u.test(v)||path.isAbsolute(v)||path.win32.isAbsolute(v)||v.split(/[\\/]/).some(x=>x==='..'||x===''||x==='.')||v.split(/[\\/]/).some(x=>x==='.agora'||x==='.agora-history'||x==='.git')||v==='agora.json') throw Error('Expected a workspace-relative file, not a runtime or parent path: '+v);
  return v.replaceAll('\\','/');
}
function quick(goal,tail) {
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
    if(!['--platform','--profile','--budget','--model','--effort','--interrupt-policy','--review-protocol','--inline-review-text','--host-journal','--max-sessions'].includes(flag)||Object.hasOwn(opts,flag)) throw Error('Unknown or repeated option: '+flag);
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
function validHost(host) { if (!hosts.includes(host)) throw Error('Unknown platform: '+host);return host; }
export async function main(args,base) {
  const [cmd,...rest]=args;
  if(process.env.AGORA_WORKER_CONTEXT==='1' && ['init','run','start','resume','stop','pause','archive','legacy','host-launch','host-return','capsule-lab','data-relay-lab'].includes(cmd)) throw Error('Nested AGORA orchestration is disabled inside worker sessions.');
  if(cmd==='data-relay-lab'){const lab=await import('./data-relay-lab/relay.mjs');await lab.main(rest);return;}
  if(cmd==='capsule-lab'){const lab=await import('./capsule-lab/capsules.mjs');await lab.main(rest);return;}
  if(!cmd||['help','-h','--help'].includes(cmd)) {console.log(help);return;}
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
    if(!fs.existsSync(path.join(dir,'.agora'))&&fs.existsSync(config)){
      const spec=JSON.parse(fs.readFileSync(config,'utf8'));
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
    const spec=quick(rest[0],rest.slice(1));
    if(fs.existsSync('.agora')) throw Error('Existing AGORA state. Use status/resume, not a second job.');
    fs.writeFileSync('agora.json',JSON.stringify(spec,null,2)+'\n',{flag:'wx',mode:0o600});
    if(cmd==='init'){console.log(JSON.stringify({schemaVersion:1,status:'planned',plan:'agora.json',platform:spec.platform,verification:'independent',reviewProtocol:spec.verification.reviewProtocol,maxSessions:spec.limits.maxSessions}));return;}
    // Delegate signal handling/status and error codes to the exact installed engine.
    process.argv=[process.argv[0],process.argv[1],'start','.'];
  } else if(cmd==='legacy') {
    if(!['run','init'].includes(rest[0])) throw Error('Usage: agora legacy run|init ...');
    console.error('Legacy single-check mode: do not treat completion as independent verification.');
    process.argv=[process.argv[0],process.argv[1],...rest];
  }
  await import(new URL('agora.mjs',base));
}
