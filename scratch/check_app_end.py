import sys

with open('public/app.js', 'r', encoding='utf-8') as f:
    code = f.read()

print("File length:", len(code))
print("Checking for obvious syntax errors...")

# Let's inspect where renderSmartAdvisorEngine, renderMarketEtfsView, and DOMContentLoaded listeners are in app.js
lines = code.splitlines()

for i, l in enumerate(lines[-250:]):
    print(f"{len(lines)-250+i+1}: {l}")
