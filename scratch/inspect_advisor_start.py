import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

lines = text.splitlines()
pos = -1
for i, l in enumerate(lines):
    if 'function renderSmartAdvisorEngine()' in l:
        pos = i
        break

if pos != -1:
    for j in range(pos, min(len(lines), pos + 30)):
        print(f"{j+1}: {lines[j]}")
