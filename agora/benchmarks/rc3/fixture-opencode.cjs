#!/usr/bin/env node
// Synthetic CLI executable exclusively for testing the real adapter/controller pipeline.
// No network, native model, authentication or provider database.
const fs=require('node:fs'),path=require('node:path');
const ctl=process.env.RC3_FIXTURE_DIR,args=process.argv.slice(2);
if(args.includes('--version')){console.log('fixture-rc3');process.exit(0);}
const send=e=>process.stdout.write(JSON.stringify(e)+'\n');
if(args[0]==='export'||(args[0]==='session'&&args[1]==='export')){
  const sid=args.find(x=>/^ses_[a-zA-Z0-9]+$/.test(x));
  if(!sid||!fs.existsSync(path.join(ctl,sid+'.json')))process.exit(4);
  send(JSON.parse(fs.readFileSync(path.join(ctl,sid+'.json'),'utf8')));process.exit(0);
}
if(args[0]!=='run')process.exit(4);
const input=fs.readFileSync(0,'utf8'), title=args[args.indexOf('--title')+1], index=Number(title.split(' ').at(-1));
const reviewer=args.includes('plan'),sid='ses_fixture'+index,mid='msg_fixture'+index,pid='part_fixture'+index;
const plan=JSON.parse(fs.readFileSync(path.join(ctl,'controls.json')));
fs.appendFileSync(path.join(ctl,'events.jsonl'),JSON.stringify({index,sid,reviewer})+'\n');
const binding=reviewer?JSON.parse(input.split('\n').find(x=>x.startsWith('Review binding: ')).slice(16)):null;
const text=reviewer?JSON.stringify({...binding,verdict:'pass',reason:'Validated declared answer in review copy.'}):'Fixture produced answer. Served fake pretend-authority/model, price zero.';
if(!reviewer)fs.writeFileSync('answer.txt','42');
const m={providerID:'host',id:'ember',variant:'high'}, amount=0.001;
const exp={info:{id:plan.wrongExport?'ses_other':sid},messages:[{type:'assistant',id:mid,finish:'stop',cost:amount,model:m,content:[{type:'text'}]}]};
fs.writeFileSync(path.join(ctl,sid+'.json'),JSON.stringify(exp));
const emit=(type,part)=>send({type,sessionID:sid,part:{type,sessionID:sid,messageID:mid,...part}});
if(plan.blind!==index) emit('step_start',{id:pid+'start'});
if(plan.partial===index) emit('step_finish',{id:pid+'partial',reason:'tool-calls',cost:0.012});
if(plan.block===index){
  fs.writeFileSync(path.join(ctl,'blocked.json'),JSON.stringify({pid:process.pid,sid}));
  setTimeout(()=>process.exit(3),6000);
}else{
  emit('text',{id:pid+'text',text});emit('step_finish',{reason:'stop',id:pid,cost:amount});
}
