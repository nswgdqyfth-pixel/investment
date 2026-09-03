import sys

code = '''
const jsdom = require("jsdom");
const { JSDOM } = jsdom;
const fs = require("fs");

const appCode = fs.readFileSync("public/app.js", "utf8");

try {
    const dom = new JSDOM(`<!DOCTYPE html><html><body></body></html>`, { runScripts: "dangerously" });
    const window = dom.window;
    
    // Test parsing app.js in jsdom VM
    const script = new window.Function(appCode);
    console.log("App.js parsed successfully as Function!");
} catch (e) {
    console.error("JSDOM Parse Error:", e);
}
'''

with open('scratch/test_jsdom.js', 'w', encoding='utf-8') as f:
    f.write(code)

print("Wrote scratch/test_jsdom.js")
