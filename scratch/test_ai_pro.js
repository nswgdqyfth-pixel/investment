require('dotenv').config();

async function testModel(modelName) {
    const key = process.env.GEMINI_API_KEY;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${key}`;

    console.log(`[TEST] Provando modello: ${modelName}...`);
    
    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [{ parts: [{ text: "Rispondi solo con la parola 'FUNZIONA'." }] }]
            })
        });

        const data = await response.json();

        if (response.ok) {
            console.log(`[SUCCESS] ${modelName} risponde correttamente!`);
            console.log("Risposta:", data.candidates[0].content.parts[0].text);
        } else {
            console.error(`[ERROR] ${modelName} Status:`, response.status);
            console.error("Dettaglio:", data.error?.message || "Errore sconosciuto");
        }
    } catch (error) {
        console.error(`[ERROR] Errore Fetch per ${modelName}:`, error.message);
    }
}

async function runAll() {
    await testModel("gemini-1.5-flash-latest");
}

runAll();
