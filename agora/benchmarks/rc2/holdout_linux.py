#!/usr/bin/env python3
"""Optional Linux runner for a previously reviewed, frozen standalone Node solver, with no network.
Needs bubblewrap, libseccomp, Node 20+, unprivileged namespaces; fails closed if unavailable.
The oracle runs separately outside the worker sandbox, never imports worker code."""
import ctypes as C, ctypes.util, hashlib, json, os, pathlib, resource, shutil, subprocess, sys, tempfile, time

def must(cmd,**kw):
 return subprocess.run(cmd,check=True,timeout=12,capture_output=True,text=True,**kw)
def holdout(solver,seeds,approved_sha):
 node=shutil.which('node'); wrap=shutil.which('bwrap');sc=C.CDLL(ctypes.util.find_library('seccomp') or 'libseccomp.so.2')
 sc.seccomp_init.argtypes=[C.c_uint32];sc.seccomp_init.restype=C.c_void_p
 sc.seccomp_syscall_resolve_name.argtypes=[C.c_char_p];sc.seccomp_syscall_resolve_name.restype=C.c_int
 sc.seccomp_rule_add.argtypes=[C.c_void_p,C.c_uint32,C.c_int,C.c_uint]
 sc.seccomp_export_bpf.argtypes=[C.c_void_p,C.c_int];sc.seccomp_release.argtypes=[C.c_void_p]
 if not all((node,wrap)):raise RuntimeError('requires Node and bwrap')
 frozen=solver.read_bytes();sha=hashlib.sha256(frozen).hexdigest()
 if sha!=approved_sha:raise RuntimeError('reviewed solver hash differs; refusing to run')
 bench=pathlib.Path(__file__).resolve().with_name('schedule.mjs')
 # Prepare all isolation before launching any candidate code.
 filt=sc.seccomp_init(0x7fff0000); assert filt
 try:
  for name in [b'socket',b'socketpair',b'connect',b'bind',b'listen',b'accept',b'accept4',b'sendto',b'sendmsg',b'sendmmsg',b'recvfrom',b'recvmsg',b'recvmmsg',b'io_uring_setup',b'ptrace',b'process_vm_readv',b'process_vm_writev']:
   n=sc.seccomp_syscall_resolve_name(name)
   if n>=0 and sc.seccomp_rule_add(filt,0x00050001,n,0)!=0:raise RuntimeError('seccomp rule failed')
  with tempfile.TemporaryFile() as pf:
   if sc.seccomp_export_bpf(filt,pf.fileno())!=0:raise RuntimeError('seccomp export failed')
   scores=[]
   for seed in seeds:
    with tempfile.TemporaryDirectory(prefix='agora-holdout-') as temp:
     job=pathlib.Path(temp);must([node,str(bench),'fixture',str(seed),temp]);(job/'solve.mjs').write_bytes(frozen);(job/'result.json').touch()
     opts=[wrap,'--die-with-parent','--new-session','--unshare-all','--share-net','--clearenv','--setenv','HOME','/tmp','--setenv','LANG','C','--tmpfs','/tmp','--dev','/dev','--proc','/proc','--dir','/bin','--ro-bind',node,'/bin/node','--dir','/job']
     for lib in ['/lib','/lib64','/usr/lib']:
      if os.path.isdir(lib):opts+=['--ro-bind',lib,lib]
     for name in ['input.json','solve.mjs']:opts+=['--ro-bind',str(job/name),'/job/'+name]
     opts+=['--bind',str(job/'result.json'),'/job/result.json','--chdir','/job','--seccomp',str(pf.fileno()),'--','/bin/node','--permission','--allow-fs-read=/job','--allow-fs-write=/job/result.json','/job/solve.mjs','/job/input.json','/job/result.json']
     def limits():
      resource.setrlimit(resource.RLIMIT_CPU,(6,7));resource.setrlimit(resource.RLIMIT_FSIZE,(1024*1024,1024*1024));resource.setrlimit(resource.RLIMIT_CORE,(0,0))
     pf.seek(0);begin=time.monotonic()
     try:must(opts,pass_fds=[pf.fileno()],preexec_fn=limits)
     except subprocess.CalledProcessError as e: raise RuntimeError('isolated run failed (no less-safe fallback): '+e.stderr[:800]) from e
     duration=time.monotonic()-begin
     (job/'result.json').rename(job/'schedule.json')
     result=json.loads(must([node,str(bench),'check','solver',str(seed),temp]).stdout)
     if result.get('pass') is not True:raise RuntimeError('trusted exhaustive oracle did not pass')
     must([sys.executable,str(bench.with_name('second_oracle.py')),str(job/'input.json'),str(job/'schedule.json')])
     scores.append({'seed':seed,'matched':True,'elapsedMs':round(duration*1000)})
   return {'case':'rc2-two-stage-scheduler','solverSha256':sha,'runs':scores,'score':str(len(scores))+'/'+str(len(seeds)),'timing':'sandbox startup + solver; not model or human time','isolation':'minimal mount namespace; workload has only fixture, solver and output; seccomp denies socket creation/network syscalls; Node filesystem permission allowlist'}
 finally:sc.seccomp_release(filt)
if __name__=='__main__':
 if len(sys.argv)!=4:raise SystemExit('usage: python3 holdout_linux.py /path/to/reviewed/solve.mjs approvedSHA256 /path/to/private-seeds.json')
 seeds=json.loads(pathlib.Path(sys.argv[3]).read_text())
 if not isinstance(seeds,list) or len(seeds)!=18 or not all(type(s) is int and 0<=s<2**32 for s in seeds) or len(set(seeds))!=len(seeds):raise SystemExit('expected 18 distinct uint32 seeds')
 print(json.dumps(holdout(pathlib.Path(sys.argv[1]),seeds,sys.argv[2]),indent=2))
