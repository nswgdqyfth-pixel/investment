import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('server.js', 'r', encoding='utf-8') as f:
    text = f.read()

import re
matches = [m.start() for m in re.finditer(r'listen', text)]
for pos in matches:
    print(text[max(0, pos-50):min(len(text), pos+100)])
