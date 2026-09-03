const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

async function testTickers() {
    const tickers = {
        equity: 'VWCE.MI',
        smallcap: 'ZPRV.MI',
        bond: 'AGGH.MI',
        overnight: 'XEON.MI',
        gold: 'SGLN.MI'
    };

    console.log("Testing tickers...");
    for (const [name, ticker] of Object.entries(tickers)) {
        try {
            console.log(`Checking ${name}: ${ticker}...`);
            const quote = await yahooFinance.quote(ticker);
            console.log(`  Price: ${quote?.regularMarketPrice}`);
        } catch (e) {
            console.error(`  Error for ${ticker}: ${e.message}`);
        }
    }
}

testTickers();
