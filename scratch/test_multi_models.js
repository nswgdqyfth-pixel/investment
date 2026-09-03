require('dotenv').config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

async function testAll() {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const models = ["gemini-1.5-flash", "gemini-1.5-pro", "gemini-2.0-flash", "gemini-flash-latest"];
    
    for (const m of models) {
        try {
            console.log(`Provando ${m}...`);
            const model = genAI.getGenerativeModel({ model: m });
            const result = await model.generateContent("Ciao, rispondi con una parola.");
            console.log(`Risposta da ${m}:`, result.response.text());
            return;
        } catch (e) {
            console.log(`Fallito ${m}:`, e.message);
        }
    }
}

testAll();
