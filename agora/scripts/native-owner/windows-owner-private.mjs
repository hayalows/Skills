// Fixed read-only Windows owner-cooperative root/ACL check. No network,
// no profile/config changes, execution-policy bypass, or file-content reads.
// Not an independent OS isolation or same-user hostile-race guarantee.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const SOURCE = String.raw`
$ErrorActionPreference='Stop'
$failureStage='REQUEST'
try {
  $request = ConvertFrom-Json -InputObject $env:AGORA_COOPERATIVE_ACL_INPUT
  $failureStage='IDENTITY'
  $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User.Value
  $allowed=@($sid,'S-1-5-18','S-1-5-32-544')
  function Item([string]$p) {
    $item=Get-Item -LiteralPath $p -Force
    if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'reparse' }
    return $item
  }
  function Rules([string]$p,[bool]$protected) {
    $a=Get-Acl -LiteralPath $p
    if ($a.GetOwner([Security.Principal.SecurityIdentifier]).Value -cne $sid -or ($protected -and -not $a.AreAccessRulesProtected)) {throw 'owner'}
    $full=$false
    foreach ($r in $a.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])) {
      if ($r.AccessControlType -ne [Security.AccessControl.AccessControlType]::Allow -or $r.IdentityReference.Value -notin $allowed) {throw 'acl'}
      if ($r.IdentityReference.Value -ceq $sid -and ($r.PropagationFlags -band [Security.AccessControl.PropagationFlags]::InheritOnly) -eq 0 -and ($r.FileSystemRights -band [Security.AccessControl.FileSystemRights]::FullControl) -eq [Security.AccessControl.FileSystemRights]::FullControl) {$full=$true}
    }
    if (-not $full) {throw 'full-control'}
  }
  $failureStage='REQUEST'
  $groups=@($request.groups)
  if ($groups.Count -lt 1 -or $groups.Count -gt 2) {throw 'bounded groups'}
  foreach ($group in $groups) {
    $failureStage='ROOT_METADATA'
    $root = [IO.Path]::GetFullPath([string]$group.root)
    if ($root -cne [string]$group.root -or $root -notmatch '^[A-Za-z]:\\') { throw 'root' }
    $failureStage='ROOT_VOLUME'
    $drive = [IO.DriveInfo]::new([IO.Path]::GetPathRoot($root))
    if ($drive.DriveType -ne [IO.DriveType]::Fixed -or $drive.DriveFormat -ne 'NTFS') { throw 'filesystem' }
    if (@($group.files).Count -gt 8) {throw 'bounded current objects'}
    $failureStage='ROOT_METADATA'
    $cur=Item $root
    if (-not $cur.PSIsContainer) {throw 'not-directory'}
    while ($null -ne $cur) {
      if (($cur.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {throw 'ancestor-reparse'}
      $cur=$cur.Parent
      if ($null -ne $cur) {$cur=Item $cur.FullName}
    }
    $failureStage='ROOT_ACL'
    Rules $root $true
    foreach ($p in $group.files) {
      $failureStage='MEMBER_METADATA'
      $p=[string]$p
      if ([IO.Path]::GetDirectoryName($p) -cne $root) {throw 'not-direct-child'}
      $f=Item $p
      if ($f.PSIsContainer) {throw 'not-file'}
      $failureStage='MEMBER_ACL'
      Rules $p $false
    }
  }
  [Console]::Out.Write('OWNER_PRIVATE_NTFS_READBACK')
} catch { [Console]::Out.Write('HOLD:'+ $failureStage); exit 1 }
`;
// Pure bounded encoding: only literal paths, never content or commands.
// Files of separate roots never share an ACL decision. Case aliases,
// alternate streams and device/noncanonical paths are not requests.
const win=path.win32;
const ordinaryRoot=p=>typeof p==='string'&&/^[A-Za-z]:\\/.test(p)&&p.length<=16384&&!p.slice(2).includes(':')&&!/[\u0000-\u001f]/.test(p)&&win.normalize(p)===p&&win.dirname(p)!==p&&!p.endsWith('\\');
export function encodeWindowsAclSample(groups){
 if(!Array.isArray(groups)||groups.length<1||groups.length>2)return null;
 const seen=new Set(),literals=[];
 for(const g of groups){
  if(!g||!ordinaryRoot(g.root)||seen.has(g.root.toLowerCase())||!Array.isArray(g.files)||g.files.length>8)return null;
  seen.add(g.root.toLowerCase());const members=new Set();
  for(const p of g.files){
   if(!ordinaryRoot(p)||win.dirname(p)!==g.root||members.has(p.toLowerCase()))return null;
   members.add(p.toLowerCase());
  }
  literals.push({root:g.root,files:[...g.files]});
 }
 const raw=JSON.stringify({groups:literals});return raw.length<=24576?raw:null;
}
// Only finite allowlisted diagnostic enums escape the subprocess boundary.
// Do not return PowerShell output, paths, SIDs, stack traces or messages.
const declinedStages=new Map(['REQUEST','IDENTITY','ROOT_METADATA','ROOT_VOLUME','ROOT_ACL','MEMBER_METADATA','MEMBER_ACL'].map(s=>['HOLD:'+s,'HELPER_'+s]));
export function classifyWindowsAclSampleResult(r){
 if(r?.error?.code==='ETIMEDOUT')return 'HELPER_TIMEOUT';
 if(!r||r.error)return 'HELPER_START_OR_IO_FAILURE';
 if(r.signal!==null)return 'HELPER_INTERRUPTED';
 if(r.status===0&&r.stdout==='OWNER_PRIVATE_NTFS_READBACK'&&r.stderr==='')return 'PASS';
 if(r.status===1&&r.stderr==='')return declinedStages.get(r.stdout)??'HELPER_UNCONFIRMED';
 return 'HELPER_UNCONFIRMED';
}
export function boundedElapsedMs(start){
 const n=(process.hrtime.bigint()-start)/1000000n;
 return Number(n<0n?0n:n>4294967295n?4294967295n:n);
}
export function verifyWindowsOwnerPrivate(root,files){return verifyWindowsOwnerPrivateBatch([{root,files}]);}
export function verifyWindowsOwnerPrivateBatch(groups){return sampleWindowsOwnerPrivateBatch(groups).cause==='PASS';}
// One invocation per selected R2 checkpoint, including failure. No retry,
// no generated execution command, no timeout adjustment. The diagnostic is
// a local observation only; sole authority remains exactly old sentinel.
export function sampleWindowsOwnerPrivateBatch(groups){
 const start=process.hrtime.bigint();let samples=0;
 const report=cause=>({cause,samples,elapsedMs:boundedElapsedMs(start)});
 if(process.platform!=='win32')return report('UNSUPPORTED_PLATFORM');
 const input=encodeWindowsAclSample(groups);if(input===null)return report('REQUEST_REFUSED');
 const sys=process.env.SystemRoot;if(typeof sys!=='string'||!/^[A-Za-z]:\\[^\\]+$/.test(sys))return report('HELPER_PATH_UNCONFIRMED');
 const exe=path.join(sys,'System32','WindowsPowerShell','v1.0','powershell.exe');
 try{
  if(!fs.statSync(exe).isFile()||fs.realpathSync.native(exe).toLowerCase()!==exe.toLowerCase())return report('HELPER_PATH_UNCONFIRMED');
  samples=1;
  const r=spawnSync(exe,['-NoProfile','-NonInteractive','-Command',SOURCE],{env:{...process.env,AGORA_COOPERATIVE_ACL_INPUT:input},windowsHide:true,timeout:15000,maxBuffer:4096,encoding:'utf8'});
  return report(classifyWindowsAclSampleResult(r));
 }catch{return report(samples?'HELPER_START_OR_IO_FAILURE':'HELPER_PATH_UNCONFIRMED')}
}
