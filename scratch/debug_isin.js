const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance();

async function test() {
    const tickers = ["VWCE.MI", "AGGH.MI", "SGLN.MI"];
    for (const t of tickers) {
        console.log(`--- Quoting ${t} ---`);
        try {
            const quote = await yahooFinance.quote(t);
            console.log(`${t}: ${quote.regularMarketPrice} ${quote.currency}`);
        } catch (e) {
            console.error(e);
        }
    }
}

test();
