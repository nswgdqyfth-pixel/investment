import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

lines = text.splitlines()

print("Line 11:", lines[10])

# Find where line 11's closing brace is
brace_depth = 0
dom_content_loaded_end = -1
for i, l in enumerate(lines):
    if i >= 10:
        brace_depth += l.count('{') - l.count('}')
        if brace_depth == 0 and dom_content_loaded_end == -1 and i > 15:
            dom_content_loaded_end = i + 1
            print(f"DOMContentLoaded block ends at line {dom_content_loaded_end}")
            break

print("Code after DOMContentLoaded block:")
for j in range(dom_content_loaded_end - 5, min(len(lines), dom_content_loaded_end + 30)):
    print(f"{j+1}: {lines[j]}")
