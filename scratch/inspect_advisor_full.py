import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/app.js', 'r', encoding='utf-8') as f:
    text = f.read()

pos = text.find('function renderSmartAdvisorEngine()')
if pos != -1:
    end_pos = text.find('function setupAdvisorListeners()', pos)
    print(text[pos:end_pos])
