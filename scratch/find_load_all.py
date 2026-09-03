import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

import re
matches = [m.start() for m in re.finditer(r'loadAllData', text)]
print(f"Found {len(matches)} occurrences of loadAllData:")
for pos in matches:
    print("--- MATCH ---")
    print(text[max(0, pos-50):min(len(text), pos+300)])
