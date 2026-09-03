import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

lines = text.splitlines()
pos = -1
for i, l in enumerate(lines):
    if 'setupAdvisorListeners' in l:
        print(f"Line {i+1}: {l}")
        for j in range(max(0, i-5), min(len(lines), i+25)):
            print(f"  {j+1}: {lines[j]}")
