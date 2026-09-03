import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

# Write to scratch/temp_check.mjs
with open('scratch/temp_check.mjs', 'w', encoding='utf-8') as f:
    f.write(text)

print("Wrote scratch/temp_check.mjs")
