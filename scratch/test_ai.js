require('dotenv').config();

async function testGemini() {
    const key = process.env.GEMINI_API_KEY;
    const model = "gemini-2.0-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`;

    console.log(`[TEST] Provando modello: ${model}...`);
    
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: "Ciao, rispondi 'OK' se mi senti." }] }]
            })
        });

        const data = await response.json();

        if (response.ok) {
            console.log("[SUCCESS] Gemini risponde correttamente!");
            console.log("Risposta:", data.candidates[0].content.parts[0].text);
        } else {
            console.error("[ERROR] Status:", response.status);
            console.error("Dati:", JSON.stringify(data, null, 2));
        }
    } catch (error) {
        console.error("[ERROR] Errore Fetch:", error.message);
    }
}

testGemini();
