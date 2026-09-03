import re

with open('server.js', 'r', encoding='utf-8') as f:
    server_text = f.read()

print("--- Server Functions ---")
funcs = re.findall(r'async function \w+\([^)]*\)|function \w+\([^)]*\)', server_text)
for fn in funcs:
    print(fn)

with open('public/app.js', 'r', encoding='utf-8') as f:
    app_text = f.read()

print("\n--- App.js Functions with 'trend' or 'market' or 'etf' ---")
app_funcs = re.findall(r'(?:function|const|let|async function)\s+([a-zA-Z0-9_]+)\s*=\s*(?:async\s*)?\([^)]*\)|function\s+([a-zA-Z0-9_]+)', app_text)
for f1, f2 in app_funcs:
    fname = f1 or f2
    if any(k in fname.lower() for k in ['trend', 'market', 'etf', 'borsa', 'chart', 'tab', 'nav']):
        print(fname)
