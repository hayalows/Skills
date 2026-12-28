"""Select original or second fixture and swap only the checking file. No dataset or actor data is mutated."""
import sys
from pathlib import Path
d=Path(__file__).resolve().parent
if len(sys.argv)<4 or sys.argv[1] not in ('original-strong','second-weak'):sys.exit('usage: python3 crossover.py {original-strong,second-weak} CLI NEW_OUT')
pair=sys.argv.pop(1)
if pair=='original-strong':s=(d/'run.py').read_text().replace("copy2(src/'check.py'","copy2(src/'contract.py'").replace("src/'protocol.md'","src/'crossover-protocol.md'")
else:s=(d/'followon.py').read_text().replace("copy2(src/'contract.py'","copy2(src/'check.py'").replace("src/'followon-protocol.md'","src/'crossover-protocol.md'")
exec(compile(s,str(d/'crossover.py'),'exec'))
