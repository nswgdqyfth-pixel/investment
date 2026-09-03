import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/index.html', 'r', encoding='utf-8') as f:
    html = f.read()

with open('public/app.js', 'r', encoding='utf-8') as f:
    js = f.read()

import re
print("--- In index.html ---")
for m in re.finditer('btn-refresh-advisor', html):
    start = max(0, m.start() - 50)
    end = min(len(html), m.start() + 100)
    print(html[start:end])

print("\n--- In app.js ---")
for m in re.finditer('btn-refresh-advisor', js):
    start = max(0, m.start() - 50)
    end = min(len(js), m.start() + 150)
    print(js[start:end])
