require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { GoogleGenerativeAI: RealGoogleGenerativeAI } = require('@google/generative-ai');
let GoogleGenerativeAI = RealGoogleGenerativeAI;
const YahooFinance = require('yahoo-finance2').default;
let yahooFinance = new YahooFinance({ suppressNotices: ['yahooSurvey'] });
const AllocationEngine = require('./engine');
const { sendSummaryEmail } = require('./mailer');


const app = express();
app.use(cors());
app.use(express.json());

const PUBLIC_PATH = path.join(__dirname, 'public');
const DATA_FILE = process.env.NODE_ENV === 'test' 
    ? path.join(__dirname, 'portfolio.test.json') 
    : path.join(__dirname, 'portfolio.json');

console.log(`[DEBUG] PUBLIC_PATH: ${PUBLIC_PATH}`);
console.log(`[DEBUG] DATA_FILE: ${DATA_FILE}`);

// Logger and Cache-Control middleware
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
    // Disable cache for ALL files during development to avoid stale JS/CSS
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    next();
});

// In-memory portfolio state
// In-memory portfolio state (Multi-broker: BPM & Trade Republic)
let currentPortfolio = {
  bpm: {
    equity: { lots: 93, isin: 'IE00BK5BQT80', pmc: 151.25, commission: 0 },
    smallcap: { lots: 0, isin: 'IE00BF4RFH31', pmc: 0, commission: 0 },
    bond: { lots: 2083, isin: 'IE00BDBRDM35', pmc: 4.85, commission: 0 },
    overnight: { lots: 0, isin: 'LU0290358497', pmc: 0, commission: 0 },
    gold: { lots: 49, isin: 'IE00B4ND3602', pmc: 74.5, commission: 0 },
    cash: 0,
    totalCommissions: 211
  },
  traderepublic: {
    equity: { lots: 0, isin: 'IE00BK5BQT80', pmc: 0, commission: 0 },
    smallcap: { lots: 0, isin: 'IE00BF4RFH31', pmc: 0, commission: 0 },
    bond: { lots: 0, isin: 'IE00BDBRDM35', pmc: 0, commission: 0 },
    overnight: { lots: 0, isin: 'LU0290358497', pmc: 0, commission: 0 },
    gold: { lots: 0, isin: 'IE00B4ND3602', pmc: 0, commission: 0 },
    cash: 0,
    totalCommissions: 0
  },
  history: [],
  totalCommissions: 211
};

let marketData = {
  prices: { equity: 166.28, smallcap: 9.16, bond: 4.8875, overnight: 149.9881, gold: 76.53 },
  isinPrices: {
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
  },
  signals: {
    equity: { trend: 0, vol: 'low', dd: 'shallow' },
    smallcap: { trend: 0, vol: 'low', dd: 'shallow' },
    bond: { trend: 0, vol: 'low', dd: 'shallow' },
    overnight: { trend: 0, vol: 'low', dd: 'shallow' },
    gold: { trend: 0, vol: 'low', dd: 'shallow' }
  },
  lastUpdate: null
};

const fs = require('fs');

const PORTFOLIO_BACKUP_FILE = process.env.NODE_ENV === 'test'
    ? path.join(__dirname, 'portfolio.test.backup.json')
    : path.join(__dirname, 'portfolio.backup.json');

function safeWriteJson(filePath, backupPath, data) {
    const jsonData = JSON.stringify(data, null, 2);
    const tmpPath = `${filePath}.tmp`;
    fs.writeFileSync(tmpPath, jsonData, 'utf8');
    fs.renameSync(tmpPath, filePath);
    if (backupPath) {
        try {
            const tmpBackup = `${backupPath}.tmp`;
            fs.writeFileSync(tmpBackup, jsonData, 'utf8');
            fs.renameSync(tmpBackup, backupPath);
        } catch (err) {
            console.warn('[SERVER WARNING] Backup write error:', err);
        }
    }
}

function safeReadJson(filePath, backupPath) {
    if (fs.existsSync(filePath)) {
        try {
            const text = fs.readFileSync(filePath, 'utf8');
            return JSON.parse(text);
        } catch (e) {
            console.error(`[SERVER ERROR] Failed parsing ${filePath}, trying backup...`, e);
        }
    }
    if (backupPath && fs.existsSync(backupPath)) {
        try {
            const text = fs.readFileSync(backupPath, 'utf8');
            return JSON.parse(text);
        } catch (e) {
            console.error(`[SERVER ERROR] Failed parsing ${backupPath}...`, e);
        }
    }
    return null;
}

function loadData() {
  const data = safeReadJson(DATA_FILE, PORTFOLIO_BACKUP_FILE);
  if (data) {
      if (data.portfolio) {
        if (!data.portfolio.bpm) {
          // Migration from legacy flat portfolio format
          const legacy = data.portfolio;
          currentPortfolio = {
            bpm: {
              equity: legacy.equity || { lots: 93, isin: 'IE00BK5BQT80', pmc: 151.25, commission: 0 },
              smallcap: { lots: 0, isin: 'IE00BF4RFH31', pmc: 0, commission: 0 },
              bond: legacy.bond || { lots: 2083, isin: 'IE00BDBRDM35', pmc: 4.85, commission: 0 },
              overnight: { lots: 0, isin: 'N/A', pmc: 0, commission: 0 },
              gold: legacy.gold || { lots: 49, isin: 'IE00B4ND3602', pmc: 74.5, commission: 0 },
              cash: legacy.cash || 0,
              totalCommissions: legacy.totalCommissions || 211
            },
            traderepublic: {
              equity: { lots: 0, isin: 'IE00BK5BQT80', pmc: 0, commission: 0 },
              smallcap: { lots: 0, isin: 'IE00BF4RFH31', pmc: 0, commission: 0 },
              bond: { lots: 0, isin: 'IE00BDBRDM35', pmc: 0, commission: 0 },
              overnight: { lots: 0, isin: 'N/A', pmc: 0, commission: 0 },
              gold: { lots: 0, isin: 'N/A', pmc: 0, commission: 0 },
              cash: 0,
              totalCommissions: 0
            },
            history: legacy.history || [],
            totalCommissions: legacy.totalCommissions || 211
          };
        } else {
          currentPortfolio = data.portfolio;
        }
      }
      marketData = data.market || marketData;
  }
}

function saveData() {
  safeWriteJson(DATA_FILE, PORTFOLIO_BACKUP_FILE, { 
    portfolio: currentPortfolio, 
    market: marketData 
  });
}

loadData();

// Migration: assicura il nuovo ETF iShares MSCI World Small Cap (IE00BF4RFH31)
function ensureTradeRepublicSmallCap() {
  let updated = false;
  ['bpm', 'traderepublic'].forEach(brokerKey => {
    if (currentPortfolio[brokerKey]?.smallcap) {
      if (currentPortfolio[brokerKey].smallcap.isin !== 'IE00BF4RFH31') {
        currentPortfolio[brokerKey].smallcap.isin = 'IE00BF4RFH31';
        updated = true;
      }
    }
  });
  if (marketData?.isinPrices) {
    delete marketData.isinPrices['IE000F354Q61'];
    delete marketData.isinPrices['IE00BSPLC413'];
    marketData.isinPrices['IE00BF4RFH31'] = 9.16;
    if (marketData.prices) marketData.prices.smallcap = 9.16;
    updated = true;
  }
  return updated;
}

if (ensureTradeRepublicSmallCap()) saveData();

function getCombinedPortfolioResponse() {
  const ASSETS = ['equity', 'smallcap', 'bond', 'overnight', 'gold'];
  const resObj = { ...currentPortfolio };

  ['bpm', 'traderepublic'].forEach(bk => {
    if (resObj[bk] && resObj[bk].smallcap) {
      resObj[bk].smallcap.isin = 'IE00BF4RFH31';
    }
  });
  
  // Aggregate flat properties for legacy API callers and unit tests
  ASSETS.forEach(a => {
    const bpmAsset = currentPortfolio.bpm?.[a] || { lots: 0, pmc: 0, isin: 'N/A' };
    const trAsset = currentPortfolio.traderepublic?.[a] || { lots: 0, pmc: 0, isin: 'N/A' };
    const totalLots = (bpmAsset.lots || 0) + (trAsset.lots || 0);
    const avgPmc = totalLots > 0 
      ? ((bpmAsset.lots * bpmAsset.pmc) + (trAsset.lots * trAsset.pmc)) / totalLots 
      : bpmAsset.pmc || trAsset.pmc || 0;

    const chosenIsin = a === 'smallcap' ? 'IE00BF4RFH31' : ((bpmAsset.isin && bpmAsset.isin !== 'N/A') ? bpmAsset.isin : (trAsset.isin || 'N/A'));

    resObj[a] = {
      lots: totalLots,
      isin: chosenIsin,
      pmc: Math.round(avgPmc * 100) / 100,
      commission: (bpmAsset.commission || 0) + (trAsset.commission || 0)
    };
  });

  resObj.cash = (currentPortfolio.bpm?.cash || 0) + (currentPortfolio.traderepublic?.cash || 0);
  resObj.totalCommissions = (currentPortfolio.bpm?.totalCommissions || 0) + (currentPortfolio.traderepublic?.totalCommissions || 0);

  return resObj;
}

app.use(express.static(PUBLIC_PATH));

app.get('/api/v2/portfolio', (req, res) => {
  res.json(getCombinedPortfolioResponse());
});

app.get('/api/v2/market-data', (req, res) => {
  if (!marketData.isinPrices) marketData.isinPrices = {};
  delete marketData.isinPrices['IE000F354Q61'];
  delete marketData.isinPrices['IE00BSPLC413'];
  
  if (!marketData.isinPrices['IE00BF4RFH31'] || marketData.prices.smallcap > 30) {
    marketData.isinPrices['IE00BF4RFH31'] = 9.16;
    marketData.prices.smallcap = 9.16;
    saveData();
  }
  res.json(marketData);
});

app.post('/api/v2/portfolio', (req, res) => {
  const { 
    broker = 'bpm',
    equityLots, smallcapLots, bondLots, overnightLots, goldLots, 
    cash, 
    isinEquity, isinSmallcap, isinBond, isinOvernight, isinGold,
    pmcEquity, pmcSmallcap, pmcBond, pmcOvernight, pmcGold, 
    totalCommissions 
  } = req.body;
  
  const targetPort = currentPortfolio[broker] || currentPortfolio.bpm;

  if (equityLots !== undefined) targetPort.equity.lots = isNaN(parseInt(equityLots)) ? 0 : parseInt(equityLots);
  if (smallcapLots !== undefined) targetPort.smallcap.lots = isNaN(parseInt(smallcapLots)) ? 0 : parseInt(smallcapLots);
  if (bondLots !== undefined) targetPort.bond.lots = isNaN(parseInt(bondLots)) ? 0 : parseInt(bondLots);
  if (overnightLots !== undefined) targetPort.overnight.lots = isNaN(parseInt(overnightLots)) ? 0 : parseInt(overnightLots);
  if (goldLots !== undefined) targetPort.gold.lots = isNaN(parseInt(goldLots)) ? 0 : parseInt(goldLots);
  
  if (pmcEquity !== undefined) targetPort.equity.pmc = parseFloat(pmcEquity);
  if (pmcSmallcap !== undefined) targetPort.smallcap.pmc = parseFloat(pmcSmallcap);
  if (pmcBond !== undefined) targetPort.bond.pmc = parseFloat(pmcBond);
  if (pmcOvernight !== undefined) targetPort.overnight.pmc = parseFloat(pmcOvernight);
  if (pmcGold !== undefined) targetPort.gold.pmc = parseFloat(pmcGold);

  if (cash !== undefined) targetPort.cash = parseFloat(cash);
  if (totalCommissions !== undefined) targetPort.totalCommissions = parseFloat(totalCommissions);
  
  marketData.lastUpdate = new Date().toISOString();
  
  if (isinEquity) targetPort.equity.isin = isinEquity;
  if (isinSmallcap) targetPort.smallcap.isin = isinSmallcap;
  if (isinBond) targetPort.bond.isin = isinBond;
  if (isinOvernight) targetPort.overnight.isin = isinOvernight;
  if (isinGold) targetPort.gold.isin = isinGold;

  if (req.body.customAssets && Array.isArray(req.body.customAssets)) {
    targetPort.customAssets = req.body.customAssets;
  }

  saveData();
  res.json({ success: true, portfolio: getCombinedPortfolioResponse(), market: marketData });
});

// ── BANK ACCOUNTS & TRANSACTIONS DISK PERSISTENCE ──
const BANK_DATA_FILE = process.env.NODE_ENV === 'test' 
    ? path.join(__dirname, 'bank_data.test.json') 
    : path.join(__dirname, 'bank_data.json');

const BANK_DATA_BACKUP = process.env.NODE_ENV === 'test'
    ? path.join(__dirname, 'bank_data.test.backup.json')
    : path.join(__dirname, 'bank_data.backup.json');

app.get('/api/bank-data', (req, res) => {
    try {
        const data = safeReadJson(BANK_DATA_FILE, BANK_DATA_BACKUP);
        if (data) {
            return res.json(data);
        } else {
            return res.json({ accounts: null, transactions: null });
        }
    } catch (err) {
        console.error('[SERVER ERROR] Reading bank_data.json:', err);
        return res.status(500).json({ error: err.message });
    }
});

app.post('/api/bank-data', (req, res) => {
    try {
        const { accounts, transactions } = req.body;
        let currentData = safeReadJson(BANK_DATA_FILE, BANK_DATA_BACKUP) || {};
        
        if (accounts !== undefined && accounts !== null) currentData.accounts = accounts;
        if (transactions !== undefined && transactions !== null) currentData.transactions = transactions;
        
        safeWriteJson(BANK_DATA_FILE, BANK_DATA_BACKUP, currentData);
        return res.json({ success: true, message: 'Bank accounts & transactions saved permanently to disk with atomic write and backup.' });
    } catch (err) {
        console.error('[SERVER ERROR] Writing bank_data.json:', err);
        return res.status(500).json({ error: err.message });
    }
});

async function generateWithFallback(prompt) {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    // Modelli ufficiali e supportati da Google Generative AI API
    const models = [
        "gemini-2.5-flash",
        "gemini-2.0-flash-exp",
        "gemini-1.5-flash-latest"
    ];
    let lastError = null;

    for (const modelName of models) {
        try {
            console.log(`Tentativo con modello: ${modelName}`);
            const model = genAI.getGenerativeModel({ model: modelName });
            const result = await model.generateContent(prompt);
            const text = result.response.text();
            if (text) return text;
        } catch (e) {
            console.warn(`Errore con modello ${modelName}: ${e.message}`);
            lastError = e;
        }
    }
    throw lastError || new Error("Tutti i modelli AI hanno fallito.");
}

app.post('/api/v2/refresh-market', async (req, res) => {
    try {
        console.log("!!! [FATAL DEBUG] REFRESH MARKET START !!!");
        let realPrices = { ...marketData.prices };
        try {
            const searchIsin = async (isin, fallbackTicker) => {
                if (!isin || isin === 'N/A') return fallbackTicker;
                
                // Mappa ISIN -> Ticker Certificati (Mercato Euro)
                const knownIsins = {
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
                };
                if (knownIsins[isin]) return knownIsins[isin];

                try {
                    const search = await yahooFinance.search(isin);
                    if (!search || !search.quotes || search.quotes.length === 0) return fallbackTicker;
                    
                    // 1. Cerca match esatto .MI o .DE (Milano o Xetra)
                    const euroTickers = search.quotes.filter(q => {
                        const s = q.symbol || "";
                        return s.endsWith('.MI') || s.endsWith('.DE');
                    });
                    
                    if (euroTickers.length > 0) {
                        const milMatch = euroTickers.find(q => q.symbol.endsWith('.MI'));
                        if (milMatch) return milMatch.symbol;
                        return euroTickers[0].symbol;
                    }

                    // 2. Cerca match in mercati Euro principali
                    const euroExchanges = ['MIL', 'GER', 'STU', 'FRA', 'XET', 'PAR', 'AMS', 'BER', 'MILANO', 'XETRA', 'EBS'];
                    const euroMatch = search.quotes.find(q => {
                        const e = (q.exchange || "").toUpperCase();
                        return euroExchanges.includes(e);
                    });
                    if (euroMatch) return euroMatch.symbol;

                    // 3. Fallback a qualsiasi ticker che contenga un punto
                    const dottedMatch = search.quotes.find(q => (q.symbol || "").includes('.'));
                    if (dottedMatch) return dottedMatch.symbol;

                    // 4. Ultima spiaggia: il primo risultato
                    return search.quotes[0].symbol;
                } catch (e) { 
                    console.error(`[ERROR] Search failed for ISIN ${isin}:`, e.message);
                    return fallbackTicker; 
                }
            };

            const isinList = Array.from(new Set([
                ...Object.values(currentPortfolio.bpm || {}).map(asset => asset?.isin),
                ...Object.values(currentPortfolio.traderepublic || {}).map(asset => asset?.isin),
                'IE00BMVB5R75', 'IE00B5BMR087', 'IE00B53SZ296', 'LU0292107645', 'LU0380865021', 'IE00BHZR8562', 'IE00B66F4759', 'JE00B1VS3333', 'IE00BMC38744'
            ].filter(isin => isin && isin !== 'N/A')));

            const isinPrices = { ...marketData.isinPrices };

            for (const isin of isinList) {
                let fallback = 'VWCE.MI';
                if (isin === 'IE00B4L5Y983') fallback = 'SWDA.MI';
                if (isin === 'IE00BMVB5R75') fallback = 'VNGA80.MI';
                if (isin === 'IE00BDBRDM35') fallback = 'AGGH.MI';
                if (isin === 'IE00B4ND3602') fallback = 'SGLN.MI';
                if (isin === 'IE00BF4RFH31') fallback = 'IUSN.DE';
                if (isin === 'LU0290358497') fallback = 'XEON.MI';

                try {
                    const symbol = await searchIsin(isin, fallback);
                    const quote = await yahooFinance.quote(symbol);
                    if (quote?.regularMarketPrice) {
                        isinPrices[isin] = quote.regularMarketPrice;
                    }
                } catch (err) {
                    console.error(`[Price Error] ${isin}:`, err.message);
                }
            }

            marketData.isinPrices = isinPrices;

            realPrices = {
                equity: isinPrices[currentPortfolio.bpm?.equity?.isin || 'IE00BK5BQT80'] || 166.28,
                smallcap: isinPrices['IE00BF4RFH31'] || 9.16,
                bond: isinPrices['IE00BDBRDM35'] || 4.8875,
                overnight: isinPrices['LU0290358497'] || 149.98,
                gold: isinPrices['IE00B4ND3602'] || 76.53
            };
            marketData.prices = realPrices;
            console.log(`[DEBUG] Prezzi ISIN ottenuti:`, isinPrices);
        } catch (err) { console.error("Yahoo Finance Error:", err.message); }

        const portForIsins = currentPortfolio.bpm || currentPortfolio;
        const prompt = `Sei un esperto finanziario. Analizza il mercato per questi 5 asset:
        - Equity: ${portForIsins.equity?.isin || 'IE00BK5BQT80'}, SmallCap: ${portForIsins.smallcap?.isin || 'IE00BF4RFH31'}, Bond: ${portForIsins.bond?.isin || 'IE00BDBRDM35'}, Overnight: ${portForIsins.overnight?.isin || 'LU0290358497'}, Gold: ${portForIsins.gold?.isin || 'IE00B4ND3602'}
        Prezzi attuali: Equity: ${realPrices.equity}, SmallCap: ${realPrices.smallcap}, Bond: ${realPrices.bond}, Overnight: ${realPrices.overnight}, Gold: ${realPrices.gold}
        
        Rispondi in JSON con i segnali di mercato (trend: 1, 0, -1): 
        { 
          "prices": ${JSON.stringify(realPrices)}, 
          "signals": { 
            "equity": {"trend": 1, "vol": "low", "dd": "shallow"},
            "smallcap": {"trend": 1, "vol": "low", "dd": "shallow"},
            "bond": {"trend": 1, "vol": "low", "dd": "shallow"},
            "overnight": {"trend": 1, "vol": "low", "dd": "shallow"},
            "gold": {"trend": 1, "vol": "low", "dd": "shallow"}
          } 
        }`;

        // La quotazione ISIN deve funzionare anche se l'analisi AI non è configurata.
        if (!process.env.GEMINI_API_KEY) {
            marketData.prices = realPrices;
            marketData.lastUpdate = new Date().toISOString();
            marketData.ai_status = "offline";
            saveData();
            return res.json(marketData);
        }

        let text;
        try {
            text = await generateWithFallback(prompt);
        } catch (aiErr) {
            console.error("AI Generation failed, using real prices only:", aiErr.message);
            marketData.prices = realPrices;
            marketData.lastUpdate = new Date().toISOString();
            marketData.ai_status = "offline";
            saveData();
            return res.json(marketData);
        }

        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
            try {
                const aiData = JSON.parse(jsonMatch[0]);
                // USIAMO AI SOLO PER I SEGNALI. I PREZZI RESTANO QUELLI REALI DA ISIN.
                marketData.signals = aiData.signals || marketData.signals;
                marketData.prices = realPrices; // BLINDATO
                marketData.lastUpdate = new Date().toISOString();
                marketData.ai_status = "online";
                saveData();
                res.json(marketData);
            } catch (parseErr) {
                console.error("AI JSON Parse Error:", parseErr.message);
                marketData.prices = realPrices;
                marketData.lastUpdate = new Date().toISOString();
                marketData.ai_status = "parsing_error";
                saveData();
                res.json(marketData);
            }
        } else {
            console.warn("AI didn't return JSON, using real prices.");
            marketData.prices = realPrices;
            marketData.lastUpdate = new Date().toISOString();
            marketData.ai_status = "no_json";
            saveData();
            res.json(marketData);
        }
    } catch (error) { 
        console.error("Critical Refresh Error:", error);
        marketData.prices = marketData.prices || { equity: 0, bond: 0, gold: 0 };
        marketData.lastUpdate = marketData.lastUpdate || new Date().toISOString();
        res.json(marketData); 
    }
});

app.post('/api/v2/allocate', async (req, res) => {
  try {
    const { amount, broker = 'bpm', manualPrices } = req.body;
    const isTR = (broker === 'traderepublic');
    const allowedAssets = isTR ? ['equity', 'smallcap', 'bond'] : ['equity', 'smallcap', 'bond', 'gold'];

    const activePrices = { ...marketData.prices, ...(manualPrices || {}) };
    if (isTR) {
      activePrices.smallcap = manualPrices?.smallcap || marketData.isinPrices?.['IE00BF4RFH31'] || 9.16;
    }

    // We use the consolidated portfolio to calculate look-through gaps
    const consolidatedPort = getCombinedPortfolioResponse();
    
    // We instantiate the engine with the standard weights: 50% Equity, 10% SmallCap (60% total Azionario), 35% Bond, 5% Gold
    const engine = new AllocationEngine({ equity: 0.50, smallcap: 0.10, bond: 0.35, gold: 0.05 });
    const result = engine.calculateAllocation(amount, marketData.signals, activePrices, consolidatedPort, allowedAssets, isTR);
    result.broker = broker;
    
    // Build a detailed fallback explanation based on gaps
    const mostUnderweighted = Object.entries(result.gaps)
        .filter(([k]) => allowedAssets.includes(k))
        .reduce((a, b) => a[1] > b[1] ? a : b);
    const assetNames = { 
        equity: 'VWCE (Azionario)', 
        smallcap: 'IUSN (Small Cap World)', 
        bond: 'AGGH (Bond)', 
        overnight: 'XEON (Liquidità)', 
        gold: 'Oro' 
    };
    
    let explanation = `ANALISI DETTAGLIATA: Il portafoglio è sottopesato su ${assetNames[mostUnderweighted[0]]} (attuale ${(result.currentWeights[mostUnderweighted[0]] * 100).toFixed(1)}% vs target ${(result.finalWeights[mostUnderweighted[0]] * 100).toFixed(1)}%). `;
    explanation += `Per questo, stiamo direzionando il ${(result.purchaseWeights[mostUnderweighted[0]] * 100).toFixed(0)}% del versamento (${(result.split[mostUnderweighted[0]].amount).toFixed(2)}€) su questo asset. `;
    explanation += `In questa sessione abbiamo selezionato i ${result.selectedAssets.length} asset più urgenti: ${result.selectedAssets.map(a => assetNames[a]).join(", ")}.`;
    
    if (process.env.GEMINI_API_KEY) {
      try {
        let stockInfo = "";
        let flowInfo  = "";
        let priceInfo = "";

        engine.assets.forEach(a => {
            stockInfo += `- ${assetNames[a]}: ${(result.currentWeights[a] * 100).toFixed(1)}% (Target ${(result.finalWeights[a] * 100).toFixed(0)}%)\n`;
            if (result.purchaseWeights[a] > 0) {
                flowInfo += `- ${assetNames[a]}: ${(result.split[a].amount).toFixed(2)}€ (${(result.purchaseWeights[a] * 100).toFixed(1)}%)\n`;
            }
            // Dati price-awareness dell'engine v4.0
            const pm = result.priceMetrics?.[a];
            if (pm) {
                const sign = pm.priceVsPmc >= 0 ? '+' : '';
                priceInfo += `- ${assetNames[a]}: prezzo vs PMC = ${sign}${(pm.priceVsPmc*100).toFixed(1)}% → fattore ${pm.combinedPriceFactor.toFixed(2)} (${pm.interpretation})\n`;
            }
        });

        const prompt = `Agisci come consulente finanziario senior OdusIA. Spiega nel dettaglio (3 paragrafi) questa operazione di ribilanciamento PAC selettivo.

CONCETTO CHIAVE 1 — GAP vs TARGET:
L'algoritmo concentra il capitale sugli asset con la maggiore deviazione negativa dal target (Catch-up).

CONCETTO CHIAVE 2 — PRICE AWARENESS (engine v4.0):
L'algoritmo penalizza gli asset che sono saliti molto sopra il loro Prezzo Medio di Carico (PMC) e premia gli asset in sconto. Non si compra "in cima". Questi sono i fattori applicati:
${priceInfo}
Un fattore < 1.0 = penalità (prezzo alto vs PMC). Un fattore > 1.0 = bonus (prezzo in sconto vs PMC).

DATI PORTAFOGLIO ATTUALE (STOCK): 
${stockInfo}

ALLOCAZIONE PAC DI QUESTO MESE (FLUSSO - ${amount}€): 
${flowInfo}

REQUISITO MANDATORIO: Spiega sia il "Recupero Gap" strutturale SIA il ragionamento "prezzo vs PMC" per gli asset principali. Cita i numeri concreti (%, €, fattori di penalità). Usa termini come "Recupero Gap", "Price-Aware", "PMC". Sii diretto, tecnico e professionale. MAX 4 frasi per paragrafo.`;
        
        console.log("[DEBUG] Prompt AI:", prompt);
        const aiPromise = generateWithFallback(prompt);
        const timeoutPromise = new Promise((resolve) => setTimeout(() => resolve(explanation), 12000));
        const aiResponse = await Promise.race([aiPromise, timeoutPromise]);
        if (aiResponse) {
            console.log("[DEBUG] AI Response:", aiResponse);
            explanation = aiResponse;
        }
      } catch (e) {
          console.error("AI Error:", e);
      }
    }
    res.json({ 
      split: result.split, 
      explanation,
      currentWeights: result.currentWeights,
      finalWeights: result.finalWeights,
      purchaseWeights: result.purchaseWeights,
      gaps: result.gaps,
      totalCurrentValue: result.totalCurrentValue,
      totalFutureValue: result.totalFutureValue,
      selectedAssets: result.selectedAssets
    });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/v2/execute', async (req, res) => {
  try {
    const { split, totalAmount, month, broker = 'bpm' } = req.body;
    const assets = ['equity', 'smallcap', 'bond', 'overnight', 'gold'];
    const targetPort = currentPortfolio[broker] || currentPortfolio.bpm;
    
    let opCommissions = 0;
    assets.forEach(a => {
        if (split[a] && split[a].lots > 0) {
            const oldLots = targetPort[a].lots || 0;
            const oldPmc = targetPort[a].pmc || 0;
            const newLots = split[a].lots || 0;
            const buyPrice = split[a].price || 0;

            const totalLots = oldLots + newLots;
            const newPmc = totalLots > 0 
                ? ((oldLots * oldPmc) + (newLots * buyPrice)) / totalLots 
                : buyPrice;

            targetPort[a].lots = totalLots;
            targetPort[a].pmc = Math.round(newPmc * 100) / 100;
            if (split[a].commission) {
                opCommissions += Number(split[a].commission) || 0;
            }
        }
    });
    
    targetPort.cash += (split.cashBuffer || 0);
    targetPort.totalCommissions = (targetPort.totalCommissions || 0) + opCommissions;
    
    const operationId = Date.now().toString();
    currentPortfolio.history.push({ 
        id: operationId, 
        broker, 
        date: new Date().toISOString(), 
        month, 
        totalAmount, 
        split,
        isCashback: req.body.isCashback || false
    });
    saveData();
    res.json({ success: true, portfolio: getCombinedPortfolioResponse() });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.delete('/api/v2/history/:id', (req, res) => {
    const { id } = req.params;
    const index = currentPortfolio.history.findIndex(h => h.id === id || h.date === id);
    
    if (index === -1) {
        return res.status(404).json({ success: false, error: "Operazione non trovata" });
    }
    
    const op = currentPortfolio.history[index];
    const targetPort = currentPortfolio[op.broker] || currentPortfolio.bpm;
    const ASSET_KEYS = ['equity', 'smallcap', 'bond', 'overnight', 'gold'];

    // Storno lotti, ricalcolo PMC e commissioni con validazione sul broker di riferimento
    if (op.split) {
        let opCommissions = 0;
        ASSET_KEYS.forEach(a => {
            if (op.split[a] && op.split[a].lots > 0) {
                const subLots = Number(op.split[a].lots) || 0;
                const buyPrice = Number(op.split[a].price) || 0;
                const currentLots = targetPort[a].lots || 0;
                const currentPmc = targetPort[a].pmc || 0;

                const remainingLots = Math.max(0, currentLots - subLots);
                const remainingCost = Math.max(0, (currentLots * currentPmc) - (subLots * buyPrice));
                const restoredPmc = remainingLots > 0 ? (remainingCost / remainingLots) : 0;

                targetPort[a].lots = remainingLots;
                targetPort[a].pmc = Math.round(restoredPmc * 100) / 100;
                if (op.split[a].commission) {
                    opCommissions += Number(op.split[a].commission) || 0;
                }
            }
        });
        const cashDeduct = Math.max(0, Number(op.split.cashBuffer) || 0);
        targetPort.cash = Math.max(0, targetPort.cash - cashDeduct);
        targetPort.totalCommissions = Math.max(0, (targetPort.totalCommissions || 0) - opCommissions);
    }
    
    currentPortfolio.history.splice(index, 1);
    saveData();
    res.json({ success: true, portfolio: getCombinedPortfolioResponse() });
});

app.post('/api/v2/send-email', async (req, res) => {
    try {
        const { portfolio, market, wallets = [], transactions = [] } = req.body;
        
        if (!portfolio || !market) {
            return res.status(400).json({ error: "Dati di portafoglio o di mercato mancanti." });
        }

        // Helper formatting functions
        const formatEuro = (val) => {
            return new Intl.NumberFormat('it-IT', { 
                style: 'currency', 
                currency: 'EUR',
                minimumFractionDigits: 2,
                maximumFractionDigits: 2 
            }).format(val || 0);
        };
        const formatLots = (val) => {
            const num = parseFloat(val);
            if (isNaN(num)) return '0';
            return Number.isInteger(num) ? num.toString() : num.toFixed(3);
        };

        const ASSETS = ['equity', 'smallcap', 'bond', 'overnight', 'gold'];
        const assetLabels = { equity: 'Azionario (VWCE)', smallcap: 'Small Cap (IUSN)', bond: 'Obbligazionario (AGGH)', overnight: 'Overnight (XEON)', gold: 'Oro (SGLN)' };
        const assetThemeColors = { equity: '#6366f1', bond: '#06b6d4', gold: '#f59e0b', smallcap: '#10b981', overnight: '#8b5cf6' };

        const getAssetPrice = (port, a, mkt) => {
            const isin = port?.[a]?.isin;
            if (isin && isin !== 'N/A' && mkt?.isinPrices?.[isin] !== undefined) {
                return mkt.isinPrices[isin];
            }
            return mkt?.prices?.[a] || 0;
        };

        const bpmPort = portfolio.bpm || portfolio;
        const trPort = portfolio.traderepublic || { equity: {lots:0}, bond: {lots:0}, gold: {lots:0}, smallcap: {lots:0}, overnight: {lots:0}, cash:0, totalCommissions:0 };

        // 1. Calculate BPM Portfolio Values
        let bpmTotal = (bpmPort.cash || 0);
        ['equity', 'bond', 'gold', 'smallcap', 'overnight'].forEach(a => {
            const price = getAssetPrice(bpmPort, a, market);
            const lots = bpmPort[a]?.lots ?? 0;
            bpmTotal += lots * price;
        });
        const bpmTotalCalc = bpmTotal || 1;

        const bpmTargets = { equity: 0.60, bond: 0.35, gold: 0.05, smallcap: 0, overnight: 0 };
        const bpmAssetsList = [];
        ['equity', 'bond', 'gold', 'smallcap', 'overnight'].forEach(a => {
            const price = getAssetPrice(bpmPort, a, market);
            const lots = bpmPort[a]?.lots ?? 0;
            const pmc = bpmPort[a]?.pmc ?? 0;
            const value = lots * price;
            const signal = market.signals?.[a] || { trend: 0, vol: 'low', dd: 'shallow' };
            bpmAssetsList.push({ key: a, label: assetLabels[a], lots, pmc, price, value, color: assetThemeColors[a], signal });
        });

        const bpmRowsHtml = bpmAssetsList.filter(item => item.lots > 0).map(item => {
            const val = item.value;
            const pct = (val / bpmTotalCalc) * 100;
            const targetPct = (bpmTargets[item.key] || 0) * 100;
            const gap = pct - targetPct;
            
            let trendIcon = '➡️';
            let trendColor = '#94a3b8';
            if (item.signal.trend === 1) {
                trendIcon = '📈';
                trendColor = '#10b981';
            } else if (item.signal.trend === -1) {
                trendIcon = '📉';
                trendColor = '#ef4444';
            }

            return `
                <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
                    <td style="padding: 12px 8px; font-weight: 600; color: #fff; display: flex; align-items: center; gap: 8px;">
                        <span style="width: 8px; height: 8px; border-radius: 50%; background: ${item.color}; display: inline-block;"></span>
                        ${item.label}
                    </td>
                    <td style="padding: 12px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatLots(item.lots)}</td>
                    <td style="padding: 12px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatEuro(item.pmc)}</td>
                    <td style="padding: 12px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatEuro(item.price)}</td>
                    <td style="padding: 12px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #fff;">${formatEuro(item.value)}</td>
                    <td style="padding: 12px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${pct.toFixed(1)}%</td>
                    <td style="padding: 12px 8px; font-family: monospace; text-align: right; color: #94a3b8;">${targetPct > 0 ? targetPct.toFixed(0) + '%' : '-'}</td>
                    <td style="padding: 12px 8px; font-family: monospace; text-align: right; font-weight: 600; color: ${gap >= 0 ? '#10b981' : '#ef4444'};">
                        ${gap >= 0 ? '+' : ''}${gap.toFixed(1)}%
                    </td>
                    <td style="padding: 12px 8px; text-align: center; color: ${trendColor};">
                        ${trendIcon}
                    </td>
                </tr>
            `;
        }).join('');

        // 2. Calculate Trade Republic Portfolio Values
        let trTotal = (trPort.cash || 0);
        ['equity', 'bond'].forEach(a => {
            const price = getAssetPrice(trPort, a, market);
            const lots = trPort[a]?.lots ?? 0;
            trTotal += lots * price;
        });
        const trTotalCalc = trTotal || 1;

        const trTargets = { equity: 0.632, bond: 0.368 };
        const trAssetsList = [];
        ['equity', 'bond'].forEach(a => {
            const price = getAssetPrice(trPort, a, market);
            const lots = trPort[a]?.lots ?? 0;
            const pmc = trPort[a]?.pmc ?? 0;
            const value = lots * price;
            const signal = market.signals?.[a] || { trend: 0, vol: 'low', dd: 'shallow' };
            trAssetsList.push({ key: a, label: assetLabels[a], lots, pmc, price, value, color: assetThemeColors[a], signal });
        });

        const trRowsHtml = trAssetsList.map(item => {
            const val = item.value;
            const pct = item.lots > 0 ? (val / trTotalCalc) * 100 : 0;
            const targetPct = (trTargets[item.key] || 0) * 100;
            const gap = pct - targetPct;
            
            let trendIcon = '➡️';
            let trendColor = '#94a3b8';
            if (item.signal.trend === 1) {
                trendIcon = '📈';
                trendColor = '#10b981';
            } else if (item.signal.trend === -1) {
                trendIcon = '📉';
                trendColor = '#ef4444';
            }

            return `
                <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
                    <td style="padding: 12px 8px; font-weight: 600; color: #fff; display: flex; align-items: center; gap: 8px;">
                        <span style="width: 8px; height: 8px; border-radius: 50%; background: ${item.color}; display: inline-block;"></span>
                        ${item.label}
                    </td>
                    <td style="padding: 12px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatLots(item.lots)}</td>
                    <td style="padding: 12px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatEuro(item.pmc)}</td>
                    <td style="padding: 12px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatEuro(item.price)}</td>
                    <td style="padding: 12px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #fff;">${formatEuro(item.value)}</td>
                    <td style="padding: 12px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${pct.toFixed(1)}%</td>
                    <td style="padding: 12px 8px; font-family: monospace; text-align: right; color: #94a3b8;">${targetPct.toFixed(1)}%</td>
                    <td style="padding: 12px 8px; font-family: monospace; text-align: right; font-weight: 600; color: ${gap >= 0 ? '#10b981' : '#ef4444'};">
                        ${gap >= 0 ? '+' : ''}${gap.toFixed(1)}%
                    </td>
                    <td style="padding: 12px 8px; text-align: center; color: ${trendColor};">
                        ${trendIcon}
                    </td>
                </tr>
            `;
        }).join('');

        // 3. Consolidated/Global Total current and initial value
        let totalCurrent = (bpmPort.cash || 0) + (trPort.cash || 0);
        let totalInitial = (bpmPort.cash || 0) + (trPort.cash || 0);

        ASSETS.forEach(a => {
            const bpmPrice = getAssetPrice(bpmPort, a, market);
            const trPrice = getAssetPrice(trPort, a, market);

            const bpmLots = bpmPort[a]?.lots ?? 0;
            const bpmPmc = bpmPort[a]?.pmc ?? 0;
            const trLots = trPort[a]?.lots ?? 0;
            const trPmc = trPort[a]?.pmc ?? 0;

            totalCurrent += (bpmLots * bpmPrice) + (trLots * trPrice);
            totalInitial += (bpmLots * bpmPmc) + (trLots * trPmc);
        });

        const allCommissions = parseFloat(bpmPort.totalCommissions || 0) + parseFloat(trPort.totalCommissions || 0);
        const netPnL = totalCurrent - totalInitial - allCommissions;
        const percPnL = totalInitial > 0 ? (netPnL / totalInitial) * 100 : 0;

        // 4. Liquidità conti (from wallets passed from frontend)
        let availableLiquidity = 0;
        const walletRows = [];
        wallets.forEach(w => {
            if (w.type !== 'INVESTMENT_PAC') {
                availableLiquidity += w.balance || 0;
                walletRows.push(w);
            }
        });

        const globalTotal = availableLiquidity + totalCurrent;

        // Wallet Rows Html (Conti Correnti & Deposito)
        const walletRowsHtml = walletRows.map(w => {
            const typeLabel = w.type === 'SAVINGS' ? 'Conto Deposito' : w.type === 'STANDARD_SAVINGS' ? 'Conto Remunerato' : 'Conto Corrente';
            const icon = w.accountIcon || w.icon || '🏦';
            const bankPrefix = w.accountName ? `<strong style="color: #6366f1;">${w.accountName}</strong> &bull; ` : '';
            return `
                <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
                    <td style="padding: 10px 8px; font-weight: 600; color: #fff;">${icon} ${bankPrefix}${w.name}</td>
                    <td style="padding: 10px 8px; color: #94a3b8; font-size: 0.85rem;">${typeLabel}</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #10b981;">${formatEuro(w.balance)}</td>
                </tr>
            `;
        }).join('');


        // 5. History PAC executions (last 5)
        const historyList = portfolio.history || [];
        const lastExecutions = historyList.slice(-5).reverse();
        const historyRowsHtml = lastExecutions.length === 0 
            ? `<tr><td colspan="4" style="padding: 12px; text-align: center; color: #94a3b8; font-size: 0.85rem;">Nessuna operazione PAC registrata.</td></tr>`
            : lastExecutions.map(op => {
                const dateStr = new Date(op.date).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
                const brokerLabel = op.broker === 'traderepublic' ? 'Trade Republic' : 'BPM';
                return `
                    <tr style="border-bottom: 1px solid rgba(255,255,255,0.06);">
                        <td style="padding: 10px 8px; color: #fff;">${dateStr}</td>
                        <td style="padding: 10px 8px; color: #94a3b8;">${op.month || '-'}</td>
                        <td style="padding: 10px 8px; font-weight: 600; color: #60a5fa;">${brokerLabel}</td>
                        <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #fff;">${formatEuro(op.totalAmount)}</td>
                    </tr>
                `;
            }).join('');

        // Build Email Body
        const dateStr = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
        const timeStr = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

        const htmlContent = `
        <!DOCTYPE html>
        <html lang="it">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Riepilogo Portafoglio OdusIA</title>
        </head>
        <body style="margin: 0; padding: 0; background-color: #050608; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f1f5f9; -webkit-font-smoothing: antialiased;">
            <div style="max-width: 800px; margin: 0 auto; padding: 24px 16px;">
                
                <!-- HEADER -->
                <div style="background: radial-gradient(circle, #0b0d19 0%, #050608 100%); border: 1px solid rgba(255,255,255,0.06); border-radius: 16px; padding: 28px; text-align: center; margin-bottom: 24px; box-shadow: 0 4px 20px rgba(0,0,0,0.5);">
                    <div style="font-size: 32px; margin-bottom: 8px;">💠</div>
                    <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: 1px; color: #fff; text-transform: uppercase;">
                        ODUS<span style="color: #6366f1;">IA</span>
                    </h1>
                    <p style="margin: 4px 0 0 0; font-size: 14px; color: #94a3b8; letter-spacing: 0.5px;">Riepilogo Patrimoniale & Allocazione Portafoglio</p>
                    <p style="margin: 12px 0 0 0; font-size: 12px; color: #6366f1; font-family: monospace;">Generato il ${dateStr} alle ${timeStr}</p>
                </div>

                <!-- MACRO METRICS GRID -->
                <div style="display: table; width: 100%; border-collapse: separate; border-spacing: 12px 0; margin: 0 -12px 24px -12px;">
                    <div style="display: table-row;">
                        <!-- Patrimonio Netto Globale -->
                        <div style="display: table-cell; width: 25%; background: linear-gradient(135deg, rgba(255,255,255,0.02) 0%, rgba(16,185,129,0.04) 100%); border: 1px solid rgba(16,185,129,0.2); border-radius: 12px; padding: 16px; text-align: left; vertical-align: top;">
                            <span style="font-size: 11px; color: #10b981; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; display: block; margin-bottom: 4px;">Patrimonio Netto</span>
                            <strong style="font-size: 18px; color: #fff; font-family: monospace; display: block; word-break: break-all;">${formatEuro(globalTotal)}</strong>
                        </div>
                        <!-- Liquidità Conti -->
                        <div style="display: table-cell; width: 25%; background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.06); border-radius: 12px; padding: 16px; text-align: left; vertical-align: top;">
                            <span style="font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; display: block; margin-bottom: 4px;">Liquidità Conti</span>
                            <strong style="font-size: 18px; color: #10b981; font-family: monospace; display: block;">${formatEuro(availableLiquidity)}</strong>
                        </div>
                        <!-- Investito PAC -->
                        <div style="display: table-cell; width: 25%; background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.06); border-radius: 12px; padding: 16px; text-align: left; vertical-align: top;">
                            <span style="font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; display: block; margin-bottom: 4px;">Investito PAC</span>
                            <strong style="font-size: 18px; color: #60a5fa; font-family: monospace; display: block;">${formatEuro(totalCurrent)}</strong>
                        </div>
                        <!-- Net P&L PAC -->
                        <div style="display: table-cell; width: 25%; background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.06); border-radius: 12px; padding: 16px; text-align: left; vertical-align: top;">
                            <span style="font-size: 11px; color: #94a3b8; text-transform: uppercase; font-weight: 700; letter-spacing: 0.5px; display: block; margin-bottom: 4px;">P&L PAC</span>
                            <strong style="font-size: 16px; font-family: monospace; color: ${netPnL >= 0 ? '#10b981' : '#ef4444'}; display: block;">
                                ${netPnL >= 0 ? '+' : ''}${formatEuro(netPnL)}
                                <span style="font-size: 11px; display: block; font-weight: 400; color: #94a3b8; margin-top: 2px;">(${percPnL.toFixed(2)}%)</span>
                            </strong>
                        </div>
                    </div>
                </div>

                <!-- PORTAFOGLIO BPM -->
                <div style="background: #0d0f18; border: 1px solid rgba(255,255,255,0.06); border-radius: 14px; padding: 20px; margin-bottom: 24px; box-shadow: 0 4px 12px rgba(0,0,0,0.35);">
                    <h2 style="margin-top: 0; margin-bottom: 16px; font-size: 16px; font-weight: 700; color: #fff; display: flex; align-items: center; gap: 8px;">
                        <span>🏛️</span> Portafoglio BPM
                    </h2>
                    <div style="overflow-x: auto;">
                        <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
                            <thead>
                                <tr style="border-bottom: 2px solid rgba(255,255,255,0.1); color: #94a3b8; font-weight: 600;">
                                    <th style="padding: 10px 8px;">Asset</th>
                                    <th style="padding: 10px 8px; text-align: right;">Lotti</th>
                                    <th style="padding: 10px 8px; text-align: right;">PMC</th>
                                    <th style="padding: 10px 8px; text-align: right;">Prezzo</th>
                                    <th style="padding: 10px 8px; text-align: right;">Valore</th>
                                    <th style="padding: 10px 8px; text-align: right;">Peso BPM</th>
                                    <th style="padding: 10px 8px; text-align: right;">Target</th>
                                    <th style="padding: 10px 8px; text-align: right;">Gap</th>
                                    <th style="padding: 10px 8px; text-align: center;">Trend</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${bpmRowsHtml}
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- PORTAFOGLIO TRADE REPUBLIC -->
                <div style="background: #0d0f18; border: 1px solid rgba(255,255,255,0.06); border-radius: 14px; padding: 20px; margin-bottom: 24px; box-shadow: 0 4px 12px rgba(0,0,0,0.35);">
                    <h2 style="margin-top: 0; margin-bottom: 16px; font-size: 16px; font-weight: 700; color: #fff; display: flex; align-items: center; gap: 8px;">
                        <span>📈</span> Portafoglio Trade Republic
                    </h2>
                    <div style="overflow-x: auto;">
                        <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
                            <thead>
                                <tr style="border-bottom: 2px solid rgba(255,255,255,0.1); color: #94a3b8; font-weight: 600;">
                                    <th style="padding: 10px 8px;">Asset</th>
                                    <th style="padding: 10px 8px; text-align: right;">Lotti</th>
                                    <th style="padding: 10px 8px; text-align: right;">PMC</th>
                                    <th style="padding: 10px 8px; text-align: right;">Prezzo</th>
                                    <th style="padding: 10px 8px; text-align: right;">Valore</th>
                                    <th style="padding: 10px 8px; text-align: right;">Peso TR</th>
                                    <th style="padding: 10px 8px; text-align: right;">Target</th>
                                    <th style="padding: 10px 8px; text-align: right;">Gap</th>
                                    <th style="padding: 10px 8px; text-align: center;">Trend</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${trRowsHtml}
                            </tbody>
                        </table>
                    </div>
                    <div style="margin-top: 14px; font-size: 11px; color: #64748b; text-align: right;">
                        * Commissioni totali cumulate dei broker: <strong>${formatEuro(allCommissions)}</strong>
                    </div>
                </div>

                <!-- LIQUIDITÀ CONTI E WALLETS -->
                <div style="background: #0d0f18; border: 1px solid rgba(255,255,255,0.06); border-radius: 14px; padding: 20px; margin-bottom: 24px; box-shadow: 0 4px 12px rgba(0,0,0,0.35);">
                    <h2 style="margin-top: 0; margin-bottom: 16px; font-size: 16px; font-weight: 700; color: #fff; display: flex; align-items: center; gap: 8px;">
                        <span>🏦</span> Situazione Conti Bancari & Liquidità
                    </h2>
                    <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                        <thead>
                            <tr style="border-bottom: 2px solid rgba(255,255,255,0.1); color: #94a3b8; font-weight: 600; text-align: left;">
                                <th style="padding: 10px 8px;">Conto / Wallet</th>
                                <th style="padding: 10px 8px;">Tipologia</th>
                                <th style="padding: 10px 8px; text-align: right;">Saldo Disponibile</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${walletRowsHtml}
                        </tbody>
                    </table>
                </div>

                <!-- STORICO RECENTE PAC -->
                <div style="background: #0d0f18; border: 1px solid rgba(255,255,255,0.06); border-radius: 14px; padding: 20px; margin-bottom: 24px; box-shadow: 0 4px 12px rgba(0,0,0,0.35);">
                    <h2 style="margin-top: 0; margin-bottom: 16px; font-size: 16px; font-weight: 700; color: #fff; display: flex; align-items: center; gap: 8px;">
                        <span>📜</span> Ultimi Ordini PAC Eseguiti
                    </h2>
                    <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
                        <thead>
                            <tr style="border-bottom: 2px solid rgba(255,255,255,0.1); color: #94a3b8; font-weight: 600; text-align: left;">
                                <th style="padding: 10px 8px;">Data</th>
                                <th style="padding: 10px 8px;">Mese Rif.</th>
                                <th style="padding: 10px 8px;">Broker</th>
                                <th style="padding: 10px 8px; text-align: right;">Importo Totale</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${historyRowsHtml}
                        </tbody>
                    </table>
                </div>

                <!-- FOOTER -->
                <div style="border-top: 1px solid rgba(255,255,255,0.06); padding-top: 16px; text-align: center;">
                    <p style="color: #64748b; font-size: 11px; margin: 0; letter-spacing: 0.3px;">
                        Generato automaticamente da <strong>OdusIA Investment Agent</strong> &bull; Senior Travel-Tech Ecosystem
                    </p>
                </div>
            </div>
        </body>
        </html>
        `;

        const mailResult = await sendSummaryEmail({
            subject: `Riepilogo Portafoglio OdusIA - ${formatEuro(globalTotal)}`,
            htmlContent
        });

        res.json(mailResult);

    } catch (error) {
        console.error("Errore invio riepilogo email:", error);
        res.status(500).json({ error: error.message });
    }
});

// ── Analytics Report Email ────────────────────────────────────────────────────
app.post('/api/v2/send-analytics-email', async (req, res) => {
    try {
        const {
            totalInterestAll = 0, totalFeesAll = 0, netBenefit = 0,
            nMonths = 0, avgInterest = 0, avgFees = 0,
            walletInterestTotals = {}, walletFeeTotals = {},
            allMonths = [], interestValues = [], feeValues = [], interestDelta = [],
            theoreticalAnnualAna = 0, theoreticalToDateAna = 0, interestDeltavsTheory = 0,
            dayOfYearAna = 0,
            walletMap = {}
        } = req.body;

        const fmt = (val) => new Intl.NumberFormat('it-IT', {
            style: 'currency', currency: 'EUR',
            minimumFractionDigits: 2, maximumFractionDigits: 2
        }).format(val || 0);

        const monthNames = ['Gen','Feb','Mar','Apr','Mag','Giu','Lug','Ago','Set','Ott','Nov','Dic'];
        const shortLabel = (ym) => {
            const [y, m] = ym.split('-');
            return `${monthNames[parseInt(m)-1]} ${y.slice(2)}`;
        };

        const now = new Date();
        const reportDate = now.toLocaleDateString('it-IT', { day:'2-digit', month:'long', year:'numeric' });

        // KPI rows
        const effPct = totalInterestAll > 0 ? ((netBenefit / totalInterestAll) * 100).toFixed(0) : 0;

        // Per-wallet interest rows
        const intBreakdown = Object.entries(walletInterestTotals)
            .sort((a,b) => b[1]-a[1])
            .map(([wid, tot]) => {
                const w = walletMap[wid] || {};
                const rate = w.interestRate ? ` (${w.interestRate}%)` : '';
                return `<tr>
                    <td style="padding:7px 12px; color:#e2e8f0;">${w.accountName || wid}</td>
                    <td style="padding:7px 12px; color:#94a3b8;">${w.name || ''}${rate}</td>
                    <td style="padding:7px 12px; text-align:right; color:#10b981; font-weight:700;">+${fmt(tot)}</td>
                </tr>`;
            }).join('') || '<tr><td colspan="3" style="padding:7px; color:#475569; text-align:center;">Nessun dato</td></tr>';

        const feeBreakdown = Object.entries(walletFeeTotals)
            .sort((a,b) => b[1]-a[1])
            .map(([wid, tot]) => {
                const w = walletMap[wid] || {};
                return `<tr>
                    <td style="padding:7px 12px; color:#e2e8f0;">${w.accountName || wid}</td>
                    <td style="padding:7px 12px; color:#94a3b8;">${w.name || ''}</td>
                    <td style="padding:7px 12px; text-align:right; color:#ef4444; font-weight:700;">-${fmt(tot)}</td>
                </tr>`;
            }).join('') || '<tr><td colspan="3" style="padding:7px; color:#475569; text-align:center;">Nessun dato</td></tr>';

        // Monthly history (last 12)
        const recentMonths = allMonths.slice(-12);
        const monthRows = recentMonths.map((m) => {
            const idx = allMonths.indexOf(m);
            const intVal = interestValues[idx] || 0;
            const feeVal = feeValues[idx] || 0;
            const net = intVal - feeVal;
            const delta = interestDelta[idx] || 0;
            const deltaStr = delta > 0 ? `▲ +${fmt(delta)}` : (delta < 0 ? `▼ ${fmt(delta)}` : '—');
            const netColor = net >= 0 ? '#10b981' : '#ef4444';
            const deltaColor = delta > 0 ? '#10b981' : (delta < 0 ? '#ef4444' : '#94a3b8');
            return `<tr style="border-bottom:1px solid rgba(255,255,255,0.05);">
                <td style="padding:7px 12px; color:#94a3b8; font-weight:600;">${shortLabel(m)}</td>
                <td style="padding:7px 12px; text-align:right; color:#10b981;">+${fmt(intVal)}</td>
                <td style="padding:7px 12px; text-align:right; color:#ef4444;">-${fmt(feeVal)}</td>
                <td style="padding:7px 12px; text-align:right; color:${netColor}; font-weight:700;">${net>=0?'+':''}${fmt(net)}</td>
                <td style="padding:7px 12px; text-align:right; color:${deltaColor}; font-size:11px;">${deltaStr}</td>
            </tr>`;
        }).join('') || '<tr><td colspan="5" style="padding:10px; color:#475569; text-align:center;">Nessun dato</td></tr>';

        const htmlContent = `<!DOCTYPE html>
        <html lang="it">
        <head><meta charset="UTF-8"><title>Report Interessi & Spese Conti</title></head>
        <body style="margin:0;padding:0;background:#0d1117;font-family:'Segoe UI',Arial,sans-serif;">
        <div style="max-width:680px;margin:30px auto;background:#161b22;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);">

            <!-- Header -->
            <div style="background:linear-gradient(135deg,#1e3a5f 0%,#0f2027 100%);padding:32px 36px;border-bottom:1px solid rgba(59,130,246,0.3);">
                <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#3b82f6;margin-bottom:6px;font-weight:700;">OdusIA · Investment Agent</div>
                <h1 style="margin:0;font-size:22px;color:#fff;font-weight:800;">📈 Report Interessi &amp; Spese Conti</h1>
                <p style="margin:6px 0 0;font-size:13px;color:#64748b;">Generato il ${reportDate} — ${nMonths} mesi tracciati</p>
            </div>

            <!-- KPI Strip: 6 cols -->
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0;border-bottom:1px solid rgba(255,255,255,0.06);">
                <div style="padding:16px 12px;text-align:center;border-right:1px solid rgba(255,255,255,0.06);">
                    <div style="font-size:10px;color:#10b981;text-transform:uppercase;font-weight:700;margin-bottom:4px;">Interessi Reali</div>
                    <div style="font-size:17px;font-weight:800;color:#10b981;">+${fmt(totalInterestAll)}</div>
                    <div style="font-size:10px;color:#475569;margin-top:2px;">Media ${fmt(avgInterest)}/mese</div>
                </div>
                <div style="padding:16px 12px;text-align:center;border-right:1px solid rgba(255,255,255,0.06);">
                    <div style="font-size:10px;color:#ef4444;text-transform:uppercase;font-weight:700;margin-bottom:4px;">Costi Conti</div>
                    <div style="font-size:17px;font-weight:800;color:#ef4444;">-${fmt(totalFeesAll)}</div>
                    <div style="font-size:10px;color:#475569;margin-top:2px;">Media ${fmt(avgFees)}/mese</div>
                </div>
                <div style="padding:16px 12px;text-align:center;">
                    <div style="font-size:10px;color:#6366f1;text-transform:uppercase;font-weight:700;margin-bottom:4px;">Netto (Int. &minus; Costi)</div>
                    <div style="font-size:17px;font-weight:800;color:${netBenefit>=0?'#10b981':'#ef4444'}">${netBenefit>=0?'+':''}${fmt(netBenefit)}</div>
                    <div style="font-size:10px;color:#475569;margin-top:2px;">Interessi − Costi</div>
                </div>
            </div>
            <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:0;border-bottom:1px solid rgba(255,255,255,0.06);">
                <div style="padding:16px 12px;text-align:center;border-right:1px solid rgba(255,255,255,0.06);">
                    <div style="font-size:10px;color:#3b82f6;text-transform:uppercase;font-weight:700;margin-bottom:4px;">⚡ Teorico Annuo</div>
                    <div style="font-size:17px;font-weight:800;color:#3b82f6;">+${fmt(theoreticalAnnualAna)}</div>
                    <div style="font-size:10px;color:#475569;margin-top:2px;">Da tassi remunerazione conti</div>
                </div>
                <div style="padding:16px 12px;text-align:center;border-right:1px solid rgba(255,255,255,0.06);">
                    <div style="font-size:10px;color:#8b5cf6;text-transform:uppercase;font-weight:700;margin-bottom:4px;">Teorico Pro-Rata</div>
                    <div style="font-size:17px;font-weight:800;color:#8b5cf6;">+${fmt(theoreticalToDateAna)}</div>
                    <div style="font-size:10px;color:#475569;margin-top:2px;">Stima a oggi (${dayOfYearAna} gg/365)</div>
                </div>
                <div style="padding:16px 12px;text-align:center;">
                    <div style="font-size:10px;color:#f59e0b;text-transform:uppercase;font-weight:700;margin-bottom:4px;">Δ Reale vs Teorico</div>
                    <div style="font-size:17px;font-weight:800;color:${interestDeltavsTheory>=0?'#10b981':'#ef4444'}">${interestDeltavsTheory>=0?'+':''}${fmt(interestDeltavsTheory)}</div>
                    <div style="font-size:10px;color:#475569;margin-top:2px;">${interestDeltavsTheory>=0?'Hai superato la stima teorica':'Sotto la stima teorica'}</div>
                </div>
            </div>

            <!-- Monthly Table -->
            <div style="padding:24px 28px;">
                <h2 style="font-size:14px;color:#e2e8f0;font-weight:700;margin:0 0 12px;">📅 Storico Mensile (ultimi 12 mesi)</h2>
                <table style="width:100%;border-collapse:collapse;font-size:12px;">
                    <thead><tr style="border-bottom:2px solid rgba(255,255,255,0.1);">
                        <th style="padding:7px 12px;text-align:left;color:#475569;font-weight:600;">Mese</th>
                        <th style="padding:7px 12px;text-align:right;color:#10b981;font-weight:600;">Interessi</th>
                        <th style="padding:7px 12px;text-align:right;color:#ef4444;font-weight:600;">Costi</th>
                        <th style="padding:7px 12px;text-align:right;color:#6366f1;font-weight:600;">Netto</th>
                        <th style="padding:7px 12px;text-align:right;color:#94a3b8;font-weight:600;">Δ vs prec.</th>
                    </tr></thead>
                    <tbody>${monthRows}</tbody>
                </table>
            </div>

            <!-- Breakdown per Conto -->
            <div style="padding:0 28px 24px;display:grid;grid-template-columns:1fr 1fr;gap:20px;">
                <div>
                    <h2 style="font-size:13px;color:#e2e8f0;font-weight:700;margin:0 0 10px;">🏦 Interessi per Conto</h2>
                    <table style="width:100%;border-collapse:collapse;font-size:11px;">
                        <thead><tr style="border-bottom:1px solid rgba(255,255,255,0.08);">
                            <th style="padding:5px 12px;text-align:left;color:#475569;">Banca</th>
                            <th style="padding:5px 12px;text-align:left;color:#475569;">Conto</th>
                            <th style="padding:5px 12px;text-align:right;color:#475569;">Totale</th>
                        </tr></thead>
                        <tbody>${intBreakdown}</tbody>
                    </table>
                </div>
                <div>
                    <h2 style="font-size:13px;color:#e2e8f0;font-weight:700;margin:0 0 10px;">💸 Costi per Conto</h2>
                    <table style="width:100%;border-collapse:collapse;font-size:11px;">
                        <thead><tr style="border-bottom:1px solid rgba(255,255,255,0.08);">
                            <th style="padding:5px 12px;text-align:left;color:#475569;">Banca</th>
                            <th style="padding:5px 12px;text-align:left;color:#475569;">Conto</th>
                            <th style="padding:5px 12px;text-align:right;color:#475569;">Totale</th>
                        </tr></thead>
                        <tbody>${feeBreakdown}</tbody>
                    </table>
                </div>
            </div>

            <!-- Footer -->
            <div style="background:#0d1117;padding:16px 28px;border-top:1px solid rgba(255,255,255,0.06);text-align:center;">
                <p style="color:#475569;font-size:11px;margin:0;">Generato automaticamente da <strong>OdusIA Investment Agent</strong></p>
            </div>
        </div>
        </body>
        </html>`;

        const mailResult = await sendSummaryEmail({
            subject: `📈 Report Interessi & Spese Conti — ${reportDate}`,
            htmlContent
        });

        res.json(mailResult);

    } catch (error) {
        console.error('Errore invio analytics email:', error);
        res.status(500).json({ error: error.message });
    }
});


const PORT = process.env.PORT || 3000;
if (require.main === module) {
    app.listen(PORT, () => {
        console.log("==========================================");
        console.log(`🚀 [ODUS-IA] SERVER V2.1 ACTIVE ON PORT ${PORT}`);
        console.log("   REBALANCING LOGIC: DETAILED GAPS ENABLED");
        console.log("==========================================");
    });
}

module.exports = { 
    app, 
    generateWithFallback,
    setGoogleGenerativeAI: (newClass) => { GoogleGenerativeAI = newClass; },
    setYahooFinance: (newInstance) => { yahooFinance = newInstance; }
};
