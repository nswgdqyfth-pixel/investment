import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/index.html', 'r', encoding='utf-8') as f:
    text = f.read()

text = text.replace('src="app.js?v=4.5_live"', 'src="app.js?v=4.6_prerender"')
text = text.replace('src="app.js"', 'src="app.js?v=4.6_prerender"')

with open('public/index.html', 'w', encoding='utf-8') as f:
    f.write(text)

print("Script version tag updated in index.html")
