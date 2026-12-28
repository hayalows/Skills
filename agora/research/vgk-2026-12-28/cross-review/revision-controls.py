from pathlib import Path
import sys
base=Path('/tmp/agora2-cross-review'); mode=sys.argv.pop(1);assert mode in ('checker_only','aligned')
d=Path('/tmp/agora2-comparison'); control=base/'aligned-check.py'; control.write_text((d/'contract.py').read_text().replace('next(iter(values))>8','next(iter(values))>=8'))
actor=base/'aligned-actor.py';actor.write_text((d/'actor.py').read_text().replace('else temp>8','else temp>=8').replace('else t>8','else t>=8'));actor.chmod(0o700)
src=(base/'revision.py').read_text().split('exec(compile')[0]
exec(src)  # generates frozen base harness with revised user objective and independently revised SQL ground truth
src=src.replace("copy2(src/'contract.py'","copy2(Path('/tmp/agora2-cross-review/aligned-check.py')").replace("'/tmp/agora2-cross-review/revision-protocol.md'","'/tmp/agora2-cross-review/revision-controls.md'")
if mode=='aligned':src=src.replace("str(src/'actor.py')","'/tmp/agora2-cross-review/aligned-actor.py'")
exec(compile(src,str(d/'run.py'),'exec'),{'__file__':str(d/'run.py'),'__name__':'__main__'})
