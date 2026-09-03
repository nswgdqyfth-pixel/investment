import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('public/bankEngine.js', 'r', encoding='utf-8') as f:
    text = f.read()

pos = text.find('getWallets')
if pos != -1:
    print(text[pos:pos+500])
else:
    print("getWallets NOT found in bankEngine.js!")
