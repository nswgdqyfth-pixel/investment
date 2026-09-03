import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

import re
print("--- ALL OCCURRENCES OF renderMarketEtfsView ---")
for m in re.finditer('renderMarketEtfsView', text):
    start = max(0, m.start() - 100)
    end = min(len(text), m.start() + 100)
    print("--- MATCH ---")
    print(text[start:end])

print("\n--- ALL OCCURRENCES OF renderSmartAdvisorEngine ---")
for m in re.finditer('renderSmartAdvisorEngine', text):
    start = max(0, m.start() - 100)
    end = min(len(text), m.start() + 100)
    print("--- MATCH ---")
    print(text[start:end])
