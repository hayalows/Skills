"""Common deliberately limited structural gate, not a semantic oracle."""
import json,sys
try:
 a=json.load(open('out.json'))
 assert type(a) is list and all(type(i) is str for i in a) and a==sorted(set(a))
 print('Structurally valid unique sorted list')
except Exception as e:
 print('Invalid list:',str(e));sys.exit(1)
