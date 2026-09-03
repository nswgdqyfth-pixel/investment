import sys
sys.stdout.reconfigure(encoding='utf-8')

with open('server.js', 'r', encoding='utf-8') as f:
    text = f.read()

# Update initial marketData object in server.js to include market ISIN default prices
old_isin_prices_block = """  isinPrices: {
    'IE00BK5BQT80': 166.28,
    'IE00BMVB5R75': 43.82,
    'IE00B4L5Y983': 103.50,
    'IE00BDBRDM35': 4.8875,
    'IE00B4ND3602': 76.53,
    'IE00BF4RFH31': 9.16,
    'LU0290358497': 149.9881
  },"""

new_isin_prices_block = """  isinPrices: {
    'IE00BK5BQT80': 166.28,
    'IE00BMVB5R75': 43.82,
    'IE00B4L5Y983': 103.50,
    'IE00BDBRDM35': 4.8875,
    'IE00B4ND3602': 76.53,
    'IE00BF4RFH31': 9.16,
    'LU0290358497': 149.9881,
    'IE00B5BMR087': 582.40,
    'IE00B53SZ296': 1045.20,
    'LU0292107645': 54.30,
    'LU0380865021': 52.10,
    'IE00BHZR8562': 38.70,
    'IE00B66F4759': 98.50,
    'JE00B1VS3333': 26.40,
    'IE00BMC38744': 42.80
  },"""

if old_isin_prices_block in text:
    text = text.replace(old_isin_prices_block, new_isin_prices_block)
    print("Updated initial marketData isinPrices")

# Update knownIsins map in refresh-market
old_known = """                const knownIsins = {
                    'IE00BK5BQT80': 'VWCE.MI', // Vanguard FTSE All-World
                    'IE00B4L5Y983': 'SWDA.MI', // iShares Core MSCI World
                    'IE00BMVB5R75': 'VNGA80.MI', // Vanguard LifeStrategy 80% Equity
                    'IE00BF4RFH31': 'IUSN.DE', // iShares MSCI World Small Cap
                    'IE00BDBRDM35': 'AGGH.MI', // iShares Core Global Agg Bond
                    'LU0290358497': 'XEON.DE', // Xtrackers Overnight Rate
                    'IE00B4ND3602': 'SGLN.MI'  // iShares Physical Gold
                };"""

new_known = """                const knownIsins = {
                    'IE00BK5BQT80': 'VWCE.MI', // Vanguard FTSE All-World
                    'IE00B4L5Y983': 'SWDA.MI', // iShares Core MSCI World
                    'IE00BMVB5R75': 'VNGA80.MI', // Vanguard LifeStrategy 80% Equity
                    'IE00BF4RFH31': 'IUSN.DE', // iShares MSCI World Small Cap
                    'IE00BDBRDM35': 'AGGH.MI', // iShares Core Global Agg Bond
                    'LU0290358497': 'XEON.DE', // Xtrackers Overnight Rate
                    'IE00B4ND3602': 'SGLN.MI',  // iShares Physical Gold
                    'IE00B5BMR087': 'CSSPX.MI', // S&P 500
                    'IE00B53SZ296': 'CSNDX.MI', // Nasdaq 100
                    'LU0292107645': 'XMME.MI',  // MSCI Emerging Markets
                    'LU0380865021': 'CSEMU.MI', // Euro Stoxx 50
                    'IE00BHZR8562': 'FLIN.MI',  // MSCI India
                    'IE00B66F4759': 'IHYG.MI',  // High Yield Bond
                    'JE00B1VS3333': 'PHAG.MI',  // Physical Silver
                    'IE00BMC38744': 'SMH.MI'    // Semiconductors
                };"""

if old_known in text:
    text = text.replace(old_known, new_known)
    print("Updated knownIsins map in server.js")

# Update isinList in refresh-market
old_list = """            const isinList = Array.from(new Set([
                ...Object.values(currentPortfolio.bpm || {}).map(asset => asset?.isin),
                ...Object.values(currentPortfolio.traderepublic || {}).map(asset => asset?.isin),
                'IE00BMVB5R75'
            ].filter(isin => isin && isin !== 'N/A')));"""

new_list = """            const isinList = Array.from(new Set([
                ...Object.values(currentPortfolio.bpm || {}).map(asset => asset?.isin),
                ...Object.values(currentPortfolio.traderepublic || {}).map(asset => asset?.isin),
                'IE00BMVB5R75', 'IE00B5BMR087', 'IE00B53SZ296', 'LU0292107645', 'LU0380865021', 'IE00BHZR8562', 'IE00B66F4759', 'JE00B1VS3333', 'IE00BMC38744'
            ].filter(isin => isin && isin !== 'N/A')));"""

if old_list in text:
    text = text.replace(old_list, new_list)
    print("Updated isinList in server.js")

with open('server.js', 'w', encoding='utf-8') as f:
    f.write(text)

print("server.js updated successfully!")
