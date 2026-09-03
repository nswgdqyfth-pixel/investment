import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

import re
matches = [m.start() for m in re.finditer('/api/v2/portfolio', text)]
print(f"Found {len(matches)} occurrences of /api/v2/portfolio:")
for pos in matches:
    start = max(0, pos - 100)
    end = min(len(text), pos + 300)
    print("--- MATCH ---")
    print(text[start:end])
