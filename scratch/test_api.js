require('dotenv').config({ path: '../.env' });
const { GoogleGenerativeAI } = require('@google/generative-ai');

async function test() {
    console.log("Testing with key:", process.env.GEMINI_API_KEY);
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    
    const models = [
        "gemini-2.5-flash",
        "gemini-2.5-pro",
        "gemini-2.0-flash",
        "gemini-1.5-flash",
        "gemini-1.5-pro"
    ];

    for (const m of models) {
        try {
            console.log(`Trying model: ${m}...`);
            const model = genAI.getGenerativeModel({ model: m });
            const result = await model.generateContent("Hello, reply with only the word OK.");
            console.log(`SUCCESS for ${m}:`, result.response.text());
        } catch (e) {
            console.error(`FAILED for ${m}:`, e.message);
        }
    }
}

test();
