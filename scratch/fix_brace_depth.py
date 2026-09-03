import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

text = text.rstrip() + "\n});\n"

with open('public/app.js', 'w', encoding='utf-8') as f:
    f.write(text)

print("Appended closing }); to app.js")
