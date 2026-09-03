import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

import re
matches = [m.start() for m in re.finditer('renderSmartAdvisorEngine', text)]
print(f"Found {len(matches)} occurrences of renderSmartAdvisorEngine:")
for pos in matches:
    start = max(0, pos - 100)
    end = min(len(text), pos + 100)
    print("--- MATCH ---")
    print(text[start:end])
