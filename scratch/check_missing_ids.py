import re, sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/index.html', 'r', encoding='utf-8') as f:
    html = f.read()

with open('public/app.js', 'r', encoding='utf-8') as f:
    app_js = f.read()

# Find all getElementById in app.js
ids_in_js = re.findall(r'document\.getElementById\([\'\"]([^\'\"]+)[\'\"]\)', app_js)
unique_ids = sorted(list(set(ids_in_js)))

print("--- Checking getElementById in index.html ---")
missing_ids = []
for el_id in unique_ids:
    if f'id="{el_id}"' not in html and f"id='{el_id}'" not in html:
        missing_ids.append(el_id)

print(f"Total IDs checked: {len(unique_ids)}")
print(f"Missing IDs in index.html ({len(missing_ids)}):")
for m in missing_ids:
    print(" -", m)
