const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });

async function searchIsin(isin, fallbackTicker) {
    try {
        const search = await yahooFinance.search(isin);
        if (!search || !search.quotes || search.quotes.length === 0) {
            console.log(`No results for ${isin}`);
            return fallbackTicker;
        }
        
        console.log(`\nResults for ${isin}:`);
        search.quotes.forEach(q => console.log(` - Symbol: ${q.symbol}, Exchange: ${q.exchange}, Longname: ${q.longname}`));

        // Prioritizza scambi Europei (Milano, Germania, Xetra, Parigi)
        const euroExchanges = ['MIL', 'GER', 'STU', 'FRA', 'XET', 'PAR', 'AMS', 'BER'];
        const bestMatch = search.quotes.find(q => {
            const s = q.symbol || "";
            const e = q.exchange || "";
            return s.endsWith('.MI') || s.endsWith('.DE') || euroExchanges.includes(e);
        }) || search.quotes.find(q => (q.symbol || "").includes('.')) || search.quotes[0];
        
        console.log(`SELECTED -> Ticker: ${bestMatch.symbol} (Exch: ${bestMatch.exchange})`);
        return bestMatch ? bestMatch.symbol : fallbackTicker;
    } catch (e) { 
        console.error(e);
        return fallbackTicker; 
    }
}

async function test() {
    await searchIsin('IE00BK5BQT80', 'VWCE.MI'); // Equity
    await searchIsin('IE00BDBRDM35', 'AGGH.MI'); // Bond
    await searchIsin('IE00B4ND3602', 'SGLN.MI'); // Gold
}

test();
