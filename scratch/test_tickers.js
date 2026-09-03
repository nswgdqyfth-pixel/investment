const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance();

async function test() {
    try {
        console.log("Testing VWCE.MI...");
        const q1 = await yahooFinance.quote('VWCE.MI');
        console.log("VWCE.MI Price:", q1.regularMarketPrice);

        console.log("Testing AGGH.MI...");
        const q2 = await yahooFinance.quote('AGGH.MI');
        console.log("AGGH.MI Price:", q2.regularMarketPrice);

        console.log("Testing SGLN.MI...");
        const q3 = await yahooFinance.quote('SGLN.MI');
        console.log("SGLN.MI Price:", q3.regularMarketPrice);
    } catch (e) {
        console.error("Error:", e.message);
    }
}

test();
