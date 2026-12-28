from pathlib import Path
import sys
d=Path('/tmp/agora2-comparison')
src=(d/'run.py').read_text().replace("cases=['clean','after_boundary_error','persistent_boundary_error','unavailable_reviewer','shared_blind_spot','worker_cut_repeatable','worker_cut_unknown','review_cut']","cases=['clean']").replace("copy2(src/'check.py'","copy2(src/'contract.py'").replace('reading strictly exceeds 8 C','reading is at least 8 C').replace('reading strictly >8','reading >=8').replace('s.value>8 order','s.value>=8 order').replace("(src/'protocol.md')","Path('/tmp/agora2-cross-review/revision-protocol.md')")
assert "cases=['clean']" in src and 's.value>=8 order' in src and 'reading is at least 8 C' in src
exec(compile(src,str(d/'run.py'),'exec'),{'__file__':str(d/'run.py'),'__name__':'__main__'})
