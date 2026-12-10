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
    smallcap: { lots: 0, isin: 'IE000VAHT5T0', pmc: 0, commission: 0 },
    dividend: { lots: 0, isin: 'IE00BK5BR626', pmc: 0, commission: 0 },
    scv_us: { lots: 0, isin: 'IE00BSPLC413', pmc: 0, commission: 0 },
    scv_eu: { lots: 0, isin: 'IE00BSPLC298', pmc: 0, commission: 0 },
    bond: { lots: 2083, isin: 'IE00BDBRDM35', pmc: 4.85, commission: 0 },
    overnight: { lots: 0, isin: 'LU0290358497', pmc: 0, commission: 0 },
    gold: { lots: 49, isin: 'IE00B4ND3602', pmc: 74.5, commission: 0 },
    cash: 0,
    totalCommissions: 211
  },
  traderepublic: {
    equity: { lots: 0, isin: 'IE00BK5BQT80', pmc: 0, commission: 0 },
    smallcap: { lots: 0, isin: 'IE000VAHT5T0', pmc: 0, commission: 0 },
    dividend: { lots: 0, isin: 'IE00BK5BR626', pmc: 0, commission: 0 },
    scv_us: { lots: 0, isin: 'IE00BSPLC413', pmc: 0, commission: 0 },
    scv_eu: { lots: 0, isin: 'IE00BSPLC298', pmc: 0, commission: 0 },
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
  prices: { equity: 166.28, smallcap: 4.285, dividend: 93.30, scv_us: 85.10, scv_eu: 70.67, bond: 4.8875, overnight: 149.9881, gold: 76.53 },
  isinPrices: {
    'IE000VAHT5T0': 4.285,
    'IE00BK5BQT80': 166.28,
    'IE00BK5BR626': 93.30,
    'IE00BSPLC413': 85.10,
    'IE00BSPLC298': 70.67,
    'IE00BMVB5R75': 43.82,
    'IE00B4L5Y983': 103.50,
    'IE00BDBRDM35': 4.8875,
    'IE00B4ND3602': 76.53,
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
    dividend: { trend: 0, vol: 'low', dd: 'shallow' },
    scv_us: { trend: 0, vol: 'medium', dd: 'shallow' },
    scv_eu: { trend: 0, vol: 'medium', dd: 'shallow' },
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
    try {
        fs.renameSync(tmpPath, filePath);
    } catch (e) {
        if (e.code === 'EPERM' || e.code === 'EBUSY') {
            fs.copyFileSync(tmpPath, filePath);
            try { fs.unlinkSync(tmpPath); } catch (_) {}
        } else {
            throw e;
        }
    }
    if (backupPath) {
        try {
            const tmpBackup = `${backupPath}.tmp`;
            fs.writeFileSync(tmpBackup, jsonData, 'utf8');
            try {
                fs.renameSync(tmpBackup, backupPath);
            } catch (e) {
                if (e.code === 'EPERM' || e.code === 'EBUSY') {
                    fs.copyFileSync(tmpBackup, backupPath);
                    try { fs.unlinkSync(tmpBackup); } catch (_) {}
                }
            }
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
              gold: { lots: 0, isin: 'IE00B4ND3602', pmc: 0, commission: 0 },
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

// Migration: assicura il nuovo ETF Vanguard FTSE Global All-Cap (IE000VAHT5T0)
function ensureTradeRepublicSmallCap() {
  let updated = false;
  ['bpm', 'traderepublic'].forEach(brokerKey => {
    if (currentPortfolio[brokerKey]?.smallcap) {
      if (currentPortfolio[brokerKey].smallcap.isin !== 'IE000VAHT5T0') {
        currentPortfolio[brokerKey].smallcap.isin = 'IE000VAHT5T0';
        updated = true;
      }
    }
  });
  if (currentPortfolio.traderepublic?.equity) {
    if (currentPortfolio.traderepublic.equity.isin === 'IE000VAHT5T0') {
      currentPortfolio.traderepublic.equity.isin = 'IE00BK5BQT80';
      updated = true;
    }
  }
  if (marketData?.isinPrices) {
    delete marketData.isinPrices['IE000F354Q61'];
    delete marketData.isinPrices['IE00BSPLC413'];
    delete marketData.isinPrices['IE00BF4RFH31'];
    if (!marketData.isinPrices['IE000VAHT5T0'] || marketData.isinPrices['IE000VAHT5T0'] > 50) {
      marketData.isinPrices['IE000VAHT5T0'] = 4.285;
      marketData.isinPrices['IE00VAHT5T0'] = 4.285;
    }
    if (marketData.prices) {
      marketData.prices.smallcap = marketData.isinPrices['IE000VAHT5T0'] || 4.285;
    }
    updated = true;
  }
  return updated;
}

if (ensureTradeRepublicSmallCap()) saveData();

function ensureTradeRepublicSatellites() {
  let updated = false;
  if (!currentPortfolio.traderepublic) currentPortfolio.traderepublic = {};

  // Aggiunge VHYA (IE00BK5BR626), ZPRV USA Small Cap Value (IE00BSPLC413) e ZPRX Europe Small Cap Value (IE00BSPLC298) su Trade Republic
  if (!currentPortfolio.traderepublic.dividend) {
    currentPortfolio.traderepublic.dividend = {
      lots: 0,
      isin: 'IE00BK5BR626',
      pmc: 0,
      commission: 0
    };
    updated = true;
  }
  if (!currentPortfolio.traderepublic.scv_us) {
    currentPortfolio.traderepublic.scv_us = {
      lots: 0,
      isin: 'IE00BSPLC413',
      pmc: 0,
      commission: 0
    };
    updated = true;
  }
  if (!currentPortfolio.traderepublic.scv_eu) {
    currentPortfolio.traderepublic.scv_eu = {
      lots: 0,
      isin: 'IE00BSPLC298',
      pmc: 0,
      commission: 0
    };
    updated = true;
  }

  // Rimuove Managed Futures (DBMFE) e Japan IMI (SJPA) dai broker se a 0 lotti
  ['bpm', 'traderepublic'].forEach(bk => {
    if (currentPortfolio[bk]?.managedfutures && !(currentPortfolio[bk].managedfutures.lots > 0)) {
      delete currentPortfolio[bk].managedfutures;
      updated = true;
    }
    if (currentPortfolio[bk]?.japan && !(currentPortfolio[bk].japan.lots > 0)) {
      delete currentPortfolio[bk].japan;
      updated = true;
    }
  });

  if (!marketData.prices) marketData.prices = {};
  if (marketData.prices.managedfutures !== undefined) {
    delete marketData.prices.managedfutures;
    updated = true;
  }
  if (marketData.prices.japan !== undefined) {
    delete marketData.prices.japan;
    updated = true;
  }
  if (!marketData.prices.dividend) {
    marketData.prices.dividend = 93.30;
    updated = true;
  }
  if (!marketData.prices.scv_us) {
    marketData.prices.scv_us = 85.10;
    updated = true;
  }
  if (!marketData.prices.scv_eu) {
    marketData.prices.scv_eu = 70.67;
    updated = true;
  }

  if (!marketData.isinPrices) marketData.isinPrices = {};
  if (marketData.isinPrices['LU2951555403'] !== undefined) {
    delete marketData.isinPrices['LU2951555403'];
    updated = true;
  }
  if (marketData.isinPrices['IE00B4L5YX21'] !== undefined) {
    delete marketData.isinPrices['IE00B4L5YX21'];
    updated = true;
  }
  if (!marketData.isinPrices['IE00BK5BR626']) {
    marketData.isinPrices['IE00BK5BR626'] = 93.30;
    updated = true;
  }
  if (!marketData.isinPrices['IE00BSPLC413']) {
    marketData.isinPrices['IE00BSPLC413'] = 85.10;
    updated = true;
  }
  if (!marketData.isinPrices['IE00BSPLC298']) {
    marketData.isinPrices['IE00BSPLC298'] = 70.67;
    updated = true;
  }

  if (!marketData.signals) marketData.signals = {};
  if (marketData.signals.managedfutures !== undefined) {
    delete marketData.signals.managedfutures;
    updated = true;
  }
  if (marketData.signals.japan !== undefined) {
    delete marketData.signals.japan;
    updated = true;
  }
  if (!marketData.signals.dividend) {
    marketData.signals.dividend = { trend: 1, vol: 'low', dd: 'shallow' };
    updated = true;
  }
  if (!marketData.signals.scv_us) {
    marketData.signals.scv_us = { trend: 1, vol: 'medium', dd: 'shallow' };
    updated = true;
  }
  if (!marketData.signals.scv_eu) {
    marketData.signals.scv_eu = { trend: 1, vol: 'medium', dd: 'shallow' };
    updated = true;
  }
  return updated;
}

if (ensureTradeRepublicSatellites()) saveData();

function ensureAllianzDossiers() {
  let updated = false;
  if (!currentPortfolio.allianz) {
    currentPortfolio.allianz = {};
    updated = true;
  }
  if (!currentPortfolio.allianz.fidelity) {
    currentPortfolio.allianz.fidelity = {
      name: "561827 - FIDELITY (PIC)",
      tipologia: "PIC",
      totalValue: 29556.66,
      totalInvested: 20566.20,
      lastUpdate: new Date().toISOString(),
      reportUrl: "",
      assets: {
        "LU0528228157": {
          id: "fid_demographics",
          name: "FID GLOBAL DEMOGRAPHICS FUND EURO HDG",
          isin: "LU0528228157",
          ticker: "0P0000XA12.F",
          category: "equity",
          assetClass: "Azionario Globale Tematico",
          value: 5304.04,
          plusMinusPct: 33.02,
          invested: 3987.40,
          lots: 187.55,
          price: 28.28,
          pmc: 21.26,
          reportUrl: "",
          notes: ""
        },
        "LU1366333174": {
          id: "fid_focus",
          name: "FID GLOBAL FOCUS FUND EUR HDG",
          isin: "LU1366333174",
          ticker: "0P00018088.F",
          category: "equity",
          assetClass: "Azionario Globale Focus",
          value: 5663.69,
          plusMinusPct: 42.04,
          invested: 3987.40,
          lots: 256.16,
          price: 22.11,
          pmc: 15.57,
          reportUrl: "",
          notes: ""
        },
        "LU0115773425": {
          id: "fid_technology",
          name: "FID GLOBAL TECHNOLOGY EUR",
          isin: "LU0115773425",
          ticker: "FPIF.F",
          category: "equity",
          assetClass: "Azionario Tecnologia",
          value: 8442.88,
          plusMinusPct: 111.73,
          invested: 3987.57,
          lots: 97.39,
          price: 86.69,
          pmc: 40.94,
          reportUrl: "",
          notes: ""
        },
        "LU0251129895": {
          id: "fid_thematic",
          name: "FID GLOBAL THEMATIC OPPORTUNITIES EUR",
          isin: "LU0251129895",
          ticker: "XC4M.F",
          category: "equity",
          assetClass: "Azionario Tematico",
          value: 6043.26,
          plusMinusPct: 51.56,
          invested: 3987.37,
          lots: 174.17,
          price: 34.70,
          pmc: 22.89,
          reportUrl: "",
          notes: ""
        },
        "LU1038895451": {
          id: "fid_dividend",
          name: "FID GLOBAL DIVIDEND",
          isin: "LU1038895451",
          ticker: "0P00012BR9.F",
          category: "equity",
          assetClass: "Azionario Globale Dividendi",
          investmentDate: "2026-12-07",
          initialNominal: 4616.46,
          value: 4609.21,
          plusMinusPct: -0.16,
          invested: 4616.46,
          lots: 146.65,
          price: 31.43,
          pmc: 31.48,
          reportUrl: "",
          notes: "Switch da FID WATER & WASTE (LU1915587072) il 07/12/2026 — Giroconto € 4.616,46"
        }
      }
    };
    updated = true;
  }

  // Idempotent migration: switch FID WATER & WASTE (LU1915587072) -> FID GLOBAL DIVIDEND (LU1038895451)
  if (currentPortfolio.allianz.fidelity?.assets?.['LU1915587072']) {
    delete currentPortfolio.allianz.fidelity.assets['LU1915587072'];
    if (currentPortfolio.allianz.fidelity.funds) {
      delete currentPortfolio.allianz.fidelity.funds['fid_water'];
    }
    if (!currentPortfolio.allianz.fidelity.assets['LU1038895451']) {
      currentPortfolio.allianz.fidelity.assets['LU1038895451'] = {
        id: "fid_dividend",
        name: "FID GLOBAL DIVIDEND",
        isin: "LU1038895451",
        ticker: "0P00012BR9.F",
        category: "equity",
        assetClass: "Azionario Globale Dividendi",
        investmentDate: "2026-12-07",
        initialNominal: 4616.46,
        value: 4609.21,
        plusMinusPct: -0.16,
        invested: 4616.46,
        lots: 146.65,
        price: 31.43,
        pmc: 31.48,
        reportUrl: "",
        notes: "Switch da FID WATER & WASTE (LU1915587072) il 07/12/2026 — Giroconto € 4.616,46"
      };
    }
    const assetsArr = Object.values(currentPortfolio.allianz.fidelity.assets);
    const totalVal = assetsArr.reduce((s, a) => s + (Number(a.value) || 0), 0);
    const totalInv = assetsArr.reduce((s, a) => s + (Number(a.invested) || 0), 0);
    currentPortfolio.allianz.fidelity.totalValue = Math.round(totalVal * 100) / 100;
    currentPortfolio.allianz.fidelity.totalInvested = Math.round(totalInv * 100) / 100;
    currentPortfolio.allianz.fidelity.gain = Math.round((totalVal - totalInv) * 100) / 100;
    currentPortfolio.allianz.fidelity.gainPercent = totalInv > 0 ? Math.round(((totalVal - totalInv) / totalInv) * 10000) / 100 : 0;
    if (marketData.isinPrices) {
      delete marketData.isinPrices['LU1915587072'];
      if (!marketData.isinPrices['LU1038895451']) marketData.isinPrices['LU1038895451'] = 31.43;
    }
    updated = true;
  }

  if (!currentPortfolio.allianz.challenge_pro) {
    currentPortfolio.allianz.challenge_pro = {
      name: "DARTA CHALLENGE PRO (CHP)",
      tipologia: "Unit-Linked Multiramo",
      totalValue: 36824.09,
      totalInvested: 30000.00,
      gain: 6824.09,
      gainPercent: 22.75,
      lastUpdate: new Date().toISOString(),
      reportUrl: "",
      allocation: {
        equity: {
          value: 25877.72,
          invested: 21041.98,
          gain: 4835.74,
          gainPercent: 22.98,
          percent: 70.28
        },
        bond: {
          value: 10946.37,
          invested: 8958.02,
          gain: 1988.35,
          gainPercent: 22.20,
          percent: 29.72
        }
      },
      assets: {
        "chp_algebris": {
          id: "chp_algebris",
          name: "CHP XC ALGEBRIS FIN INCOME",
          isin: "N/A",
          category: "bond",
          assetClass: "Obbligazionario Credito",
          macro: "Obbligazionario",
          value: 5962.96,
          invested: 4979.09,
          plusMinusPct: 19.76,
          weight: 16.19,
          lots: 1,
          price: 5962.96,
          pmc: 4979.09,
          reportUrl: "",
          notes: "Fondo interno assicurativo Darta - Credito Finanziario"
        },
        "chp_mg_hy": {
          id: "chp_mg_hy",
          name: "CHP XC M&G GLB FLOAT RATE HY",
          isin: "N/A",
          category: "bond",
          assetClass: "Obbligazionario High Yield",
          macro: "Obbligazionario",
          value: 4983.41,
          invested: 4978.93,
          plusMinusPct: 0.09,
          weight: 13.53,
          lots: 1,
          price: 4983.41,
          pmc: 4978.93,
          reportUrl: "",
          notes: "Fondo interno assicurativo Darta - High Yield Tasso Variabile"
        },
        "chp_metaverso": {
          id: "chp_metaverso",
          name: "CHP XT INVESCO METAVERSO E AI",
          isin: "N/A",
          category: "equity",
          assetClass: "Azionario Tematico Tech/AI",
          macro: "Azionario",
          value: 6433.15,
          invested: 4980.37,
          plusMinusPct: 29.17,
          weight: 17.47,
          lots: 1,
          price: 6433.15,
          pmc: 4980.37,
          reportUrl: "",
          notes: "Fondo interno assicurativo Darta - Metaverso & Intelligenza Artificiale"
        },
        "chp_space": {
          id: "chp_space",
          name: "CHP XT NB SPACE ECONOMY",
          isin: "N/A",
          category: "equity",
          assetClass: "Azionario Spazio & Tech",
          macro: "Azionario",
          value: 6525.21,
          invested: 4990.60,
          plusMinusPct: 30.75,
          weight: 17.72,
          lots: 1,
          price: 6525.21,
          pmc: 4990.60,
          reportUrl: "",
          notes: "Fondo interno assicurativo Darta - Space Economy"
        },
        "chp_robotics": {
          id: "chp_robotics",
          name: "CHP XT PICTET ROBOTICS",
          isin: "N/A",
          category: "equity",
          assetClass: "Azionario Robotica",
          macro: "Azionario",
          value: 7213.54,
          invested: 4983.45,
          plusMinusPct: 44.75,
          weight: 19.59,
          lots: 1,
          price: 7213.54,
          pmc: 4983.45,
          reportUrl: "",
          notes: "Fondo interno assicurativo Darta - Robotica & Automazione"
        },
        "chp_energy": {
          id: "chp_energy",
          name: "CHP XT PIMCO MLP ENERGY INFR",
          isin: "N/A",
          category: "equity",
          assetClass: "Azionario Real Asset / Energia",
          macro: "Azionario",
          value: 5705.82,
          invested: 4980.64,
          plusMinusPct: 14.58,
          weight: 15.50,
          lots: 1,
          price: 5705.82,
          pmc: 4980.64,
          reportUrl: "",
          notes: "Fondo interno assicurativo Darta - Infrastrutture Energetiche & MLP"
        }
      }
    };
    updated = true;
  }

  if (!currentPortfolio.allianz.pension_fund) {
    currentPortfolio.allianz.pension_fund = {
      id: "allianz_insieme",
      name: "FONDO PENSIONE APERTO ALLIANZ INSIEME",
      tipologia: "Previdenza Complementare (Fondo Pensione Aperto)",
      linea: "Linea Azionaria (100% Azionario)",
      category: "equity",
      startDate: "2022-05-11",
      totalValue: 44300.0,
      personalContributions: 12800.0,
      tfrContributions: 25000.0,
      accruedInterest: 6500.0,
      totalInvested: 37800.0,
      gain: 6500.0,
      gainPercent: 17.20,
      annualTaxLimit: 5300.0,
      deductibleTaxShieldPct: 43.0,
      lastUpdate: new Date().toISOString(),
      notes: "Fondo pensione aperto Allianz Insieme: adesione 11/05/2022, versamenti volontari deducibili IRPEF al 43%, quota TFR conferita dall'azienda e rivalutazione linea azionaria.",
      contributionsHistory: [
        { id: "tfr_init", date: "2022-05-11T00:00:00.000Z", type: "tfr", amount: 25000.0, note: "Quota TFR complessiva conferita da inizio rapporto (11/05/2022)" },
        { id: "vol_init", date: "2022-05-11T00:00:00.000Z", type: "voluntary", amount: 12800.0, note: "Versamenti volontari personali deducibili IRPEF" }
      ]
    };
    updated = true;
  }

  if (currentPortfolio.allianz?.challenge_pro && (!currentPortfolio.allianz.challenge_pro.history || !Array.isArray(currentPortfolio.allianz.challenge_pro.history) || currentPortfolio.allianz.challenge_pro.history.length === 0)) {
    currentPortfolio.allianz.challenge_pro.history = [
      { date: "2024-11-25", value: 30000.00, invested: 29893.08, notes: "Sottoscrizione Iniziale Polizza" },
      { date: "2025-06-30", value: 32450.00, invested: 29893.08, notes: "Rivalutazione Semestrale 2025" },
      { date: "2025-12-31", value: 34680.00, invested: 29893.08, notes: "Rendiconto Annuale 2025" },
      { date: "2026-06-30", value: 35900.00, invested: 29893.08, notes: "Rivalutazione Giugno 2026" },
      { date: "2026-10-25", value: Number(currentPortfolio.allianz.challenge_pro.totalValue) || 36824.09, invested: 29893.08, notes: "Estratto Conto Aggiornato" }
    ];
    updated = true;
  }

  return updated;
}

function ensureAllianzFidelity() {
  return ensureAllianzDossiers();
}

if (ensureAllianzDossiers()) saveData();

function getCombinedPortfolioResponse() {
  const ASSETS = ['equity', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'bond', 'overnight', 'gold'];
  const resObj = { ...currentPortfolio };
  
  // Aggregate flat properties for legacy API callers and unit tests
  ASSETS.forEach(a => {
    const bpmAsset = currentPortfolio.bpm?.[a] || { lots: 0, pmc: 0, isin: 'N/A' };
    const trAsset = currentPortfolio.traderepublic?.[a] || { lots: 0, pmc: 0, isin: 'N/A' };
    const totalLots = (bpmAsset.lots || 0) + (trAsset.lots || 0);
    const avgPmc = totalLots > 0 
      ? ((bpmAsset.lots * bpmAsset.pmc) + (trAsset.lots * trAsset.pmc)) / totalLots 
      : bpmAsset.pmc || trAsset.pmc || 0;

    const chosenIsin = a === 'smallcap' ? 'IE000VAHT5T0'
      : (a === 'dividend' ? 'IE00BK5BR626'
      : (a === 'scv_us' ? 'IE00BSPLC413'
      : (a === 'scv_eu' ? 'IE00BSPLC298'
      : ((bpmAsset.isin && bpmAsset.isin !== 'N/A') ? bpmAsset.isin : (trAsset.isin || 'N/A')))));

    resObj[a] = {
      lots: totalLots,
      isin: chosenIsin,
      pmc: Math.round(avgPmc * 100) / 100,
      commission: (bpmAsset.commission || 0) + (trAsset.commission || 0)
    };
  });

  resObj.cash = (currentPortfolio.bpm?.cash || 0) + (currentPortfolio.traderepublic?.cash || 0);
  resObj.totalCommissions = (currentPortfolio.bpm?.totalCommissions || 0) + (currentPortfolio.traderepublic?.totalCommissions || 0);

  const btpData = currentPortfolio.btp || {
    btp1: { id: 'btp1', name: 'BTP Valore (Ottobre 2023)', nominal: 20000, isin: 'IT0005565400' },
    btp2: { id: 'btp2', name: 'BTP Valore (Ottobre 2025)', nominal: 50000, isin: 'IT0005672024' },
    btp3: { id: 'btp3', name: 'BTP Valore (Ottobre 2026)', nominal: 30000, isin: 'IT0005735201' },
    totalNominal: 100000
  };
  resObj.btp = btpData;
  resObj.totalBtpNominal = btpData.totalNominal || 100000;

  resObj.allianz = currentPortfolio.allianz || {};
  let totalAllianz = 0;
  if (currentPortfolio.allianz) {
    Object.values(currentPortfolio.allianz).forEach(d => {
      totalAllianz += Number(d.totalValue) || 0;
      if (d.assets) {
        d.funds = {};
        Object.values(d.assets).forEach(a => {
          const fidKey = a.id || a.isin;
          d.funds[fidKey] = {
            ...a,
            units: a.lots !== undefined ? a.lots : (a.units || 0),
            costNav: a.pmc !== undefined ? a.pmc : (a.costNav || 0),
            currentNav: a.price !== undefined ? a.price : (a.currentNav || 0),
            marketValue: a.value !== undefined ? a.value : (a.marketValue || 0),
            bookCost: a.invested !== undefined ? a.invested : (a.bookCost || 0),
            performancePercent: a.plusMinusPct !== undefined ? a.plusMinusPct : a.performancePercent,
            reportUrl: a.reportUrl || ''
          };
        });
      }
    });
  }
  resObj.totalAllianzValue = Math.round(totalAllianz * 100) / 100;

  const allianzFidVal = Number(currentPortfolio.allianz?.fidelity?.totalValue) || 0;
  const allianzCpVal = Number(currentPortfolio.allianz?.challenge_pro?.totalValue) || 0;
  resObj.totalAllianzDossierValue = Math.round((allianzFidVal + allianzCpVal) * 100) / 100;
  resObj.totalAllianzDossierInvested = Math.round(((Number(currentPortfolio.allianz?.fidelity?.totalInvested) || 0) + (Number(currentPortfolio.allianz?.challenge_pro?.totalInvested) || 0)) * 100) / 100;
  resObj.totalAllianzPensionValue = Number(currentPortfolio.allianz?.pension_fund?.totalValue) || 0;

  return resObj;
}

app.use(express.static(PUBLIC_PATH));

app.get('/api/v2/portfolio', (req, res) => {
  res.json(getCombinedPortfolioResponse());
});

app.get('/api/v2/market-data', (req, res) => {
  if (!marketData.isinPrices) marketData.isinPrices = {};
  delete marketData.isinPrices['IE000F354Q61'];
  delete marketData.isinPrices['IE00BF4RFH31'];
  delete marketData.isinPrices['IE00B4L5YX21'];
  
  if (!marketData.isinPrices['IE000VAHT5T0'] || marketData.isinPrices['IE000VAHT5T0'] > 50) {
    marketData.isinPrices['IE000VAHT5T0'] = 4.285;
    marketData.prices.smallcap = 4.285;
    saveData();
  }
  if (!marketData.isinPrices['IE00BK5BR626']) {
    marketData.isinPrices['IE00BK5BR626'] = 93.30;
    marketData.prices.dividend = 93.30;
    saveData();
  }
  if (!marketData.isinPrices['IE00BSPLC413']) {
    marketData.isinPrices['IE00BSPLC413'] = 85.10;
    marketData.prices.scv_us = 85.10;
    saveData();
  }
  if (!marketData.isinPrices['IE00BSPLC298']) {
    marketData.isinPrices['IE00BSPLC298'] = 70.67;
    marketData.prices.scv_eu = 70.67;
    saveData();
  }

  // Popola isinPrices per i comparti Allianz se non già presenti
  if (currentPortfolio.allianz) {
    Object.values(currentPortfolio.allianz).forEach(dossier => {
      if (dossier?.assets) {
        Object.values(dossier.assets).forEach(a => {
          if (a.isin && a.isin !== 'N/A' && a.price && !marketData.isinPrices[a.isin]) {
            marketData.isinPrices[a.isin] = a.price;
          }
        });
      }
    });
  }

  res.json(marketData);
});

app.post('/api/v2/portfolio', (req, res) => {
  const { 
    broker = 'bpm',
    equityLots, smallcapLots, dividendLots, scvUsLots, scvEuLots, bondLots, overnightLots, goldLots,
    cash, 
    isinEquity, isinSmallcap, isinDividend, isinScvUs, isinScvEu, isinBond, isinOvernight, isinGold,
    pmcEquity, pmcSmallcap, pmcDividend, pmcScvUs, pmcScvEu, pmcBond, pmcOvernight, pmcGold,
    totalCommissions 
  } = req.body;
  
  const targetPort = currentPortfolio[broker] || currentPortfolio.bpm;

  if (equityLots !== undefined) targetPort.equity.lots = isNaN(parseFloat(equityLots)) ? 0 : parseFloat(equityLots);
  if (smallcapLots !== undefined) targetPort.smallcap.lots = isNaN(parseFloat(smallcapLots)) ? 0 : parseFloat(smallcapLots);
  if (dividendLots !== undefined) {
    if (!targetPort.dividend) targetPort.dividend = { lots: 0, isin: 'IE00BK5BR626', pmc: 0, commission: 0 };
    targetPort.dividend.lots = isNaN(parseFloat(dividendLots)) ? 0 : parseFloat(dividendLots);
  }
  if (scvUsLots !== undefined) {
    if (!targetPort.scv_us) targetPort.scv_us = { lots: 0, isin: 'IE00BSPLC413', pmc: 0, commission: 0 };
    targetPort.scv_us.lots = isNaN(parseFloat(scvUsLots)) ? 0 : parseFloat(scvUsLots);
  }
  if (scvEuLots !== undefined) {
    if (!targetPort.scv_eu) targetPort.scv_eu = { lots: 0, isin: 'IE00BSPLC298', pmc: 0, commission: 0 };
    targetPort.scv_eu.lots = isNaN(parseFloat(scvEuLots)) ? 0 : parseFloat(scvEuLots);
  }
  if (bondLots !== undefined) targetPort.bond.lots = isNaN(parseFloat(bondLots)) ? 0 : parseFloat(bondLots);
  if (overnightLots !== undefined) targetPort.overnight.lots = isNaN(parseFloat(overnightLots)) ? 0 : parseFloat(overnightLots);
  if (goldLots !== undefined) targetPort.gold.lots = isNaN(parseFloat(goldLots)) ? 0 : parseFloat(goldLots);
  
  if (pmcEquity !== undefined) targetPort.equity.pmc = parseFloat(pmcEquity);
  if (pmcSmallcap !== undefined) targetPort.smallcap.pmc = parseFloat(pmcSmallcap);
  if (pmcDividend !== undefined) {
    if (!targetPort.dividend) targetPort.dividend = { lots: 0, isin: 'IE00BK5BR626', pmc: 0, commission: 0 };
    targetPort.dividend.pmc = parseFloat(pmcDividend);
  }
  if (pmcScvUs !== undefined) {
    if (!targetPort.scv_us) targetPort.scv_us = { lots: 0, isin: 'IE00BSPLC413', pmc: 0, commission: 0 };
    targetPort.scv_us.pmc = parseFloat(pmcScvUs);
  }
  if (pmcScvEu !== undefined) {
    if (!targetPort.scv_eu) targetPort.scv_eu = { lots: 0, isin: 'IE00BSPLC298', pmc: 0, commission: 0 };
    targetPort.scv_eu.pmc = parseFloat(pmcScvEu);
  }
  if (pmcBond !== undefined) targetPort.bond.pmc = parseFloat(pmcBond);
  if (pmcOvernight !== undefined) targetPort.overnight.pmc = parseFloat(pmcOvernight);
  if (pmcGold !== undefined) targetPort.gold.pmc = parseFloat(pmcGold);

  if (cash !== undefined) targetPort.cash = parseFloat(cash);
  if (totalCommissions !== undefined) targetPort.totalCommissions = parseFloat(totalCommissions);
  
  marketData.lastUpdate = new Date().toISOString();
  
  if (isinEquity) targetPort.equity.isin = isinEquity;
  if (isinSmallcap) targetPort.smallcap.isin = isinSmallcap;
  if (isinDividend) {
    if (!targetPort.dividend) targetPort.dividend = { lots: 0, isin: 'IE00BK5BR626', pmc: 0, commission: 0 };
    targetPort.dividend.isin = isinDividend;
  }
  if (isinScvUs) {
    if (!targetPort.scv_us) targetPort.scv_us = { lots: 0, isin: 'IE00BSPLC413', pmc: 0, commission: 0 };
    targetPort.scv_us.isin = isinScvUs;
  }
  if (isinScvEu) {
    if (!targetPort.scv_eu) targetPort.scv_eu = { lots: 0, isin: 'IE00BSPLC298', pmc: 0, commission: 0 };
    targetPort.scv_eu.isin = isinScvEu;
  }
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
            if (Array.isArray(data.accounts)) {
                let updated = false;
                data.accounts.forEach(acc => {
                    if (Array.isArray(acc.wallets)) {
                        acc.wallets.forEach(w => {
                            if (w.id === 'w_tr_main' && (w.interestRate === 3 || w.name === 'Conto Remunerato (3.0%)')) {
                                w.interestRate = 2.5;
                                w.name = 'Conto Remunerato (2.5%)';
                                updated = true;
                            }
                        });
                    }
                });
                if (data.accounts.length >= 3 && !data.accounts.some(acc => acc.id === 'acc_bbva')) {
                    const bpmIdx = data.accounts.findIndex(acc => acc.id === 'acc_bpm');
                    const bbvaAcc = {
                        id: 'acc_bbva',
                        name: 'BBVA',
                        institutionType: 'BANK',
                        icon: '💎',
                        color: '#0284c7',
                        wallets: [
                            {
                                id: 'w_bbva_main',
                                accountId: 'acc_bbva',
                                name: 'Conto Corrente Remunerato (4.0%)',
                                type: 'STANDARD_SAVINGS',
                                balance: 0,
                                interestRate: 4.0,
                                promoMonths: 6,
                                isTaxDeductible: false
                            }
                        ]
                    };
                    if (bpmIdx >= 0) {
                        data.accounts.splice(bpmIdx + 1, 0, bbvaAcc);
                    } else {
                        data.accounts.push(bbvaAcc);
                    }
                    updated = true;
                }
                if (updated) {
                    safeWriteJson(BANK_DATA_FILE, BANK_DATA_BACKUP, data);
                }
            }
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

// ── ISIN → TICKER MAP (shared between endpoints) ──
const ISIN_TICKER_MAP = {
    'IE000VAHT5T0': 'VGLA.DE', // Vanguard FTSE Global All-Cap (Xetra, TER 0.07%)
    'IE00BK5BQT80': 'VWCE.MI',
    'IE00BK5BR626': 'VGWE.DE', // Vanguard FTSE All-World High Dividend Yield Acc (Xetra, TER 0.29%)
    'IE00BSPLC413': 'ZPRV.DE', // SPDR MSCI USA Small Cap Value Weighted Acc (Xetra, TER 0.30%)
    'IE00BSPLC298': 'ZPRX.DE', // SPDR MSCI Europe Small Cap Value Weighted Acc (Xetra, TER 0.30%)
    'IE00BMVB5R75': 'VNGA80.MI',
    'IE00B4L5Y983': 'SWDA.MI',
    'IE00BF4RFH31': 'IUSN.DE',
    'IE00BDBRDM35': 'AGGH.MI',
    'LU0290358497': 'XEON.DE',
    'IE00B4ND3602': 'PPFB.DE', // iShares Physical Gold in EUR (Xetra - full historical data)
    'IE00B5BMR087': 'CSSPX.MI',
    'IE00B53SZ296': 'CSNDX.MI',
    'LU0292107645': 'XMME.MI',
    'LU0380865021': 'CSEMU.MI',
    'IE00B66F4759': 'IHYG.MI',
    'JE00B1VS3333': 'PHAG.MI',
    'IE00BMC38744': 'SMH.MI',
    // Allianz Fidelity Funds
    'LU0528228157': '0P0000XA12.F',
    'LU1366333174': '0P00018088.F',
    'LU0115773425': 'FPIF.F',
    'LU0251129895': 'XC4M.F',
    'LU1038895451': '0P00012BR9.F'
};

// ── HISTORICAL PRICES CACHE ──
const historicalCache = {};
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

function getCacheKey(isin, period) {
    return `${isin}_${period}`;
}

function getPeriodDates(period) {
    const end = new Date();
    const start = new Date();
    switch (period) {
        case '1m': start.setMonth(start.getMonth() - 1); break;
        case '3m': start.setMonth(start.getMonth() - 3); break;
        case '6m': start.setMonth(start.getMonth() - 6); break;
        case '1y': start.setFullYear(start.getFullYear() - 1); break;
        case 'ytd': start.setMonth(0); start.setDate(1); break;
        case 'all': start.setFullYear(start.getFullYear() - 5); break;
        default: start.setMonth(start.getMonth() - 3);
    }
    return { start, end };
}

function recordChallengeProHistoryPoint(val, note = 'Aggiornamento manuale valore', dt = null) {
    if (!currentPortfolio.allianz?.challenge_pro) return;
    const chp = currentPortfolio.allianz.challenge_pro;
    if (!Array.isArray(chp.history)) chp.history = [];
    const updateDate = dt ? dt.split('T')[0] : new Date().toISOString().split('T')[0];
    const existingIdx = chp.history.findIndex(h => h.date === updateDate);
    const item = {
        date: updateDate,
        value: Math.round(val * 100) / 100,
        invested: chp.totalInvested || 29893.08,
        gain: Math.round((val - (chp.totalInvested || 29893.08)) * 100) / 100,
        gainPercent: Math.round(((val - (chp.totalInvested || 29893.08)) / (chp.totalInvested || 29893.08)) * 10000) / 100,
        notes: note
    };
    if (existingIdx >= 0) {
        chp.history[existingIdx] = item;
    } else {
        chp.history.push(item);
        chp.history.sort((a, b) => new Date(a.date) - new Date(b.date));
    }
}

// Genera la serie storica analitica per Darta Challenge Pro in base alle valutazioni manuali inserite
function buildChallengeProHistoricalSeries(period, start, end) {
    ensureAllianzDossiers();
    const chp = currentPortfolio.allianz?.challenge_pro || {};
    let rawHistory = Array.isArray(chp.history) && chp.history.length > 0 ? chp.history : [
        { date: "2024-11-25", value: 30000.00, invested: 29893.08, notes: "Sottoscrizione Iniziale Polizza" },
        { date: "2026-10-25", value: Number(chp.totalValue) || 36824.09, invested: 29893.08, notes: "Valore Attuale" }
    ];

    const sorted = [...rawHistory].sort((a, b) => new Date(a.date) - new Date(b.date));
    const inceptionDate = new Date('2024-11-25T00:00:00.000Z');
    const effectiveStart = start < inceptionDate ? inceptionDate : start;
    const effectiveEnd = end;

    function getValueAtDate(d) {
        const t = d.getTime();
        if (sorted.length === 0) return Number(chp.totalValue) || 36824.09;
        const tFirst = new Date(sorted[0].date).getTime();
        if (t <= tFirst) return sorted[0].value;
        const tLast = new Date(sorted[sorted.length - 1].date).getTime();
        if (t >= tLast) return sorted[sorted.length - 1].value;

        for (let i = 0; i < sorted.length - 1; i++) {
            const t1 = new Date(sorted[i].date).getTime();
            const t2 = new Date(sorted[i + 1].date).getTime();
            if (t >= t1 && t <= t2) {
                if (t2 === t1) return sorted[i].value;
                const ratio = (t - t1) / (t2 - t1);
                return sorted[i].value + ratio * (sorted[i + 1].value - sorted[i].value);
            }
        }
        return sorted[sorted.length - 1].value;
    }

    const dates = [];
    const prices = [];
    const volumes = [];
    const curr = new Date(effectiveStart);

    while (curr <= effectiveEnd) {
        const dStr = curr.toISOString().split('T')[0];
        const val = Math.round(getValueAtDate(curr) * 100) / 100;
        dates.push(dStr);
        prices.push(val);
        volumes.push(0);
        curr.setDate(curr.getDate() + 1);
    }

    if (dates.length === 0) {
        const todayStr = new Date().toISOString().split('T')[0];
        dates.push(todayStr);
        prices.push(Number(chp.totalValue) || 36824.09);
        volumes.push(0);
    }

    const returns = [0];
    for (let i = 1; i < prices.length; i++) {
        returns.push(prices[i - 1] > 0 ? ((prices[i] / prices[i - 1]) - 1) * 100 : 0);
    }

    const base100 = [100];
    for (let i = 1; i < prices.length; i++) {
        base100.push(prices[0] > 0 ? (prices[i] / prices[0]) * 100 : 100);
    }

    const firstPrice = prices[0] || 0;
    const lastPrice = prices[prices.length - 1] || 0;
    const periodReturn = firstPrice > 0 ? ((lastPrice / firstPrice) - 1) * 100 : 0;

    return {
        ticker: 'DARTA-CHP',
        isin: 'DARTA-CHP',
        dates,
        prices,
        volumes,
        returns,
        base100,
        summary: {
            firstPrice: Math.round(firstPrice * 100) / 100,
            lastPrice: Math.round(lastPrice * 100) / 100,
            periodReturn: Math.round(periodReturn * 100) / 100,
            high: Math.round(Math.max(...prices) * 100) / 100,
            low: Math.round(Math.min(...prices) * 100) / 100,
            dataPoints: prices.length
        }
    };
}

// GET /api/v2/historical-prices?period=3m
// Returns daily price history for each ETF ISIN in portfolio
app.get('/api/v2/historical-prices', async (req, res) => {
    const period = req.query.period || '3m';
    const { start, end } = getPeriodDates(period);

    // Collect all ISINs from both brokers, core TR satellites, and Allianz
    const isinSet = new Set(['IE000VAHT5T0', 'IE00BK5BR626', 'IE00BSPLC413', 'IE00BSPLC298']);
    ['bpm', 'traderepublic'].forEach(bk => {
        const broker = currentPortfolio[bk];
        if (!broker) return;
        ['equity', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'bond', 'overnight', 'gold'].forEach(asset => {
            const isin = broker[asset]?.isin;
            if (isin && isin !== 'N/A') isinSet.add(isin);
        });
    });

    if (currentPortfolio.allianz) {
        Object.values(currentPortfolio.allianz).forEach(dossier => {
            if (dossier?.assets) {
                Object.values(dossier.assets).forEach(a => {
                    if (a.isin && a.isin !== 'N/A') isinSet.add(a.isin);
                });
            }
        });
    }

    const results = {};
    const errors = [];

    const ISIN_FALLBACK_TICKERS = {
        'IE00BK5BR626': ['VGWE.DE', 'VHYA.MI'],
        'IE00BSPLC413': ['ZPRV.DE', 'ZPRV.MI'],
        'IE00BSPLC298': ['ZPRX.DE', 'ZPRX.MI'],
        'IE000VAHT5T0': ['VGLA.DE', 'VALL.MI']
    };

    for (const isin of isinSet) {
        const cacheKey = getCacheKey(isin, period);
        const cached = historicalCache[cacheKey];
        
        // Return from cache if fresh
        if (cached && (Date.now() - cached.timestamp) < CACHE_TTL_MS) {
            results[isin] = cached.data;
            continue;
        }

        const primaryTicker = ISIN_TICKER_MAP[isin];
        const candidateTickers = ISIN_FALLBACK_TICKERS[isin] || (primaryTicker ? [primaryTicker] : []);
        if (candidateTickers.length === 0) {
            errors.push({ isin, error: 'No ticker mapping found' });
            continue;
        }

        let chartData = null;
        let ticker = candidateTickers[0];
        let lastErr = null;
        for (const cand of candidateTickers) {
            try {
                const attempt = await yahooFinance.chart(cand, {
                    period1: start,
                    period2: end,
                    interval: '1d'
                }, { validateResult: false });
                if (attempt?.quotes && attempt.quotes.length > 0) {
                    chartData = attempt;
                    ticker = cand;
                    break;
                }
            } catch (err) {
                lastErr = err;
            }
        }

        try {
            if (!chartData?.quotes || chartData.quotes.length === 0) {
                if (lastErr) {
                    console.error(`[Historical Price Error] ${isin} (${ticker}):`, lastErr.message);
                    errors.push({ isin, ticker, error: lastErr.message });
                } else {
                    errors.push({ isin, ticker, error: 'No data returned' });
                }
                continue;
            }

            // Filter out quotes with null close prices and build clean arrays
            const validQuotes = chartData.quotes.filter(q => q.close !== null && q.close !== undefined);
            
            const dates = validQuotes.map(q => q.date.toISOString().split('T')[0]);
            const prices = validQuotes.map(q => Math.round(q.close * 10000) / 10000);
            const volumes = validQuotes.map(q => q.volume || 0);

            // Calculate daily returns (percentage change)
            const returns = [0];
            for (let i = 1; i < prices.length; i++) {
                returns.push(prices[i - 1] > 0 ? ((prices[i] / prices[i - 1]) - 1) * 100 : 0);
            }

            // Calculate cumulative return from base 100
            const base100 = [100];
            for (let i = 1; i < prices.length; i++) {
                base100.push(prices[0] > 0 ? (prices[i] / prices[0]) * 100 : 100);
            }

            // Period summary
            const firstPrice = prices[0] || 0;
            const lastPrice = prices[prices.length - 1] || 0;
            const periodReturn = firstPrice > 0 ? ((lastPrice / firstPrice) - 1) * 100 : 0;

            const data = {
                ticker,
                dates,
                prices,
                volumes,
                returns,
                base100,
                summary: {
                    firstPrice: Math.round(firstPrice * 100) / 100,
                    lastPrice: Math.round(lastPrice * 100) / 100,
                    periodReturn: Math.round(periodReturn * 100) / 100,
                    high: Math.round(Math.max(...prices) * 100) / 100,
                    low: Math.round(Math.min(...prices) * 100) / 100,
                    dataPoints: prices.length
                }
            };

            results[isin] = data;
            historicalCache[cacheKey] = { data, timestamp: Date.now() };
        } catch (err) {
            console.error(`[Historical Price Error] ${isin} (${ticker}):`, err.message);
            errors.push({ isin, ticker, error: err.message });
        }
    }

    // Inietta la serie storica di Darta Challenge Pro (calcolata dai valori inseriti nel tempo)
    try {
        const chpSeries = buildChallengeProHistoricalSeries(period, start, end);
        results['DARTA-CHP'] = chpSeries;
        results['challenge_pro'] = chpSeries;
    } catch (errChp) {
        console.error('[Challenge Pro History Error]:', errChp.message);
    }

    res.json({
        period,
        periodStart: start.toISOString().split('T')[0],
        periodEnd: end.toISOString().split('T')[0],
        data: results,
        errors: errors.length > 0 ? errors : undefined,
        cachedAt: new Date().toISOString()
    });
});

// ── PORTFOLIO SNAPSHOT SYSTEM ──
function createDailySnapshot() {
    const today = new Date().toISOString().split('T')[0];
    
    if (!currentPortfolio.snapshots) currentPortfolio.snapshots = [];
    
    // Check if snapshot already exists for today
    const existing = currentPortfolio.snapshots.find(s => s.date === today);
    if (existing) return existing;

    const prices = {};
    const positions = {};
    let totalMarketValue = 0;
    let totalCapitalDeployed = 0;

    ['bpm', 'traderepublic'].forEach(bk => {
        const broker = currentPortfolio[bk];
        if (!broker) return;
        positions[bk] = {};

        ['equity', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'bond', 'overnight', 'gold'].forEach(asset => {
            const assetData = broker[asset];
            if (!assetData) return;

            const isin = assetData.isin;
            const lots = parseFloat(assetData.lots) || 0;
            const pmc = parseFloat(assetData.pmc) || 0;
            
            // Get current market price
            let mktPrice = 0;
            if (isin && isin !== 'N/A' && marketData.isinPrices) {
                mktPrice = marketData.isinPrices[isin] || 0;
            }
            if (!mktPrice && marketData.prices) {
                mktPrice = marketData.prices[asset] || 0;
            }

            prices[isin] = mktPrice;

            const marketValue = lots * mktPrice;
            const capitalDeployed = lots * pmc;

            positions[bk][asset] = {
                isin,
                lots,
                pmc,
                price: mktPrice,
                marketValue: Math.round(marketValue * 100) / 100,
                capitalDeployed: Math.round(capitalDeployed * 100) / 100
            };

            totalMarketValue += marketValue;
            totalCapitalDeployed += capitalDeployed;
        });
    });

    // Count total PAC contributions from history
    const totalPacContributed = (currentPortfolio.history || [])
        .reduce((sum, h) => sum + (h.totalAmount || 0), 0);

    const snapshot = {
        date: today,
        timestamp: new Date().toISOString(),
        prices,
        positions,
        totals: {
            marketValue: Math.round(totalMarketValue * 100) / 100,
            capitalDeployed: Math.round(totalCapitalDeployed * 100) / 100,
            pnl: Math.round((totalMarketValue - totalCapitalDeployed) * 100) / 100,
            pnlPct: totalCapitalDeployed > 0 
                ? Math.round(((totalMarketValue - totalCapitalDeployed) / totalCapitalDeployed) * 10000) / 100 
                : 0,
            totalPacContributed: Math.round(totalPacContributed * 100) / 100
        }
    };

    currentPortfolio.snapshots.push(snapshot);
    
    // Keep max 400 snapshots (approx 1+ year of daily snapshots)
    if (currentPortfolio.snapshots.length > 400) {
        currentPortfolio.snapshots = currentPortfolio.snapshots.slice(-400);
    }

    saveData();
    console.log(`[SNAPSHOT] Daily snapshot saved for ${today}: Market Value €${snapshot.totals.marketValue}`);
    return snapshot;
}

// GET /api/v2/snapshots
app.get('/api/v2/snapshots', (req, res) => {
    // Ensure today's snapshot exists
    createDailySnapshot();
    res.json({
        snapshots: currentPortfolio.snapshots || [],
        count: (currentPortfolio.snapshots || []).length
    });
});

app.post('/api/v2/refresh-market', async (req, res) => {
    try {
        let realPrices = { ...marketData.prices };
        try {
            const searchIsin = async (isin, fallbackTicker) => {
                if (!isin || isin === 'N/A') return fallbackTicker;
                
                // Mappa ISIN -> Ticker Certificati (Mercato Euro)
                const knownIsins = {
                    'IE000VAHT5T0': 'VGLA.DE', // Vanguard FTSE Global All-Cap (TER 0.07%)
                    'IE00BK5BQT80': 'VWCE.MI', // Vanguard FTSE All-World
                    'IE00BK5BR626': 'VGWE.DE', // Vanguard FTSE All-World High Dividend Yield Acc (VHYA)
                    'IE00BSPLC413': 'ZPRV.DE', // SPDR MSCI USA Small Cap Value Weighted Acc (ZPRV)
                    'IE00BSPLC298': 'ZPRX.DE', // SPDR MSCI Europe Small Cap Value Weighted Acc (ZPRX)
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

            const allianzIsins = [];
            if (currentPortfolio.allianz) {
                Object.values(currentPortfolio.allianz).forEach(dossier => {
                    if (dossier?.assets) {
                        Object.values(dossier.assets).forEach(a => {
                            if (a.isin && a.isin !== 'N/A') allianzIsins.push(a.isin);
                        });
                    }
                });
            }

            const isinList = Array.from(new Set([
                ...Object.values(currentPortfolio.bpm || {}).map(asset => asset?.isin),
                ...Object.values(currentPortfolio.traderepublic || {}).map(asset => asset?.isin),
                ...allianzIsins,
                'IE000VAHT5T0', 'IE00BK5BR626', 'IE00BSPLC413', 'IE00BSPLC298',
                'IE00BMVB5R75', 'IE00B5BMR087', 'IE00B53SZ296', 'LU0292107645', 'LU0380865021', 'IE00BHZR8562', 'IE00B66F4759', 'JE00B1VS3333', 'IE00BMC38744'
            ].filter(isin => isin && isin !== 'N/A')));

            const isinPrices = { ...marketData.isinPrices };

            for (const isin of isinList) {
                // Priorità al ticker in ISIN_TICKER_MAP se presente
                let fallback = ISIN_TICKER_MAP[isin] || null;
                if (!fallback) {
                    if (isin === 'IE00BK5BQT80') fallback = 'VWCE.MI';
                    if (isin === 'IE000VAHT5T0') fallback = 'VGLA.DE';
                    if (isin === 'IE00BK5BR626') fallback = 'VGWE.DE';
                    if (isin === 'IE00BSPLC413') fallback = 'ZPRV.DE';
                    if (isin === 'IE00BSPLC298') fallback = 'ZPRX.DE';
                    if (isin === 'IE00B4L5Y983') fallback = 'SWDA.MI';
                    if (isin === 'IE00BMVB5R75') fallback = 'VNGA80.MI';
                    if (isin === 'IE00BDBRDM35') fallback = 'AGGH.MI';
                    if (isin === 'IE00B4ND3602') fallback = 'SGLN.MI';
                    if (isin === 'LU0290358497') fallback = 'XEON.MI';
                }

                try {
                    const symbol = ISIN_TICKER_MAP[isin] || await searchIsin(isin, fallback);
                    if (!symbol) {
                        console.warn(`[Price Warning] Nessun ticker risolto per ISIN ${isin}: prezzo precedente mantenuto.`);
                        continue;
                    }
                    const quote = await yahooFinance.quote(symbol);
                    if (quote?.regularMarketPrice) {
                        isinPrices[isin] = quote.regularMarketPrice;
                    }
                } catch (err) {
                    console.error(`[Price Error] ${isin}:`, err.message);
                }
            }

            marketData.isinPrices = isinPrices;

            // Aggiorna automaticamente i prezzi reali e i controvalori per i fondi Fidelity (Dossier Allianz 561827)
            if (currentPortfolio.allianz?.fidelity?.assets) {
                let fidTotalValue = 0;
                let fidTotalInvested = 0;
                Object.keys(currentPortfolio.allianz.fidelity.assets).forEach(k => {
                    const fund = currentPortfolio.allianz.fidelity.assets[k];
                    const isin = fund.isin || k;
                    const p = isinPrices[isin];
                    if (p && p > 0) {
                        fund.price = Math.round(p * 1000) / 1000;
                        const units = fund.lots !== undefined ? fund.lots : (fund.units || 0);
                        fund.value = Math.round((units * fund.price) * 100) / 100;
                        const cost = fund.invested !== undefined ? fund.invested : (fund.bookCost || (units * (fund.pmc || fund.costNav || 0)));
                        if (cost > 0) {
                            fund.plusMinusPct = Math.round(((fund.value - cost) / cost) * 10000) / 100;
                        } else if (fund.pmc > 0) {
                            fund.plusMinusPct = Math.round(((fund.price - fund.pmc) / fund.pmc) * 10000) / 100;
                        }
                    }
                    const fundVal = fund.value !== undefined ? fund.value : (fund.lots * fund.price);
                    const fundInv = fund.invested !== undefined ? fund.invested : (fund.lots * fund.pmc);
                    fidTotalValue += (fundVal || 0);
                    fidTotalInvested += (fundInv || 0);
                });
                currentPortfolio.allianz.fidelity.totalValue = Math.round(fidTotalValue * 100) / 100;
                currentPortfolio.allianz.fidelity.totalInvested = Math.round(fidTotalInvested * 100) / 100;
                currentPortfolio.allianz.fidelity.gain = Math.round((fidTotalValue - fidTotalInvested) * 100) / 100;
                currentPortfolio.allianz.fidelity.gainPercent = fidTotalInvested > 0 ? Math.round((currentPortfolio.allianz.fidelity.gain / fidTotalInvested) * 10000) / 100 : 0;
                currentPortfolio.allianz.fidelity.lastUpdate = new Date().toISOString();
                // Keep funds mirror synchronized with assets
                const syncedFunds = {};
                Object.values(currentPortfolio.allianz.fidelity.assets).forEach(a => {
                    const fidKey = a.id || a.isin;
                    syncedFunds[fidKey] = {
                        ...a,
                        units: a.lots !== undefined ? a.lots : (a.units || 0),
                        costNav: a.pmc !== undefined ? a.pmc : (a.costNav || 0),
                        currentNav: a.price !== undefined ? a.price : (a.currentNav || 0),
                        marketValue: a.value !== undefined ? a.value : (a.marketValue || 0),
                        bookCost: a.invested !== undefined ? a.invested : (a.bookCost || 0),
                        performancePercent: a.plusMinusPct !== undefined ? a.plusMinusPct : a.performancePercent,
                        reportUrl: a.reportUrl || ''
                    };
                });
                currentPortfolio.allianz.fidelity.funds = syncedFunds;
                saveData();
            }

            realPrices = {
                equity: isinPrices[currentPortfolio.bpm?.equity?.isin || 'IE00BK5BQT80'] || 166.28,
                smallcap: isinPrices['IE000VAHT5T0'] || 4.285,
                dividend: isinPrices['IE00BK5BR626'] || 93.30,
                scv_us: isinPrices['IE00BSPLC413'] || 85.10,
                scv_eu: isinPrices['IE00BSPLC298'] || 70.67,
                bond: isinPrices['IE00BDBRDM35'] || 4.8875,
                overnight: isinPrices['LU0290358497'] || 149.98,
                gold: isinPrices['IE00B4ND3602'] || 76.53
            };
            marketData.prices = realPrices;
            console.log(`[DEBUG] Prezzi ISIN ottenuti:`, isinPrices);
        } catch (err) { console.error("Yahoo Finance Error:", err.message); }

        const portForIsins = currentPortfolio.bpm || currentPortfolio;
        const prompt = `Sei un esperto finanziario. Analizza il mercato per questi 8 asset:
        - Equity: ${portForIsins.equity?.isin || 'IE00BK5BQT80'}, SmallCap (VALL): ${portForIsins.smallcap?.isin || 'IE000VAHT5T0'}, High Dividend (VHYA): IE00BK5BR626, USA Small Cap Value (ZPRV): IE00BSPLC413, Europe Small Cap Value (ZPRX): IE00BSPLC298, Bond: ${portForIsins.bond?.isin || 'IE00BDBRDM35'}, Overnight: ${portForIsins.overnight?.isin || 'LU0290358497'}, Gold: ${portForIsins.gold?.isin || 'IE00B4ND3602'}
        Prezzi attuali: Equity: ${realPrices.equity}, VALL: ${realPrices.smallcap}, VHYA: ${realPrices.dividend}, ZPRV: ${realPrices.scv_us}, ZPRX: ${realPrices.scv_eu}, Bond: ${realPrices.bond}, Overnight: ${realPrices.overnight}, Gold: ${realPrices.gold}
        
        Rispondi in JSON con i segnali di mercato (trend: 1, 0, -1): 
        { 
          "prices": ${JSON.stringify(realPrices)}, 
          "signals": { 
            "equity": {"trend": 1, "vol": "low", "dd": "shallow"},
            "smallcap": {"trend": 1, "vol": "low", "dd": "shallow"},
            "dividend": {"trend": 1, "vol": "low", "dd": "shallow"},
            "scv_us": {"trend": 1, "vol": "medium", "dd": "shallow"},
            "scv_eu": {"trend": 1, "vol": "medium", "dd": "shallow"},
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
    // Trade Republic è dedicato 100% al PAC Azionario (VALL + VHYA + ZPRV + ZPRX)
    const allowedAssets = isTR ? ['equity', 'dividend', 'scv_us', 'scv_eu'] : ['equity', 'bond', 'gold'];

    const activePrices = { ...marketData.prices, ...(manualPrices || {}) };
    // We use the consolidated portfolio to calculate exact look-through gaps (BPM + TR + BTP + Allianz)
    const consolidatedPort = getCombinedPortfolioResponse();
    const btpVal = consolidatedPort.totalBtpNominal || 100000;

    const vwcePrice = (!isTR && manualPrices?.equity) ? manualPrices.equity : (marketData.isinPrices?.['IE00BK5BQT80'] || marketData.prices?.equity || 166.28);
    const vallPrice = (isTR && manualPrices?.equity) ? manualPrices.equity : (marketData.isinPrices?.['IE000VAHT5T0'] || marketData.prices?.smallcap || 4.285);
    const vhyaPrice = manualPrices?.dividend || marketData.isinPrices?.['IE00BK5BR626'] || marketData.prices?.dividend || 93.30;
    const zprvPrice = manualPrices?.scv_us   || marketData.isinPrices?.['IE00BSPLC413'] || marketData.prices?.scv_us   || 85.10;
    const zprxPrice = manualPrices?.scv_eu   || marketData.isinPrices?.['IE00BSPLC298'] || marketData.prices?.scv_eu   || 70.67;
    const agghPrice = manualPrices?.bond     || marketData.isinPrices?.['IE00BDBRDM35'] || marketData.prices?.bond     || 4.8875;
    const sgldPrice = manualPrices?.gold     || marketData.isinPrices?.['IE00B4ND3602'] || marketData.prices?.gold     || 76.53;

    activePrices.equity   = isTR ? vallPrice : vwcePrice;
    activePrices.smallcap = vallPrice;
    activePrices.dividend = vhyaPrice;
    activePrices.scv_us   = zprvPrice;
    activePrices.scv_eu   = zprxPrice;
    activePrices.bond     = agghPrice;
    activePrices.gold     = sgldPrice;

    // Look-through reale del controvalore di ogni macro-pilastro (coerente con Dashboard & Analytics)
    const bpmP = currentPortfolio.bpm || {};
    const trP  = currentPortfolio.traderepublic || {};
    const allianzFidVal    = Number(currentPortfolio.allianz?.fidelity?.totalValue) || 0;
    const allianzCpVal     = Number(currentPortfolio.allianz?.challenge_pro?.totalValue) || 0;
    const allianzCpEquity  = Number(currentPortfolio.allianz?.challenge_pro?.allocation?.equity?.value ?? (allianzCpVal * 0.7028)) || 0;
    const allianzCpBond    = Number(currentPortfolio.allianz?.challenge_pro?.allocation?.bond?.value ?? (allianzCpVal * 0.2972)) || 0;

    const coreEquityVal = ((bpmP.equity?.lots || 0) * vwcePrice)
                        + ((trP.equity?.lots || 0) * vwcePrice)
                        + ((bpmP.smallcap?.lots || 0) * vallPrice)
                        + ((trP.smallcap?.lots || 0) * vallPrice)
                        + allianzFidVal
                        + allianzCpEquity;
    const dividendVal   = ((bpmP.dividend?.lots || 0) + (trP.dividend?.lots || 0)) * vhyaPrice;
    const scvUsVal      = ((bpmP.scv_us?.lots || 0) + (trP.scv_us?.lots || 0)) * zprvPrice;
    const scvEuVal      = ((bpmP.scv_eu?.lots || 0) + (trP.scv_eu?.lots || 0)) * zprxPrice;
    const bondVal       = ((bpmP.bond?.lots || 0) + (trP.bond?.lots || 0)) * agghPrice + btpVal + allianzCpBond;
    const goldVal       = ((bpmP.gold?.lots || 0) + (trP.gold?.lots || 0)) * sgldPrice;

    const trVallPmc  = (trP.smallcap?.lots > 0 && trP.smallcap?.pmc > 0) ? trP.smallcap.pmc : vallPrice;
    const bpmVwcePmc = (bpmP.equity?.lots > 0 && bpmP.equity?.pmc > 0) ? bpmP.equity.pmc : vwcePrice;
    const trVhyaPmc  = (trP.dividend?.lots > 0 && trP.dividend?.pmc > 0) ? trP.dividend.pmc : vhyaPrice;
    const trZprvPmc  = (trP.scv_us?.lots > 0 && trP.scv_us?.pmc > 0) ? trP.scv_us.pmc : zprvPrice;
    const trZprxPmc  = (trP.scv_eu?.lots > 0 && trP.scv_eu?.pmc > 0) ? trP.scv_eu.pmc : zprxPrice;

    consolidatedPort.btp = btpVal;
    consolidatedPort.smallcapAlreadyIncluded = true;
    consolidatedPort.equity = {
      ...consolidatedPort.equity,
      currentValue: isTR ? coreEquityVal : (coreEquityVal + dividendVal + scvUsVal + scvEuVal),
      pmc: isTR ? trVallPmc : bpmVwcePmc
    };
    consolidatedPort.dividend = {
      ...consolidatedPort.dividend,
      currentValue: dividendVal,
      pmc: trVhyaPmc
    };
    consolidatedPort.scv_us = {
      ...consolidatedPort.scv_us,
      currentValue: scvUsVal,
      pmc: trZprvPmc
    };
    consolidatedPort.scv_eu = {
      ...consolidatedPort.scv_eu,
      currentValue: scvEuVal,
      pmc: trZprxPmc
    };
    consolidatedPort.bond = {
      ...consolidatedPort.bond,
      currentValue: bondVal
    };
    consolidatedPort.gold = {
      ...consolidatedPort.gold,
      currentValue: goldVal
    };
    
    // Target ufficiali (60% Azionario = 39% Core + 9% VHYA + 6% ZPRV + 6% ZPRX | 35% Bond | 5% Gold)
    const targetWeights = isTR
      ? { equity: 0.39, dividend: 0.09, scv_us: 0.06, scv_eu: 0.06, bond: 0.35, gold: 0.05 }
      : { equity: 0.60, bond: 0.35, gold: 0.05 };
    const engine = new AllocationEngine(targetWeights);
    const result = engine.calculateAllocation(amount, marketData.signals, activePrices, consolidatedPort, allowedAssets, isTR);
    result.broker = broker;
    
    const assetNames = { 
        equity: isTR ? 'VALL (Vanguard FTSE Global All-Cap)' : 'VWCE (Azionario Globale)', 
        smallcap: 'VALL (Global All-Cap)', 
        dividend: 'VHYA (All-World High Dividend)',
        scv_us: 'ZPRV (USA Small Cap Value)',
        scv_eu: 'ZPRX (Europe Small Cap Value)',
        bond: 'Obbligazionario (AGGH + BTP)', 
        overnight: 'XEON (Liquidità)', 
        gold: 'Oro (Oro Fisico)' 
    };
    
    // Build a detailed fallback explanation based on gaps
    let explanation = '';
    if (result.strongBondOverweightMode) {
      const eqAllocatedStr = result.selectedAssets
        .filter(a => (result.purchaseWeights[a] || 0) > 0)
        .map(a => `${assetNames[a]} ${(result.purchaseWeights[a] * 100).toFixed(1)}% (${(result.split[a].amount).toFixed(2)}€)`)
        .join(' · ');
      const totEqCurPct = (['equity', 'dividend', 'scv_us', 'scv_eu'].reduce((s, a) => s + (result.currentWeights[a] || 0), 0) * 100).toFixed(1);
      const totEqTgtPct = (['equity', 'dividend', 'scv_us', 'scv_eu'].reduce((s, a) => s + (result.finalWeights[a] || 0), 0) * 100).toFixed(1);
      explanation = `ANALISI DETTAGLIATA: Rilevato forte sovrappeso obbligazionario (attuale ${(result.currentWeights.bond * 100).toFixed(1)}% vs target ${(result.finalWeights.bond * 100).toFixed(1)}%) dovuto ai BTP Valore (100.000€). L'algoritmo indirizza il 100% del versamento (${amount.toFixed(2)}€) sulla componente azionaria (attuale ${totEqCurPct}% vs target ${totEqTgtPct}%): ${eqAllocatedStr}.`;
    } else {
      const mostUnderweighted = Object.entries(result.gaps)
          .filter(([k]) => allowedAssets.includes(k))
          .reduce((a, b) => a[1] > b[1] ? a : b);
      explanation = `ANALISI DETTAGLIATA: Il portafoglio è sottopesato su ${assetNames[mostUnderweighted[0]]} (attuale ${(result.currentWeights[mostUnderweighted[0]] * 100).toFixed(1)}% vs target ${(result.finalWeights[mostUnderweighted[0]] * 100).toFixed(1)}%). `;
      explanation += `Per questo, stiamo direzionando il ${(result.purchaseWeights[mostUnderweighted[0]] * 100).toFixed(0)}% del versamento (${(result.split[mostUnderweighted[0]].amount).toFixed(2)}€) su questo asset. `;
      explanation += `In questa sessione abbiamo selezionato i ${result.selectedAssets.length} asset più urgenti: ${result.selectedAssets.map(a => assetNames[a]).join(", ")}.`;
    }
    
    if (process.env.GEMINI_API_KEY) {
      try {
        let stockInfo = "";
        let flowInfo  = "";
        let priceInfo = "";

        engine.assets.forEach(a => {
            stockInfo += `- ${assetNames[a]}: ${(result.currentWeights[a] * 100).toFixed(1)}% (Target ${(result.finalWeights[a] * 100).toFixed(1)}%)\n`;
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

I TARGET UFFICIALI E TASSATIVI DEL PORTAFOGLIO SONO (TOTALE AZIONARIO 60.0% | OBBLIGAZIONARIO 35.0% | ORO 5.0%):
- Azionario Core Globale (VALL / VWCE + Allianz Equity): 39.0% (65% del PAC TR)
- Azionario High Dividend Difensivo (VHYA - IE00BK5BR626): 9.0% (15% del PAC TR)
- Azionario USA Small Cap Value (ZPRV - IE00BSPLC413): 6.0% (10% del PAC TR)
- Azionario Europe Small Cap Value (ZPRX - IE00BSPLC298): 6.0% (10% del PAC TR)
- AGGH + BTP (Obbligazionario Globale): 35.0%
- Oro Fisico ETC (SGLD): 5.0%
DEVI CITARE ESATTAMENTE QUESTI TARGET UFFICIALI SE CITI TARGET NEL TESTO. NON USARE MAI ALTRE CIFRE DI TARGET.

CONCETTO CHIAVE 1 — GAP vs TARGET:
L'algoritmo concentra il capitale sugli asset con la maggiore deviazione negativa dal target (Catch-up).
${result.strongBondOverweightMode ? '- NOTA STRATEGICA: Rilevato forte sovrappeso obbligazionario con BTP a 100.000€. L\'intero importo mensile del PAC su Trade Republic è indirizzato al 100% sui 4 pilastri azionari (VALL 65%, VHYA 15%, ZPRV 10%, ZPRX 10%) per colmare il gap azionario verso il 60%.\n' : ''}
CONCETTO CHIAVE 2 — PRICE AWARENESS (engine v4.0):
L'algoritmo penalizza gli asset che sono saliti molto sopra il loro Prezzo Medio di Carico (PMC) e premia gli asset in sconto. Non si compra "in cima". Questi sono i fattori applicati:
${priceInfo}
Un fattore < 1.0 = penalità (prezzo alto vs PMC). Un fattore > 1.0 = bonus (prezzo in sconto vs PMC).

DATI PORTAFOGLIO ATTUALE (STOCK): 
${stockInfo}

ALLOCAZIONE PAC DI QUESTO MESE (FLUSSO - ${amount}€): 
${flowInfo}

REQUISITO MANDATORIO: Spiega sia il "Recupero Gap" strutturale SIA il ragionamento "prezzo vs PMC" per gli asset principali. Cita i numeri concreti (%, €, fattori di penalità). Usa i target ufficiali esatti. Usa termini come "Recupero Gap", "Price-Aware", "PMC". Sii diretto, tecnico e professionale. MAX 4 frasi per paragrafo.`;
        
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
      deltas: result.deltas,
      gaps: result.gaps,
      totalCurrentValue: result.totalCurrentValue,
      totalFutureValue: result.totalFutureValue,
      selectedAssets: result.selectedAssets,
      strongBondOverweightMode: result.strongBondOverweightMode
    });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

app.post('/api/v2/execute', async (req, res) => {
  try {
    let { split, totalAmount, month, broker = 'bpm' } = req.body;
    // Se l'ordine è su Trade Republic e l'azionario è passato sotto 'equity' (VALL),
    // lo rimappiamo su 'smallcap' che è la chiave identificativa di VALL
    if (broker === 'traderepublic' && split?.equity && !split?.smallcap) {
      split = { ...split, smallcap: split.equity };
      delete split.equity;
    }
    const assets = ['equity', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'bond', 'overnight', 'gold'];
    const targetPort = currentPortfolio[broker] || currentPortfolio.bpm;
    
    let opCommissions = 0;
    assets.forEach(a => {
        if (split[a] && split[a].lots > 0) {
            if (!targetPort[a]) {
                const defaultIsin = a === 'dividend' ? 'IE00BK5BR626'
                    : (a === 'scv_us' ? 'IE00BSPLC413'
                    : (a === 'scv_eu' ? 'IE00BSPLC298' : 'N/A'));
                targetPort[a] = { lots: 0, isin: defaultIsin, pmc: 0, commission: 0 };
            }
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

// POST /api/v2/sell - Registra vendita quote ETF e accredito netto liquidità
app.post('/api/v2/sell', async (req, res) => {
  try {
    const { broker = 'bpm', asset, lots, netAmount, month, note } = req.body;

    if (!asset || !lots || Number(lots) <= 0 || !netAmount || Number(netAmount) <= 0) {
      return res.status(400).json({ error: "Parametri vendita non validi. Specificare asset, quantita quote > 0 e importo netto > 0." });
    }

    const targetPort = currentPortfolio[broker] || currentPortfolio.bpm;
    if (!targetPort[asset]) {
      return res.status(400).json({ error: `Asset '${asset}' non trovato per broker '${broker}'.` });
    }

    const oldLots = Number(targetPort[asset].lots) || 0;
    const soldLots = Number(lots);
    const newLots = Math.max(0, oldLots - soldLots);

    targetPort[asset].lots = Math.round(newLots * 1000) / 1000;
    targetPort.cash = Math.round(((targetPort.cash || 0) + Number(netAmount)) * 100) / 100;

    const operationId = Date.now().toString();
    const sellOp = { 
        id: operationId, 
        type: 'SELL', 
        broker, 
        asset, 
        lotsSold: soldLots, 
        netAmount: Number(netAmount), 
        date: new Date().toISOString(), 
        month: month || new Date().toLocaleString('it-IT', { month: 'long', year: 'numeric' }), 
        note: note || '' 
    };

    currentPortfolio.history.push(sellOp);
    createDailySnapshot();
    saveData();
    console.log(`[SELL ORDER] Vendute ${soldLots} q. di ${asset} su ${broker} per netto €${netAmount}`);
    res.json({ success: true, operation: sellOp, portfolio: getCombinedPortfolioResponse() });
  } catch (error) { res.status(500).json({ error: error.message }); }
});

// POST /api/v2/btp/redeem - Registra liquidazione/rimborso BTP a scadenza e accredito del nominale sul conto bancario
app.post('/api/v2/btp/redeem', async (req, res) => {
  try {
    const { btpKey, targetWalletId = 'w_bpm_main', note } = req.body;
    if (!btpKey) {
      return res.status(400).json({ error: "Parametro 'btpKey' obbligatorio (es. btp1, btp2, btp3)." });
    }

    if (!currentPortfolio.btp || !currentPortfolio.btp[btpKey]) {
      return res.status(404).json({ error: `BTP con chiave '${btpKey}' non trovato in portafoglio.` });
    }

    const btpItem = currentPortfolio.btp[btpKey];
    const nominalAmount = Number(btpItem.nominal) || 0;
    if (nominalAmount <= 0) {
      return res.status(400).json({ error: `Il BTP '${btpKey}' ha già nominale pari a 0 o è già stato liquidato.` });
    }

    // 1. Azzera il nominale e marca come rimborsato in portfolio.json
    btpItem.nominal = 0;
    btpItem.isRedeemed = true;
    btpItem.redeemedAt = new Date().toISOString();
    btpItem.redeemedAmount = nominalAmount;

    // Ricalcola totalNominal
    const totalNom = Object.keys(currentPortfolio.btp)
      .filter(k => k.startsWith('btp'))
      .reduce((acc, k) => acc + (Number(currentPortfolio.btp[k].nominal) || 0), 0);
    currentPortfolio.btp.totalNominal = totalNom;

    // 2. Registra operazione nella cronologia del portafoglio
    const operationId = Date.now().toString();
    const redeemOp = {
      id: operationId,
      type: 'BTP_REDEEM',
      btpKey,
      btpName: btpItem.name,
      isin: btpItem.isin,
      nominalAmount,
      targetWalletId,
      date: new Date().toISOString(),
      month: new Date().toLocaleString('it-IT', { month: 'long', year: 'numeric' }),
      note: note || `Rimborso a scadenza ${btpItem.name} (${btpItem.isin}) con accredito su c/c`
    };
    currentPortfolio.history.push(redeemOp);
    createDailySnapshot();
    saveData();

    // 3. Accredita il valore nominale sul wallet bancario (es. BPM c/c principale)
    let bankData = safeReadJson(BANK_DATA_FILE, BANK_DATA_BACKUP);
    let creditedAccountName = 'BPM';
    let creditedWalletName = 'Conto Principale';
    if (bankData && Array.isArray(bankData.accounts)) {
      let walletFound = false;
      for (const acc of bankData.accounts) {
        if (Array.isArray(acc.wallets)) {
          const w = acc.wallets.find(wal => wal.id === targetWalletId);
          if (w) {
            w.balance = Math.round(((Number(w.balance) || 0) + nominalAmount) * 100) / 100;
            creditedAccountName = acc.name;
            creditedWalletName = w.name;
            walletFound = true;
            break;
          }
        }
      }

      if (walletFound) {
        if (!Array.isArray(bankData.transactions)) {
          bankData.transactions = [];
        }
        bankData.transactions.push({
          id: `tx_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          date: new Date().toISOString().split('T')[0],
          amount: nominalAmount,
          type: 'INCOME',
          category: 'INVESTMENT',
          description: `Rimborso a scadenza ${btpItem.name} (${btpItem.isin})`,
          walletId: targetWalletId,
          timestamp: new Date().toISOString()
        });
        safeWriteJson(BANK_DATA_FILE, BANK_DATA_BACKUP, bankData);
      }
    }

    console.log(`[BTP REDEEM] Liquidato ${btpItem.name} per €${nominalAmount} sul wallet ${targetWalletId}`);
    return res.json({
      success: true,
      message: `Liquidato ${btpItem.name} per ${nominalAmount.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' })} accreditato su ${creditedAccountName} (${creditedWalletName}).`,
      redeemedBtp: btpItem,
      portfolio: getCombinedPortfolioResponse()
    });
  } catch (error) {
    console.error('[SERVER ERROR] BTP Redeem:', error);
    res.status(500).json({ error: error.message });
  }
});

app.delete('/api/v2/history/:id', (req, res) => {
    const { id } = req.params;
    const index = currentPortfolio.history.findIndex(h => h.id === id || h.date === id);
    
    if (index === -1) {
        return res.status(404).json({ success: false, error: "Operazione non trovata" });
    }
    
    const op = currentPortfolio.history[index];
    const targetPort = currentPortfolio[op.broker] || currentPortfolio.bpm;
    const ASSET_KEYS = ['equity', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'bond', 'overnight', 'gold'];

    if (op.type === 'SELL') {
        const soldLots = Number(op.lotsSold) || 0;
        const netAmt = Number(op.netAmount) || 0;
        targetPort[op.asset].lots = Math.round(((targetPort[op.asset].lots || 0) + soldLots) * 1000) / 1000;
        targetPort.cash = Math.max(0, Math.round(((targetPort.cash || 0) - netAmt) * 100) / 100);
    } else if (op.split) {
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

// POST /api/v2/allianz/quick-update
app.post('/api/v2/allianz/quick-update', (req, res) => {
    try {
        const { dossierKey = 'fidelity', totalValue, newTotal: incomingNewTotal, date } = req.body;
        if (!currentPortfolio.allianz) {
            ensureAllianzDossiers();
        }
        
        const newTotal = parseFloat(incomingNewTotal !== undefined ? incomingNewTotal : totalValue);
        if (isNaN(newTotal) || newTotal <= 0) {
            return res.status(400).json({ error: "Importo totale non valido." });
        }

        // If 'all' or 'consolidated', proportionally update both dossiers
        if (dossierKey === 'all' || dossierKey === 'consolidated') {
            const currentTotalAllianz = Object.values(currentPortfolio.allianz).reduce((s, d) => s + (d.totalValue || 0), 0);
            if (currentTotalAllianz > 0) {
                Object.keys(currentPortfolio.allianz).forEach(k => {
                    const d = currentPortfolio.allianz[k];
                    const dWeight = (d.totalValue || 0) / currentTotalAllianz;
                    const dNewTotal = Math.round(newTotal * dWeight * 100) / 100;
                    const dOldTotal = d.totalValue || 1;
                    if (d.assets) {
                        Object.values(d.assets).forEach(a => {
                            const w = (a.value || 0) / dOldTotal;
                            a.value = Math.round(dNewTotal * w * 100) / 100;
                            if (a.invested > 0) {
                                a.plusMinusPct = Math.round(((a.value - a.invested) / a.invested) * 10000) / 100;
                            }
                        });
                    }
                    d.totalValue = dNewTotal;
                    if (d.allocation) {
                        const eqVal = Object.values(d.assets || {}).filter(a => a.category === 'equity').reduce((s, a) => s + (a.value || 0), 0);
                        const boVal = Object.values(d.assets || {}).filter(a => a.category === 'bond').reduce((s, a) => s + (a.value || 0), 0);
                        const tot = eqVal + boVal;
                        const eqInv = d.allocation.equity?.invested || 21041.98;
                        const boInv = d.allocation.bond?.invested || 8958.02;
                        d.allocation.equity = {
                            value: Math.round(eqVal * 100) / 100,
                            invested: eqInv,
                            gain: Math.round((eqVal - eqInv) * 100) / 100,
                            gainPercent: eqInv > 0 ? Math.round(((eqVal - eqInv) / eqInv) * 10000) / 100 : 0,
                            percent: tot > 0 ? Math.round((eqVal / tot) * 10000) / 100 : 70.28
                        };
                        d.allocation.bond = {
                            value: Math.round(boVal * 100) / 100,
                            invested: boInv,
                            gain: Math.round((boVal - boInv) * 100) / 100,
                            gainPercent: boInv > 0 ? Math.round(((boVal - boInv) / boInv) * 10000) / 100 : 0,
                            percent: tot > 0 ? Math.round((boVal / tot) * 10000) / 100 : 29.72
                        };
                    }
                    if (d.totalInvested) {
                        d.gain = Math.round((d.totalValue - d.totalInvested) * 100) / 100;
                        d.gainPercent = Math.round((d.gain / d.totalInvested) * 10000) / 100;
                    }
                    d.lastUpdate = date || new Date().toISOString();
                    if (k === 'challenge_pro') {
                        recordChallengeProHistoryPoint(dNewTotal, req.body.notes || 'Aggiornamento proporzionale consolidato', date);
                    }
                });
            }
            saveData();
            return res.json({ success: true, totalValue: newTotal, allianz: currentPortfolio.allianz, portfolio: getCombinedPortfolioResponse() });
        }

        if (dossierKey === 'pension_fund') {
            const d = currentPortfolio.allianz.pension_fund || {};
            d.totalValue = newTotal;
            const totalContrib = (d.personalContributions || 0) + (d.tfrContributions || 0);
            d.totalInvested = totalContrib > 0 ? totalContrib : 37800;
            d.accruedInterest = Math.round((newTotal - d.totalInvested) * 100) / 100;
            d.gain = d.accruedInterest;
            d.gainPercent = d.totalInvested > 0 ? Math.round((d.gain / d.totalInvested) * 10000) / 100 : 0;
            d.lastUpdate = date || new Date().toISOString();
            currentPortfolio.allianz.pension_fund = d;
            saveData();
            console.log(`[ALLIANZ UPDATE] Aggiornato Fondo Pensione Allianz Insieme a €${newTotal}, Interessi: €${d.accruedInterest} (${d.gainPercent}%)`);
            return res.json({ 
                success: true, 
                totalValue: d.totalValue, 
                pensionFund: d, 
                allianz: currentPortfolio.allianz, 
                portfolio: getCombinedPortfolioResponse() 
            });
        }

        const dossier = currentPortfolio.allianz[dossierKey];
        if (!dossier) {
            return res.status(404).json({ error: `Dossier '${dossierKey}' non trovato in Allianz.` });
        }

        const oldTotal = dossier.totalValue || Object.values(dossier.assets || {}).reduce((s, a) => s + (a.value || 0), 0);
        if (oldTotal > 0 && dossier.assets) {
            Object.values(dossier.assets).forEach(a => {
                const weight = (a.value || 0) / oldTotal;
                a.value = Math.round(newTotal * weight * 100) / 100;
                if (a.invested > 0) {
                    a.plusMinusPct = Math.round(((a.value - a.invested) / a.invested) * 10000) / 100;
                }
            });
        }
        dossier.totalValue = newTotal;
        dossier.lastUpdate = date || new Date().toISOString();

        if (dossierKey === 'challenge_pro') {
            recordChallengeProHistoryPoint(newTotal, req.body.notes || 'Aggiornamento manuale valore', date);
        }

        if (dossier.allocation) {
            const eqVal = Object.values(dossier.assets || {}).filter(a => a.category === 'equity').reduce((s, a) => s + (a.value || 0), 0);
            const boVal = Object.values(dossier.assets || {}).filter(a => a.category === 'bond').reduce((s, a) => s + (a.value || 0), 0);
            const tot = eqVal + boVal;
            const eqInv = dossier.allocation.equity?.invested || 21041.98;
            const boInv = dossier.allocation.bond?.invested || 8958.02;
            dossier.allocation.equity = {
                value: Math.round(eqVal * 100) / 100,
                invested: eqInv,
                gain: Math.round((eqVal - eqInv) * 100) / 100,
                gainPercent: eqInv > 0 ? Math.round(((eqVal - eqInv) / eqInv) * 10000) / 100 : 0,
                percent: tot > 0 ? Math.round((eqVal / tot) * 10000) / 100 : 70.28
            };
            dossier.allocation.bond = {
                value: Math.round(boVal * 100) / 100,
                invested: boInv,
                gain: Math.round((boVal - boInv) * 100) / 100,
                gainPercent: boInv > 0 ? Math.round(((boVal - boInv) / boInv) * 10000) / 100 : 0,
                percent: tot > 0 ? Math.round((boVal / tot) * 10000) / 100 : 29.72
            };
        }
        if (dossier.totalInvested) {
            dossier.gain = Math.round((dossier.totalValue - dossier.totalInvested) * 100) / 100;
            dossier.gainPercent = Math.round((dossier.gain / dossier.totalInvested) * 10000) / 100;
        }

        saveData();
        console.log(`[ALLIANZ UPDATE] Aggiornato totale ${dossierKey} a €${newTotal}`);
        const fundsObj = {};
        if (dossier.assets) {
            Object.values(dossier.assets).forEach(a => {
                const fidKey = a.id || a.isin;
                const enriched = {
                    ...a,
                    marketValue: a.value,
                    units: a.lots || 0,
                    costNav: a.pmc || 0,
                    currentNav: a.price || 0,
                    bookCost: a.invested || 0,
                    performancePercent: a.plusMinusPct || 0
                };
                fundsObj[fidKey] = enriched;
                fundsObj[a.isin] = enriched;
            });
        }
        res.json({ success: true, totalValue: dossier.totalValue, funds: fundsObj, allianz: currentPortfolio.allianz, portfolio: getCombinedPortfolioResponse() });
    } catch (e) {
        console.error('[SERVER ERROR] Allianz quick update:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/v2/allianz/pension-fund
app.post('/api/v2/allianz/pension-fund', (req, res) => {
    try {
        ensureAllianzDossiers();
        const d = currentPortfolio.allianz.pension_fund || {};
        const { 
            totalValue, 
            personalContributions, 
            tfrContributions, 
            addContribution, 
            addTfrContribution, 
            contributionType, 
            amount, 
            note, 
            notes, 
            date, 
            updateTotalValue = true,
            startDate
        } = req.body;
        
        if (!Array.isArray(d.contributionsHistory)) {
            d.contributionsHistory = [];
        }
        if (startDate) d.startDate = startDate;

        // Aggiunta specifica quota TFR
        if (addTfrContribution !== undefined || (contributionType === 'tfr' && amount)) {
            const tfrAmt = parseFloat(addTfrContribution || amount) || 0;
            if (tfrAmt > 0) {
                d.tfrContributions = Math.round(((d.tfrContributions || 0) + tfrAmt) * 100) / 100;
                if (updateTotalValue) {
                    d.totalValue = Math.round(((d.totalValue || 0) + tfrAmt) * 100) / 100;
                }
                d.contributionsHistory.unshift({
                    id: 'tfr_' + Date.now(),
                    date: date || new Date().toISOString(),
                    type: 'tfr',
                    amount: tfrAmt,
                    note: note || 'Quota TFR versata dall\'azienda'
                });
            }
        }

        // Aggiunta specifica versamento volontario
        if (addContribution !== undefined || (contributionType === 'voluntary' && amount)) {
            const volAmt = parseFloat(addContribution || amount) || 0;
            if (volAmt > 0) {
                d.personalContributions = Math.round(((d.personalContributions || 0) + volAmt) * 100) / 100;
                if (updateTotalValue) {
                    d.totalValue = Math.round(((d.totalValue || 0) + volAmt) * 100) / 100;
                }
                d.contributionsHistory.unshift({
                    id: 'vol_' + Date.now(),
                    date: date || new Date().toISOString(),
                    type: 'voluntary',
                    amount: volAmt,
                    note: note || 'Versamento volontario deducibile IRPEF'
                });
            }
        }

        if (personalContributions !== undefined) d.personalContributions = parseFloat(personalContributions) || 0;
        if (tfrContributions !== undefined) d.tfrContributions = parseFloat(tfrContributions) || 0;
        if (totalValue !== undefined) d.totalValue = parseFloat(totalValue) || 0;
        if (notes !== undefined) d.notes = notes;
        
        // Ricalcolo esatto totale versato, interessi e rendimento percentuale
        d.totalInvested = Math.round(((d.personalContributions || 0) + (d.tfrContributions || 0)) * 100) / 100;
        d.accruedInterest = Math.round((d.totalValue - d.totalInvested) * 100) / 100;
        d.gain = d.accruedInterest;
        d.gainPercent = d.totalInvested > 0 ? Math.round((d.gain / d.totalInvested) * 10000) / 100 : 0;
        d.lastUpdate = date || new Date().toISOString();
        currentPortfolio.allianz.pension_fund = d;
        
        saveData();
        console.log(`[ALLIANZ PENSION] Aggiornato fondo pensione: totale €${d.totalValue}, pers €${d.personalContributions}, tfr €${d.tfrContributions}, interessi €${d.accruedInterest} (${d.gainPercent}%)`);
        res.json({ success: true, pensionFund: d, allianz: currentPortfolio.allianz, portfolio: getCombinedPortfolioResponse() });
    } catch (e) {
        console.error('[SERVER ERROR] Allianz pension fund:', e);
        res.status(500).json({ error: e.message });
    }
});

// POST /api/v2/portfolio/investment
app.post('/api/v2/portfolio/investment', (req, res) => {
    try {
        const { 
            section,
            broker,
            dossierKey = 'fidelity',
            assetKey, 
            name,
            isin,
            lots,
            nominal,
            pmc,
            price,
            unitPrice,
            value,
            marketValue,
            reportUrl,
            notes
        } = req.body;

        const targetSection = section || broker;
        if (!targetSection || !assetKey) {
            return res.status(400).json({ error: "Parametri 'section' (o 'broker') e 'assetKey' obbligatori." });
        }

        const targetLots = lots !== undefined ? lots : nominal;
        const targetPrice = price !== undefined ? price : unitPrice;
        const targetValue = value !== undefined ? value : marketValue;

        if (targetSection === 'allianz') {
            ensureAllianzDossiers();
            let effectiveDossierKey = dossierKey;
            if (assetKey.startsWith('chp_') || (currentPortfolio.allianz?.challenge_pro?.assets && currentPortfolio.allianz.challenge_pro.assets[assetKey])) {
                effectiveDossierKey = 'challenge_pro';
            }
            if (!currentPortfolio.allianz[effectiveDossierKey]) currentPortfolio.allianz[effectiveDossierKey] = { assets: {} };
            const assetsObj = currentPortfolio.allianz[effectiveDossierKey].assets || {};
            
            let targetAsset = assetsObj[assetKey] || Object.values(assetsObj).find(a => a.id === assetKey || a.isin === assetKey);
            if (!targetAsset) {
                targetAsset = { id: assetKey, isin: assetKey };
                assetsObj[assetKey] = targetAsset;
            }

            if (name !== undefined) targetAsset.name = name;
            if (isin !== undefined) targetAsset.isin = isin;
            if (targetValue !== undefined) targetAsset.value = parseFloat(targetValue) || 0;
            if (pmc !== undefined) targetAsset.pmc = parseFloat(pmc) || 0;
            if (targetPrice !== undefined) targetAsset.price = parseFloat(targetPrice) || 0;
            if (targetLots !== undefined) targetAsset.lots = parseFloat(targetLots) || 0;
            if (reportUrl !== undefined) targetAsset.reportUrl = (reportUrl || '').trim();
            if (notes !== undefined) targetAsset.notes = notes;

            const newTotalVal = Object.values(assetsObj).reduce((sum, a) => sum + (Number(a.value) || 0), 0);
            currentPortfolio.allianz[effectiveDossierKey].totalValue = Math.round(newTotalVal * 100) / 100;
            currentPortfolio.allianz[effectiveDossierKey].lastUpdate = new Date().toISOString();

            if (currentPortfolio.allianz[effectiveDossierKey].allocation) {
                const eqVal = Object.values(assetsObj).filter(a => a.category === 'equity').reduce((s, a) => s + (Number(a.value) || 0), 0);
                const boVal = Object.values(assetsObj).filter(a => a.category === 'bond').reduce((s, a) => s + (Number(a.value) || 0), 0);
                const tot = eqVal + boVal;
                const eqInv = currentPortfolio.allianz[effectiveDossierKey].allocation.equity?.invested || 21041.98;
                const boInv = currentPortfolio.allianz[effectiveDossierKey].allocation.bond?.invested || 8958.02;
                currentPortfolio.allianz[effectiveDossierKey].allocation.equity = {
                    value: Math.round(eqVal * 100) / 100,
                    invested: eqInv,
                    gain: Math.round((eqVal - eqInv) * 100) / 100,
                    gainPercent: eqInv > 0 ? Math.round(((eqVal - eqInv) / eqInv) * 10000) / 100 : 0,
                    percent: tot > 0 ? Math.round((eqVal / tot) * 10000) / 100 : 70.28
                };
                currentPortfolio.allianz[effectiveDossierKey].allocation.bond = {
                    value: Math.round(boVal * 100) / 100,
                    invested: boInv,
                    gain: Math.round((boVal - boInv) * 100) / 100,
                    gainPercent: boInv > 0 ? Math.round(((boVal - boInv) / boInv) * 10000) / 100 : 0,
                    percent: tot > 0 ? Math.round((boVal / tot) * 10000) / 100 : 29.72
                };
            }
            if (currentPortfolio.allianz[effectiveDossierKey].totalInvested) {
                currentPortfolio.allianz[effectiveDossierKey].gain = Math.round((currentPortfolio.allianz[effectiveDossierKey].totalValue - currentPortfolio.allianz[effectiveDossierKey].totalInvested) * 100) / 100;
                currentPortfolio.allianz[effectiveDossierKey].gainPercent = Math.round((currentPortfolio.allianz[effectiveDossierKey].gain / currentPortfolio.allianz[effectiveDossierKey].totalInvested) * 10000) / 100;
            }
            if (effectiveDossierKey === 'challenge_pro') {
                recordChallengeProHistoryPoint(currentPortfolio.allianz[effectiveDossierKey].totalValue, notes || `Aggiornamento fondo interno ${assetKey}`);
            }
        } else if (targetSection === 'bpm' || targetSection === 'traderepublic') {
            const brokerPort = currentPortfolio[targetSection] || currentPortfolio.bpm;
            if (brokerPort[assetKey]) {
                if (lots !== undefined) brokerPort[assetKey].lots = parseFloat(lots) || 0;
                if (pmc !== undefined) brokerPort[assetKey].pmc = parseFloat(pmc) || 0;
                if (isin !== undefined) brokerPort[assetKey].isin = isin;
                if (reportUrl !== undefined) brokerPort[assetKey].reportUrl = (reportUrl || '').trim();
                if (notes !== undefined) brokerPort[assetKey].notes = notes;
            }
        } else if (targetSection === 'btp') {
            if (currentPortfolio.btp && currentPortfolio.btp[assetKey]) {
                const btp = currentPortfolio.btp[assetKey];
                if (nominal !== undefined) btp.nominal = parseFloat(nominal) || 0;
                if (name !== undefined) btp.name = name;
                if (isin !== undefined) btp.isin = isin;
                if (reportUrl !== undefined) btp.reportUrl = (reportUrl || '').trim();
                if (notes !== undefined) btp.notes = notes;

                const totalNom = Object.keys(currentPortfolio.btp)
                    .filter(k => k.startsWith('btp'))
                    .reduce((acc, k) => acc + (Number(currentPortfolio.btp[k].nominal) || 0), 0);
                currentPortfolio.btp.totalNominal = totalNom;
            }
        } else if (section === 'history') {
            const histItem = (currentPortfolio.history || []).find(h => String(h.id || h.date) === String(assetKey));
            if (histItem) {
                if (reportUrl !== undefined) histItem.reportUrl = (reportUrl || '').trim();
                if (notes !== undefined) histItem.notes = notes;
                if (req.body.totalAmount !== undefined) histItem.totalAmount = parseFloat(req.body.totalAmount) || 0;
                if (req.body.month !== undefined) histItem.month = req.body.month;
                if (req.body.broker !== undefined) histItem.broker = req.body.broker;
            }
        }

        saveData();
        console.log(`[INVESTMENT UPDATE] Aggiornato investimento ${section}:${assetKey} e salvato su portfolio.json`);
        res.json({ success: true, portfolio: getCombinedPortfolioResponse() });
    } catch (e) {
        console.error('[SERVER ERROR] Investment update:', e);
        res.status(500).json({ error: e.message });
    }
});

app.post('/api/v2/send-email', async (req, res) => {
    try {
        const { portfolio: reqPortfolio, market: reqMarket, wallets: reqWallets = [], transactions: reqTransactions = [] } = req.body || {};
        const portfolio = reqPortfolio || getCombinedPortfolioResponse();
        const market = reqMarket || marketData;

        if (!portfolio || !market) {
            return res.status(400).json({ error: "Dati di portafoglio o di mercato mancanti." });
        }

        // Fallback to disk bank_data.json if wallets were not passed
        let wallets = Array.isArray(reqWallets) && reqWallets.length > 0 ? reqWallets : [];
        let transactions = Array.isArray(reqTransactions) && reqTransactions.length > 0 ? reqTransactions : [];
        if (wallets.length === 0) {
            const diskBank = safeReadJson(BANK_DATA_FILE, BANK_DATA_BACKUP) || {};
            if (Array.isArray(diskBank.accounts)) {
                diskBank.accounts.forEach(acc => {
                    if (acc.id === 'acc_pac') return;
                    (acc.wallets || []).forEach(w => {
                        wallets.push({
                            ...w,
                            accountName: acc.name,
                            accountIcon: acc.icon,
                            accountColor: acc.color
                        });
                    });
                });
            }
            if (transactions.length === 0 && Array.isArray(diskBank.transactions)) {
                transactions = diskBank.transactions;
            }
        }

        const formatEuro = (val) => {
            return new Intl.NumberFormat('it-IT', {
                style: 'currency',
                currency: 'EUR',
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            }).format(Number(val) || 0);
        };
        const formatLots = (val) => {
            const num = parseFloat(val);
            if (isNaN(num)) return '0';
            return Number.isInteger(num) ? num.toString() : num.toFixed(3);
        };

        const ASSETS = ['equity', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'bond', 'overnight', 'gold'];
        const assetLabels = {
            equity: 'Azionario (VWCE)',
            smallcap: 'Global All-Cap (VALL)',
            dividend: 'High Dividend (VHYA)',
            scv_us: 'USA Small Cap Value (ZPRV)',
            scv_eu: 'Europe Small Cap Value (ZPRX)',
            bond: 'Obbligazionario (AGGH)',
            overnight: 'Overnight (XEON)',
            gold: 'Oro Fisico (SGLN/SGLD)'
        };
        const assetThemeColors = {
            equity: '#6366f1',
            bond: '#06b6d4',
            gold: '#f59e0b',
            smallcap: '#10b981',
            dividend: '#14b8a6',
            scv_us: '#f43f5e',
            scv_eu: '#a855f7',
            overnight: '#8b5cf6'
        };

        const getAssetPrice = (port, a, mkt) => {
            const isin = port?.[a]?.isin;
            if (isin && isin !== 'N/A' && mkt?.isinPrices?.[isin] !== undefined) {
                return mkt.isinPrices[isin];
            }
            return mkt?.prices?.[a] || 0;
        };

        const bpmPort = portfolio.bpm || portfolio;
        const trPort = portfolio.traderepublic || { equity: { lots: 0 }, smallcap: { lots: 0 }, dividend: { lots: 0 }, scv_us: { lots: 0 }, scv_eu: { lots: 0 }, bond: { lots: 0 }, gold: { lots: 0 }, overnight: { lots: 0 }, cash: 0, totalCommissions: 0 };

        // 1. Portafoglio ETF BPM
        let bpmTotal = (bpmPort.cash || 0);
        let bpmInvested = (bpmPort.cash || 0);
        ['equity', 'bond', 'gold', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'overnight'].forEach(a => {
            const price = getAssetPrice(bpmPort, a, market);
            const lots = bpmPort[a]?.lots ?? 0;
            const pmc = bpmPort[a]?.pmc ?? 0;
            bpmTotal += lots * price;
            bpmInvested += lots * pmc;
        });
        const bpmTotalCalc = bpmTotal || 1;
        const bpmPnL = bpmTotal - bpmInvested;
        const bpmPnLPct = bpmInvested > 0 ? (bpmPnL / bpmInvested) * 100 : 0;

        const bpmTargets = { equity: 0.60, smallcap: 0.00, dividend: 0.00, scv_us: 0.00, scv_eu: 0.00, bond: 0.35, gold: 0.05, overnight: 0 };
        const bpmAssetsList = [];
        ['equity', 'bond', 'gold', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'overnight'].forEach(a => {
            const price = getAssetPrice(bpmPort, a, market);
            const lots = bpmPort[a]?.lots ?? 0;
            const pmc = bpmPort[a]?.pmc ?? 0;
            const value = lots * price;
            const cost = lots * pmc;
            const pnl = value - cost;
            const pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
            const signal = market.signals?.[a] || { trend: 0, vol: 'low', dd: 'shallow' };
            bpmAssetsList.push({ key: a, label: assetLabels[a], isin: bpmPort[a]?.isin || '', lots, pmc, price, value, pnl, pnlPct, color: assetThemeColors[a], signal });
        });

        const bpmRowsHtml = bpmAssetsList.filter(item => item.lots > 0).map(item => {
            const pct = (item.value / bpmTotalCalc) * 100;
            const targetPct = (bpmTargets[item.key] || 0) * 100;
            const gap = pct - targetPct;
            const pnlColor = item.pnl >= 0 ? '#10b981' : '#ef4444';

            return `
                <tr style="border-bottom: 1px solid #1e293b;">
                    <td style="padding: 10px 8px; font-weight: 600; color: #f8fafc;">
                        <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:${item.color}; margin-right:6px;"></span>${item.label}
                        <div style="font-size: 10px; color: #64748b; font-family: monospace; margin-left: 14px;">${item.isin}</div>
                    </td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatLots(item.lots)}</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatEuro(item.pmc)}</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatEuro(item.price)}</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #ffffff;">${formatEuro(item.value)}</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 600; color: ${pnlColor};">
                        ${item.pnl >= 0 ? '+' : ''}${formatEuro(item.pnl)} <span style="font-size:10px;">(${item.pnlPct >= 0 ? '+' : ''}${item.pnlPct.toFixed(1)}%)</span>
                    </td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${pct.toFixed(1)}%</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 600; color: ${gap >= 0 ? '#10b981' : '#f59e0b'};">
                        ${gap >= 0 ? '+' : ''}${gap.toFixed(1)}%
                    </td>
                </tr>
            `;
        }).join('');

        // 2. Portafoglio ETF Trade Republic (100% Azionario PAC: 65% VALL / 15% VHYA / 10% ZPRV / 10% ZPRX)
        let trTotal = (trPort.cash || 0);
        let trInvested = (trPort.cash || 0);
        ['equity', 'smallcap', 'dividend', 'scv_us', 'scv_eu', 'bond', 'gold'].forEach(a => {
            const price = getAssetPrice(trPort, a, market);
            const lots = trPort[a]?.lots ?? 0;
            const pmc = trPort[a]?.pmc ?? 0;
            trTotal += lots * price;
            trInvested += lots * pmc;
        });
        const trTotalCalc = trTotal || 1;
        const trPnL = trTotal - trInvested;
        const trPnLPct = trInvested > 0 ? (trPnL / trInvested) * 100 : 0;

        const trTargets = { equity: 0.00, smallcap: 0.65, dividend: 0.15, scv_us: 0.10, scv_eu: 0.10, bond: 0.00, gold: 0.00 };
        const trAssetsList = [];
        ['smallcap', 'dividend', 'scv_us', 'scv_eu', 'equity', 'bond', 'gold'].forEach(a => {
            const price = getAssetPrice(trPort, a, market);
            const lots = trPort[a]?.lots ?? 0;
            const pmc = trPort[a]?.pmc ?? 0;
            const value = lots * price;
            const cost = lots * pmc;
            const pnl = value - cost;
            const pnlPct = cost > 0 ? (pnl / cost) * 100 : 0;
            let label = assetLabels[a];
            if (a === 'smallcap') label = 'Vanguard FTSE Global All-Cap (VALL)';
            else if (a === 'dividend') label = 'Vanguard All-World High Dividend (VHYA)';
            else if (a === 'scv_us') label = 'SPDR MSCI USA Small Cap Value (ZPRV)';
            else if (a === 'scv_eu') label = 'SPDR MSCI Europe Small Cap Value (ZPRX)';
            else if (a === 'equity') label = 'Azionario Saveback (VWCE)';
            trAssetsList.push({ key: a, label, isin: trPort[a]?.isin || '', lots, pmc, price, value, pnl, pnlPct, color: (a === 'smallcap' ? '#10b981' : assetThemeColors[a]) });
        });

        const trRowsHtml = trAssetsList.filter(item => item.lots > 0 || (trTargets[item.key] || 0) > 0).map(item => {
            const pct = trTotal > 0 && item.lots > 0 ? (item.value / trTotalCalc) * 100 : 0;
            const targetPct = (trTargets[item.key] || 0) * 100;
            const gap = pct - targetPct;
            const pnlColor = item.pnl >= 0 ? '#10b981' : '#ef4444';

            return `
                <tr style="border-bottom: 1px solid #1e293b;">
                    <td style="padding: 10px 8px; font-weight: 600; color: #f8fafc;">
                        <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:${item.color}; margin-right:6px;"></span>${item.label}
                        <div style="font-size: 10px; color: #64748b; font-family: monospace; margin-left: 14px;">${item.isin}</div>
                    </td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatLots(item.lots)}</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatEuro(item.pmc)}</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatEuro(item.price)}</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #ffffff;">${formatEuro(item.value)}</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 600; color: ${pnlColor};">
                        ${item.lots > 0 ? `${item.pnl >= 0 ? '+' : ''}${formatEuro(item.pnl)} <span style="font-size:10px;">(${item.pnlPct >= 0 ? '+' : ''}${item.pnlPct.toFixed(1)}%)</span>` : '—'}
                    </td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${pct.toFixed(1)}%</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 600; color: ${gap >= 0 ? '#10b981' : '#f59e0b'};">
                        ${targetPct > 0 ? `${gap >= 0 ? '+' : ''}${gap.toFixed(1)}%` : '—'}
                    </td>
                </tr>
            `;
        }).join('');

        // 3. ETF Total & P&L
        const etfCurrent = bpmTotal + trTotal;
        const etfInitial = bpmInvested + trInvested;
        const allCommissions = parseFloat(bpmPort.totalCommissions || 0) + parseFloat(trPort.totalCommissions || 0);
        const etfGrossPnL = etfCurrent - etfInitial;
        const etfGrossPct = etfInitial > 0 ? (etfGrossPnL / etfInitial) * 100 : 0;
        const etfNetPnL = etfGrossPnL > 0 ? etfGrossPnL * 0.74 : etfGrossPnL;

        // 4. BTP Valore (100.000 € nominal, 12.5% tax)
        const btpObj = portfolio.btp || currentPortfolio.btp || {};
        const btpNominalVal = Number(btpObj.totalNominal || portfolio.totalBtpNominal || 100000);
        const btpSchedule = [
            { name: 'BTP Valore 2028 (Ott 2023)', isin: 'IT0005565400', nominal: Number(btpObj.btp1?.nominal ?? 20000), grossRate: 4.10, netQuarterly: 179.38, netAnnual: 717.50 },
            { name: 'BTP Valore 2032 (Ott 2025)', isin: 'IT0005672024', nominal: Number(btpObj.btp2?.nominal ?? 50000), grossRate: 2.60, netQuarterly: 284.38, netAnnual: 1137.50 },
            { name: 'BTP Valore 2031 (Ott 2026)', isin: 'IT0005735201', nominal: Number(btpObj.btp3?.nominal ?? 30000), grossRate: 3.75, netQuarterly: 246.09, netAnnual: 984.36 }
        ].filter(b => b.nominal > 0);
        const btpAnnualNetTotal = btpSchedule.reduce((s, b) => s + b.netAnnual, 0);
        const btpQuarterlyNetTotal = btpSchedule.reduce((s, b) => s + b.netQuarterly, 0);

        const btpRowsHtml = btpSchedule.map(b => `
            <tr style="border-bottom: 1px solid #1e293b;">
                <td style="padding: 10px 8px; font-weight: 600; color: #f8fafc;">
                    🇮🇹 ${b.name}
                    <div style="font-size: 10px; color: #64748b; font-family: monospace;">${b.isin}</div>
                </td>
                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #ffffff; font-weight: 700;">${formatEuro(b.nominal)}</td>
                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #60a5fa;">${b.grossRate.toFixed(2)}%</td>
                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #10b981;">+${formatEuro(b.netQuarterly)} / trim</td>
                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #10b981;">+${formatEuro(b.netAnnual)} / anno</td>
            </tr>
        `).join('');

        // 5. Allianz Wealth & Previdenza (Fidelity PIC + Challenge Pro + Fondo Pensione)
        const allianzData = portfolio.allianz || currentPortfolio.allianz || {};
        const fid = allianzData.fidelity || {};
        const chp = allianzData.challenge_pro || {};
        const pf = allianzData.pension_fund || {};

        const fidVal = Number(fid.totalValue) || 30017.24;
        const fidInv = Number(fid.totalInvested) || 19937.30;
        const fidPnL = fidVal - fidInv;
        const fidPnLPct = fidInv > 0 ? (fidPnL / fidInv) * 100 : 0;

        const chpVal = Number(chp.totalValue) || 36824.09;
        const chpInv = Number(chp.totalInvested) || 30000.00;
        const chpPnL = chpVal - chpInv;
        const chpPnLPct = chpInv > 0 ? (chpPnL / chpInv) * 100 : 0;
        const chpEqVal = Number(chp.allocation?.equity?.value) || (chpVal * 0.7028);
        const chpBoVal = Number(chp.allocation?.bond?.value) || (chpVal * 0.2972);

        const allianzDossierVal = fidVal + chpVal;
        const allianzDossierInv = fidInv + chpInv;
        const allianzDossierPnL = allianzDossierVal - allianzDossierInv;
        const allianzDossierPnLPct = allianzDossierInv > 0 ? (allianzDossierPnL / allianzDossierInv) * 100 : 0;

        const pensionVal = Number(pf.totalValue) || 44300.00;
        const pensionPers = Number(pf.personalContributions) || 12800.00;
        const pensionTfr = Number(pf.tfrContributions) || 25000.00;
        const pensionInv = Number(pf.totalInvested) || (pensionPers + pensionTfr);
        const pensionGain = Number(pf.accruedInterest) || (pensionVal - pensionInv);
        const pensionGainPct = pensionInv > 0 ? (pensionGain / pensionInv) * 100 : 0;

        // 6. Liquidità Conti & Rendita Remunerata
        let availableLiquidity = 0;
        let remuneratedLiquidity = 0;
        let accountsAnnualGrossInterest = 0;
        const walletRows = [];
        wallets.forEach(w => {
            if (w.type !== 'INVESTMENT_PAC' && w.type !== 'PENSION_FUND' && w.id !== 'w_pension_main') {
                const bal = Number(w.balance) || 0;
                availableLiquidity += bal;
                const rate = Number(w.interestRate) || 0;
                if (rate > 0 && bal > 0) {
                    remuneratedLiquidity += bal;
                    accountsAnnualGrossInterest += bal * (rate / 100);
                }
                walletRows.push(w);
            }
        });
        const accountsAnnualNetInterest = accountsAnnualGrossInterest * 0.74;
        const totalPassiveAnnualNet = btpAnnualNetTotal + accountsAnnualNetInterest;
        const totalPassiveMonthlyNet = totalPassiveAnnualNet / 12;

        // 7. Totali Patrimoniali & P&L Globale
        const totalInvestedMarketValue = etfCurrent + btpNominalVal + allianzDossierVal;
        const financialAvailableTotal = availableLiquidity + totalInvestedMarketValue;
        const globalNetWorthWithPension = financialAvailableTotal + pensionVal;

        const totalMarketGrossPnL = etfGrossPnL + allianzDossierPnL;
        const totalMarketCostBase = etfInitial + allianzDossierInv;
        const totalMarketGrossPct = totalMarketCostBase > 0 ? (totalMarketGrossPnL / totalMarketCostBase) * 100 : 0;

        // 8. Bilanciamento Globale Look-Through (ETF + BTP + Allianz Wealth)
        const eqEtfVal = ((bpmPort.equity?.lots || 0) * getAssetPrice(bpmPort, 'equity', market))
            + ((bpmPort.smallcap?.lots || 0) * getAssetPrice(bpmPort, 'smallcap', market))
            + ((trPort.equity?.lots || 0) * getAssetPrice(trPort, 'equity', market))
            + ((trPort.smallcap?.lots || 0) * getAssetPrice(trPort, 'smallcap', market))
            + ((trPort.dividend?.lots || 0) * getAssetPrice(trPort, 'dividend', market))
            + ((trPort.scv_us?.lots || 0) * getAssetPrice(trPort, 'scv_us', market))
            + ((trPort.scv_eu?.lots || 0) * getAssetPrice(trPort, 'scv_eu', market));
        const bondEtfVal = ((bpmPort.bond?.lots || 0) * getAssetPrice(bpmPort, 'bond', market))
            + ((trPort.bond?.lots || 0) * getAssetPrice(trPort, 'bond', market));
        const goldEtfVal = ((bpmPort.gold?.lots || 0) * getAssetPrice(bpmPort, 'gold', market))
            + ((trPort.gold?.lots || 0) * getAssetPrice(trPort, 'gold', market));

        const globalEq = eqEtfVal + fidVal + chpEqVal;
        const globalBo = bondEtfVal + btpNominalVal + chpBoVal;
        const globalGo = goldEtfVal;
        const lookThroughTotal = (globalEq + globalBo + globalGo) || 1;

        const lookThroughRows = [
            { label: 'Azionario Globale (VALL/VWCE + VHYA + ZPRV + ZPRX + Allianz)', val: globalEq, pct: (globalEq / lookThroughTotal) * 100, target: 60.0, color: '#6366f1' },
            { label: 'Obbligazionario (BTP Valore + AGGH + CHP Obbl.)', val: globalBo, pct: (globalBo / lookThroughTotal) * 100, target: 35.0, color: '#06b6d4' },
            { label: 'Oro Fisico (iShares Physical Gold)', val: globalGo, pct: (globalGo / lookThroughTotal) * 100, target: 5.0, color: '#f59e0b' }
        ].map(r => {
            const gapPct = r.pct - r.target;
            const gapEuro = r.val - (lookThroughTotal * (r.target / 100));
            const gapColor = Math.abs(gapPct) <= 2.5 ? '#10b981' : (gapPct > 0 ? '#38bdf8' : '#f59e0b');
            return `
                <tr style="border-bottom: 1px solid #1e293b;">
                    <td style="padding: 10px 8px; font-weight: 600; color: #f8fafc;">
                        <span style="display:inline-block; width:8px; height:8px; border-radius:50%; background:${r.color}; margin-right:6px;"></span>${r.label}
                    </td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #ffffff;">${formatEuro(r.val)}</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${r.pct.toFixed(1)}%</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #94a3b8;">${r.target.toFixed(1)}%</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: ${gapColor};">
                        ${gapPct >= 0 ? '+' : ''}${gapPct.toFixed(1)}% (${gapEuro >= 0 ? '+' : ''}${formatEuro(gapEuro)})
                    </td>
                </tr>
            `;
        }).join('');

        // Wallet Rows Html (Conti Correnti & Remunerati)
        const walletRowsHtml = walletRows.map(w => {
            const rate = Number(w.interestRate) || 0;
            const bal = Number(w.balance) || 0;
            const netAnnual = bal > 0 && rate > 0 ? (bal * (rate / 100) * 0.74) : 0;
            const promoBadge = w.promoMonths ? ` <span style="background:#0284c7; color:#ffffff; padding:1px 6px; border-radius:4px; font-size:10px; font-weight:700;">Promo ${w.promoMonths}M</span>` : '';
            const typeLabel = w.type === 'SAVINGS'
                ? `Conto Deposito (${rate}% lordo)`
                : w.type === 'STANDARD_SAVINGS'
                    ? `Conto Remunerato (${rate}% lordo)${promoBadge}`
                    : w.type === 'CREDIT_CARD'
                        ? 'Carta di Credito (Addebito il 15)'
                        : 'Conto Corrente';
            const icon = w.accountIcon || w.icon || '🏦';
            const bankPrefix = w.accountName ? `<strong style="color: #60a5fa;">${w.accountName}</strong> &bull; ` : '';
            const balColor = bal < 0 ? '#ef4444' : '#10b981';
            return `
                <tr style="border-bottom: 1px solid #1e293b;">
                    <td style="padding: 10px 8px; font-weight: 600; color: #f8fafc;">${icon} ${bankPrefix}${w.name}</td>
                    <td style="padding: 10px 8px; color: #94a3b8; font-size: 12px;">${typeLabel}</td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #f59e0b; font-size: 12px;">
                        ${netAnnual > 0 ? `+${formatEuro(netAnnual)}/anno` : '—'}
                    </td>
                    <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: ${balColor};">${formatEuro(bal)}</td>
                </tr>
            `;
        }).join('');

        // History PAC executions (last 5)
        const historyList = portfolio.history || [];
        const lastExecutions = historyList.slice(-5).reverse();
        const historyRowsHtml = lastExecutions.length === 0
            ? `<tr><td colspan="4" style="padding: 12px; text-align: center; color: #94a3b8; font-size: 12px;">Nessuna operazione PAC registrata.</td></tr>`
            : lastExecutions.map(op => {
                const dateStr = new Date(op.date).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric' });
                const brokerLabel = op.broker === 'traderepublic' ? 'Trade Republic' : 'BPM';
                return `
                    <tr style="border-bottom: 1px solid #1e293b;">
                        <td style="padding: 10px 8px; color: #f8fafc;">${dateStr}</td>
                        <td style="padding: 10px 8px; color: #94a3b8;">${op.month || '-'}</td>
                        <td style="padding: 10px 8px; font-weight: 600; color: #60a5fa;">${brokerLabel}${op.isCashback ? ' (Saveback 1%)' : ''}</td>
                        <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #ffffff;">${formatEuro(op.totalAmount)}</td>
                    </tr>
                `;
            }).join('');

        const dateStr = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
        const timeStr = new Date().toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

        const htmlContent = `
        <!DOCTYPE html>
        <html lang="it">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Panoramica Investimenti &amp; Patrimonio OdusIA</title>
        </head>
        <body style="margin: 0; padding: 0; background-color: #07090e; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #f1f5f9;">
            <div style="max-width: 820px; margin: 0 auto; padding: 24px 14px;">

                <!-- HEADER -->
                <div style="background-color: #0f172a; border: 1px solid #1e293b; border-top: 4px solid #6366f1; border-radius: 16px; padding: 26px 24px; text-align: center; margin-bottom: 20px;">
                    <div style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #818cf8; font-weight: 700; margin-bottom: 6px;">
                        ODUSIA &bull; EXECUTIVE WEALTH REPORT
                    </div>
                    <h1 style="margin: 0; font-size: 24px; font-weight: 800; color: #ffffff;">
                        📊 Panoramica Investimenti &amp; Quadro Patrimoniale
                    </h1>
                    <p style="margin: 8px 0 0 0; font-size: 12px; color: #94a3b8; font-family: monospace;">
                        Aggiornato a ${dateStr} &bull; ore ${timeStr}
                    </p>
                </div>

                <!-- TOP EXECUTIVE STRIP: GLOBALE vs DISPONIBILE vs P&L vs RENDITA -->
                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 20px; border-collapse: separate; border-spacing: 8px 8px;">
                    <tr>
                        <td width="25%" valign="top" style="background-color: #0f172a; border: 1px solid #0ea5e9; border-radius: 12px; padding: 14px;">
                            <div style="font-size: 10px; color: #38bdf8; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">🌐 Patrimonio Globale</div>
                            <div style="font-size: 18px; font-weight: 800; color: #ffffff; font-family: monospace;">${formatEuro(globalNetWorthWithPension)}</div>
                            <div style="font-size: 10px; color: #94a3b8; margin-top: 4px;">Incluso Fondo Pensione</div>
                        </td>
                        <td width="25%" valign="top" style="background-color: #0f172a; border: 1px solid #10b981; border-radius: 12px; padding: 14px;">
                            <div style="font-size: 10px; color: #10b981; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">💎 Patrimonio Disponibile</div>
                            <div style="font-size: 18px; font-weight: 800; color: #10b981; font-family: monospace;">${formatEuro(financialAvailableTotal)}</div>
                            <div style="font-size: 10px; color: #94a3b8; margin-top: 4px;">Cassa + ETF + BTP + Allianz</div>
                        </td>
                        <td width="25%" valign="top" style="background-color: #0f172a; border: 1px solid #334155; border-radius: 12px; padding: 14px;">
                            <div style="font-size: 10px; color: #a5b4fc; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">📈 P&amp;L Lordo Mercato</div>
                            <div style="font-size: 18px; font-weight: 800; color: ${totalMarketGrossPnL >= 0 ? '#10b981' : '#ef4444'}; font-family: monospace;">
                                ${totalMarketGrossPnL >= 0 ? '+' : ''}${formatEuro(totalMarketGrossPnL)}
                            </div>
                            <div style="font-size: 10px; color: #94a3b8; margin-top: 4px;">Rendimento: ${totalMarketGrossPct >= 0 ? '+' : ''}${totalMarketGrossPct.toFixed(2)}%</div>
                        </td>
                        <td width="25%" valign="top" style="background-color: #0f172a; border: 1px solid #f59e0b; border-radius: 12px; padding: 14px;">
                            <div style="font-size: 10px; color: #f59e0b; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">⚡ Rendita Passiva Netta</div>
                            <div style="font-size: 18px; font-weight: 800; color: #f59e0b; font-family: monospace;">+${formatEuro(totalPassiveAnnualNet)}</div>
                            <div style="font-size: 10px; color: #94a3b8; margin-top: 4px;">+${formatEuro(totalPassiveMonthlyNet)}/mese (BTP+Conti)</div>
                        </td>
                    </tr>
                </table>

                <!-- I 4 PILASTRI DEL PATRIMONIO + PREVIDENZA -->
                <div style="background-color: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 18px; margin-bottom: 20px;">
                    <h2 style="margin: 0 0 12px 0; font-size: 15px; font-weight: 700; color: #ffffff;">
                        🏛️ Ripartizione per Pilastri Patrimoniali
                    </h2>
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 12px; border-collapse: collapse;">
                        <thead>
                            <tr style="border-bottom: 2px solid #334155; color: #94a3b8; text-align: left;">
                                <th style="padding: 8px;">Pilastro</th>
                                <th style="padding: 8px; text-align: right;">Capitale / Costo</th>
                                <th style="padding: 8px; text-align: right;">Valore Attuale</th>
                                <th style="padding: 8px; text-align: right;">P&amp;L / Rendita</th>
                                <th style="padding: 8px; text-align: right;">Peso Disp.</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr style="border-bottom: 1px solid #1e293b;">
                                <td style="padding: 10px 8px; font-weight: 600; color: #38bdf8;">💧 1. Liquidità &amp; Conti Remunerati</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #94a3b8;">${formatEuro(availableLiquidity)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #ffffff;">${formatEuro(availableLiquidity)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #f59e0b;">+${formatEuro(accountsAnnualNetInterest)}/anno netti</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${((availableLiquidity / (financialAvailableTotal || 1)) * 100).toFixed(1)}%</td>
                            </tr>
                            <tr style="border-bottom: 1px solid #1e293b;">
                                <td style="padding: 10px 8px; font-weight: 600; color: #10b981;">🇮🇹 2. Titoli di Stato BTP Valore</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #94a3b8;">${formatEuro(btpNominalVal)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #ffffff;">${formatEuro(btpNominalVal)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #10b981;">+${formatEuro(btpAnnualNetTotal)}/anno netti</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${((btpNominalVal / (financialAvailableTotal || 1)) * 100).toFixed(1)}%</td>
                            </tr>
                            <tr style="border-bottom: 1px solid #1e293b;">
                                <td style="padding: 10px 8px; font-weight: 600; color: #818cf8;">📈 3. Portafoglio ETF (BPM + Trade Republic)</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #94a3b8;">${formatEuro(etfInitial)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #ffffff;">${formatEuro(etfCurrent)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 600; color: ${etfGrossPnL >= 0 ? '#10b981' : '#ef4444'};">${etfGrossPnL >= 0 ? '+' : ''}${formatEuro(etfGrossPnL)} (${etfGrossPct.toFixed(1)}%)</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${((etfCurrent / (financialAvailableTotal || 1)) * 100).toFixed(1)}%</td>
                            </tr>
                            <tr style="border-bottom: 1px solid #1e293b;">
                                <td style="padding: 10px 8px; font-weight: 600; color: #0ea5e9;">🛡️ 4. Allianz Wealth (Fidelity PIC + Challenge Pro)</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #94a3b8;">${formatEuro(allianzDossierInv)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #ffffff;">${formatEuro(allianzDossierVal)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 600; color: ${allianzDossierPnL >= 0 ? '#10b981' : '#ef4444'};">${allianzDossierPnL >= 0 ? '+' : ''}${formatEuro(allianzDossierPnL)} (+${allianzDossierPnLPct.toFixed(1)}%)</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${((allianzDossierVal / (financialAvailableTotal || 1)) * 100).toFixed(1)}%</td>
                            </tr>
                            <tr style="background-color: #172033;">
                                <td style="padding: 10px 8px; font-weight: 700; color: #f59e0b;">🏛️ Previdenza: Fondo Pensione Allianz Insieme</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #94a3b8;">${formatEuro(pensionInv)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #f59e0b;">${formatEuro(pensionVal)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 600; color: #10b981;">+${formatEuro(pensionGain)} (+${pensionGainPct.toFixed(1)}%)</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #f59e0b;">Vincolato</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- ASSET ALLOCATION LOOK-THROUGH CONSOLIDATA -->
                <div style="background-color: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 18px; margin-bottom: 20px;">
                    <h2 style="margin: 0 0 6px 0; font-size: 15px; font-weight: 700; color: #ffffff;">
                        🌐 Asset Allocation Look-Through Consolidata (Target 50 / 33 / 10 / 7)
                    </h2>
                    <p style="margin: 0 0 12px 0; font-size: 11px; color: #94a3b8;">
                        Calcolata sul totale investito in strumenti finanziari (${formatEuro(lookThroughTotal)} tra ETF, BTP Valore e comparti Allianz)
                    </p>
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 12px; border-collapse: collapse;">
                        <thead>
                            <tr style="border-bottom: 2px solid #334155; color: #94a3b8; text-align: left;">
                                <th style="padding: 8px;">Asset Class</th>
                                <th style="padding: 8px; text-align: right;">Valore</th>
                                <th style="padding: 8px; text-align: right;">Peso Attuale</th>
                                <th style="padding: 8px; text-align: right;">Target</th>
                                <th style="padding: 8px; text-align: right;">Gap vs Target</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${lookThroughRows}
                        </tbody>
                    </table>
                </div>

                <!-- PORTAFOGLIO BPM -->
                <div style="background-color: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 18px; margin-bottom: 20px;">
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 12px;">
                        <tr>
                            <td><h2 style="margin: 0; font-size: 15px; font-weight: 700; color: #ffffff;">🏛️ Portafoglio ETF BPM</h2></td>
                            <td align="right" style="font-family: monospace; font-size: 12px; color: #10b981; font-weight: 700;">
                                Valore: ${formatEuro(bpmTotal)} (${bpmPnL >= 0 ? '+' : ''}${formatEuro(bpmPnL)} / ${bpmPnLPct >= 0 ? '+' : ''}${bpmPnLPct.toFixed(1)}%)
                            </td>
                        </tr>
                    </table>
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 12px; border-collapse: collapse;">
                        <thead>
                            <tr style="border-bottom: 2px solid #334155; color: #94a3b8; text-align: left;">
                                <th style="padding: 8px;">Asset</th>
                                <th style="padding: 8px; text-align: right;">Quote</th>
                                <th style="padding: 8px; text-align: right;">PMC</th>
                                <th style="padding: 8px; text-align: right;">Prezzo</th>
                                <th style="padding: 8px; text-align: right;">Valore</th>
                                <th style="padding: 8px; text-align: right;">P&amp;L</th>
                                <th style="padding: 8px; text-align: right;">Peso</th>
                                <th style="padding: 8px; text-align: right;">Gap</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${bpmRowsHtml}
                        </tbody>
                    </table>
                </div>

                <!-- PORTAFOGLIO TRADE REPUBLIC -->
                <div style="background-color: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 18px; margin-bottom: 20px;">
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 12px;">
                        <tr>
                            <td><h2 style="margin: 0; font-size: 15px; font-weight: 700; color: #ffffff;">📈 Portafoglio ETF Trade Republic</h2></td>
                            <td align="right" style="font-family: monospace; font-size: 12px; color: #818cf8; font-weight: 700;">
                                Valore: ${formatEuro(trTotal)} (${trPnL >= 0 ? '+' : ''}${formatEuro(trPnL)})
                            </td>
                        </tr>
                    </table>
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 12px; border-collapse: collapse;">
                        <thead>
                            <tr style="border-bottom: 2px solid #334155; color: #94a3b8; text-align: left;">
                                <th style="padding: 8px;">Asset</th>
                                <th style="padding: 8px; text-align: right;">Quote</th>
                                <th style="padding: 8px; text-align: right;">PMC</th>
                                <th style="padding: 8px; text-align: right;">Prezzo</th>
                                <th style="padding: 8px; text-align: right;">Valore</th>
                                <th style="padding: 8px; text-align: right;">P&amp;L</th>
                                <th style="padding: 8px; text-align: right;">Peso</th>
                                <th style="padding: 8px; text-align: right;">Gap</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${trRowsHtml}
                        </tbody>
                    </table>
                    <div style="margin-top: 10px; font-size: 11px; color: #64748b; text-align: right;">
                        Commissioni totali cumulate ETF: <strong style="color: #cbd5e1;">${formatEuro(allCommissions)}</strong> &bull; P&amp;L Netto ETF (26% CG): <strong style="color: #10b981;">${etfNetPnL >= 0 ? '+' : ''}${formatEuro(etfNetPnL)}</strong>
                    </div>
                </div>

                <!-- TITOLI DI STATO BTP VALORE -->
                <div style="background-color: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 18px; margin-bottom: 20px;">
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 12px;">
                        <tr>
                            <td><h2 style="margin: 0; font-size: 15px; font-weight: 700; color: #ffffff;">🇮🇹 Portafoglio Titoli di Stato BTP Valore</h2></td>
                            <td align="right" style="font-family: monospace; font-size: 12px; color: #10b981; font-weight: 700;">
                                Nominale: ${formatEuro(btpNominalVal)} &bull; Cedole Nette: +${formatEuro(btpAnnualNetTotal)}/anno
                            </td>
                        </tr>
                    </table>
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 12px; border-collapse: collapse;">
                        <thead>
                            <tr style="border-bottom: 2px solid #334155; color: #94a3b8; text-align: left;">
                                <th style="padding: 8px;">Titolo BTP</th>
                                <th style="padding: 8px; text-align: right;">Nominale</th>
                                <th style="padding: 8px; text-align: right;">Tasso Lordo</th>
                                <th style="padding: 8px; text-align: right;">Cedola Trim. Netta</th>
                                <th style="padding: 8px; text-align: right;">Rendita Annua Netta (12.5%)</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${btpRowsHtml}
                        </tbody>
                    </table>
                </div>

                <!-- ALLIANZ WEALTH & PREVIDENZA -->
                <div style="background-color: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 18px; margin-bottom: 20px;">
                    <h2 style="margin: 0 0 12px 0; font-size: 15px; font-weight: 700; color: #ffffff;">
                        🛡️ Portafoglio Allianz Wealth &amp; Previdenza Complementare
                    </h2>
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 12px; border-collapse: collapse;">
                        <thead>
                            <tr style="border-bottom: 2px solid #334155; color: #94a3b8; text-align: left;">
                                <th style="padding: 8px;">Posizione / Dossier</th>
                                <th style="padding: 8px;">Comparto</th>
                                <th style="padding: 8px; text-align: right;">Versato / Costo</th>
                                <th style="padding: 8px; text-align: right;">Valore Attuale</th>
                                <th style="padding: 8px; text-align: right;">P&amp;L / Rendimento</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr style="border-bottom: 1px solid #1e293b;">
                                <td style="padding: 10px 8px; font-weight: 600; color: #f8fafc;">Dossier 561827 - Fidelity (PIC)</td>
                                <td style="padding: 10px 8px; color: #94a3b8;">100% Azionario Tematico (5 Fondi)</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatEuro(fidInv)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #ffffff;">${formatEuro(fidVal)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #10b981;">+${formatEuro(fidPnL)} (+${fidPnLPct.toFixed(1)}%)</td>
                            </tr>
                            <tr style="border-bottom: 1px solid #1e293b;">
                                <td style="padding: 10px 8px; font-weight: 600; color: #f8fafc;">Darta Challenge Pro (CHP)</td>
                                <td style="padding: 10px 8px; color: #94a3b8;">Multiramo (70.3% Az. / 29.7% Obbl.)</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatEuro(chpInv)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #ffffff;">${formatEuro(chpVal)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #10b981;">+${formatEuro(chpPnL)} (+${chpPnLPct.toFixed(1)}%)</td>
                            </tr>
                            <tr style="background-color: #172033;">
                                <td style="padding: 10px 8px; font-weight: 700; color: #f59e0b;">Fondo Pensione Allianz Insieme</td>
                                <td style="padding: 10px 8px; color: #cbd5e1;">Linea Azionaria (TFR ${formatEuro(pensionTfr)} + Vol. ${formatEuro(pensionPers)})</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; color: #cbd5e1;">${formatEuro(pensionInv)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #f59e0b;">${formatEuro(pensionVal)}</td>
                                <td style="padding: 10px 8px; font-family: monospace; text-align: right; font-weight: 700; color: #10b981;">+${formatEuro(pensionGain)} (+${pensionGainPct.toFixed(1)}%)</td>
                            </tr>
                        </tbody>
                    </table>
                </div>

                <!-- LIQUIDITÀ CONTI E WALLETS -->
                <div style="background-color: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 18px; margin-bottom: 20px;">
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 12px;">
                        <tr>
                            <td><h2 style="margin: 0; font-size: 15px; font-weight: 700; color: #ffffff;">🏦 Situazione Conti Bancari &amp; Liquidità</h2></td>
                            <td align="right" style="font-family: monospace; font-size: 12px; color: #10b981; font-weight: 700;">
                                Totale Liquido: ${formatEuro(availableLiquidity)} (Remunerato: ${formatEuro(remuneratedLiquidity)})
                            </td>
                        </tr>
                    </table>
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 12px; border-collapse: collapse;">
                        <thead>
                            <tr style="border-bottom: 2px solid #334155; color: #94a3b8; text-align: left;">
                                <th style="padding: 8px;">Conto / Wallet</th>
                                <th style="padding: 8px;">Tipologia &amp; Tasso</th>
                                <th style="padding: 8px; text-align: right;">Rendita Netta (26%)</th>
                                <th style="padding: 8px; text-align: right;">Saldo Disponibile</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${walletRowsHtml}
                        </tbody>
                    </table>
                </div>

                <!-- STORICO RECENTE PAC -->
                <div style="background-color: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 18px; margin-bottom: 20px;">
                    <h2 style="margin: 0 0 12px 0; font-size: 15px; font-weight: 700; color: #ffffff;">
                        📜 Ultimi Ordini PAC Eseguiti
                    </h2>
                    <table width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size: 12px; border-collapse: collapse;">
                        <thead>
                            <tr style="border-bottom: 2px solid #334155; color: #94a3b8; text-align: left;">
                                <th style="padding: 8px;">Data</th>
                                <th style="padding: 8px;">Mese Rif.</th>
                                <th style="padding: 8px;">Broker</th>
                                <th style="padding: 8px; text-align: right;">Importo Totale</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${historyRowsHtml}
                        </tbody>
                    </table>
                </div>

                <!-- FOOTER -->
                <div style="border-top: 1px solid #1e293b; padding-top: 14px; text-align: center;">
                    <p style="color: #64748b; font-size: 11px; margin: 0;">
                        Generato automaticamente da <strong>OdusIA Investment Agent</strong> &bull; Executive Wealth &amp; Portfolio Management
                    </p>
                </div>
            </div>
        </body>
        </html>
        `;

        const mailResult = await sendSummaryEmail({
            subject: `📊 Panoramica Investimenti & Patrimonio OdusIA — Globale ${formatEuro(globalNetWorthWithPension)} (Disp. ${formatEuro(financialAvailableTotal)})`,
            htmlContent
        });

        res.json(mailResult);

    } catch (error) {
        console.error("Errore invio riepilogo email:", error);
        res.status(500).json({ error: error.message });
    }
});

// ── Conti, Liquidità, Rendita Passiva & Interessi Email ──────────────────────
app.post('/api/v2/send-analytics-email', async (req, res) => {
    try {
        const body = req.body || {};
        const diskBank = safeReadJson(BANK_DATA_FILE, BANK_DATA_BACKUP) || {};
        const diskAccounts = Array.isArray(diskBank.accounts) ? diskBank.accounts : [];
        const diskTransactions = Array.isArray(diskBank.transactions) ? diskBank.transactions : [];

        // Build full wallet list from disk + any overrides passed from client
        const allWallets = [];
        const walletMap = { ...(body.walletMap || {}) };
        diskAccounts.forEach(acc => {
            if (acc.id === 'acc_pac') return;
            (acc.wallets || []).forEach(w => {
                const enriched = {
                    ...w,
                    accountName: acc.name,
                    accountIcon: acc.icon || '🏦',
                    accountColor: acc.color || '#3b82f6'
                };
                allWallets.push(enriched);
                if (!walletMap[w.id]) {
                    walletMap[w.id] = {
                        accountName: acc.name,
                        name: w.name,
                        interestRate: w.interestRate,
                        promoMonths: w.promoMonths,
                        balance: w.balance,
                        type: w.type,
                        icon: acc.icon || '🏦'
                    };
                } else {
                    walletMap[w.id].balance = walletMap[w.id].balance ?? w.balance;
                    walletMap[w.id].type = walletMap[w.id].type ?? w.type;
                    walletMap[w.id].promoMonths = walletMap[w.id].promoMonths ?? w.promoMonths;
                    walletMap[w.id].icon = walletMap[w.id].icon ?? (acc.icon || '🏦');
                }
            });
        });

        const fmt = (val) => new Intl.NumberFormat('it-IT', {
            style: 'currency', currency: 'EUR',
            minimumFractionDigits: 2, maximumFractionDigits: 2
        }).format(Number(val) || 0);

        const monthNames = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
        const shortLabel = (ym) => {
            const [y, m] = String(ym).split('-');
            return `${monthNames[(parseInt(m, 10) || 1) - 1]} ${String(y).slice(2)}`;
        };

        const now = new Date();
        const currentYear = now.getFullYear();
        const reportDate = now.toLocaleDateString('it-IT', { day: '2-digit', month: 'long', year: 'numeric' });

        // Compute monthly cashflow & interest/fee aggregates from diskTransactions if not passed
        const monthlyStats = {};
        const computedWalletInterestTotals = {};
        const computedWalletFeeTotals = {};
        let currentYearPensionContributed = 0;

        diskTransactions.forEach(tx => {
            const d = new Date(tx.date);
            if (isNaN(d.getTime())) return;
            const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            if (!monthlyStats[ym]) {
                monthlyStats[ym] = { income: 0, expense: 0, interest: 0, fees: 0, pac: 0 };
            }
            const amt = Number(tx.amount) || 0;
            const isPension = tx.walletId === 'w_pension_main' || tx.destinationWalletId === 'w_pension_main' || (tx.note && tx.note.toLowerCase().includes('fondo pensione'));
            if (isPension) {
                if (d.getFullYear() === currentYear && amt > 0) {
                    currentYearPensionContributed += amt;
                }
                return;
            }
            if (tx.type === 'INCOME' && amt > 0) {
                monthlyStats[ym].income += amt;
            } else if (tx.type === 'INTEREST' && amt > 0) {
                monthlyStats[ym].interest += amt;
                computedWalletInterestTotals[tx.walletId] = (computedWalletInterestTotals[tx.walletId] || 0) + amt;
            } else if ((tx.type === 'ACCOUNT_FEE' || (tx.type === 'EXPENSE' && tx.note && tx.note.toLowerCase().includes('canone'))) && amt < 0) {
                monthlyStats[ym].fees += Math.abs(amt);
                monthlyStats[ym].expense += Math.abs(amt);
                computedWalletFeeTotals[tx.walletId] = (computedWalletFeeTotals[tx.walletId] || 0) + Math.abs(amt);
            } else if (tx.type === 'EXPENSE' && amt < 0) {
                monthlyStats[ym].expense += Math.abs(amt);
            } else if (tx.type === 'TRANSFER' && amt < 0 && (tx.destinationWalletId === 'w_pac_main' || (tx.note && tx.note.includes('Ordine PAC')))) {
                monthlyStats[ym].pac += Math.abs(amt);
            }
        });

        const sortedMonths = (Array.isArray(body.allMonths) && body.allMonths.length > 0)
            ? body.allMonths
            : Object.keys(monthlyStats).sort();

        const walletInterestTotals = (body.walletInterestTotals && Object.keys(body.walletInterestTotals).length > 0)
            ? body.walletInterestTotals
            : computedWalletInterestTotals;
        const walletFeeTotals = (body.walletFeeTotals && Object.keys(body.walletFeeTotals).length > 0)
            ? body.walletFeeTotals
            : computedWalletFeeTotals;

        const totalInterestAll = body.totalInterestAll !== undefined
            ? Number(body.totalInterestAll)
            : Object.values(walletInterestTotals).reduce((s, v) => s + Number(v || 0), 0);
        const totalFeesAll = body.totalFeesAll !== undefined
            ? Number(body.totalFeesAll)
            : Object.values(walletFeeTotals).reduce((s, v) => s + Number(v || 0), 0);
        const netBenefit = body.netBenefit !== undefined ? Number(body.netBenefit) : (totalInterestAll - totalFeesAll);
        const nMonths = body.nMonths || sortedMonths.length || 1;
        const avgInterest = body.avgInterest !== undefined ? Number(body.avgInterest) : (totalInterestAll / nMonths);
        const avgFees = body.avgFees !== undefined ? Number(body.avgFees) : (totalFeesAll / nMonths);

        // Liquidità Conti & Rendita Passiva a Regime (BBVA 4%, TR 2.5%, Revolut 2.5% + BTP)
        const liquidWallets = allWallets.filter(w => w.type !== 'PENSION_FUND' && w.id !== 'w_pension_main' && w.type !== 'INVESTMENT_PAC');
        const totalAvailableLiquidity = liquidWallets.reduce((s, w) => s + (Number(w.balance) || 0), 0);
        const remuneratedWallets = liquidWallets.filter(w => (Number(w.interestRate) || 0) > 0);
        const totalRemuneratedCash = remuneratedWallets.reduce((s, w) => s + Math.max(0, Number(w.balance) || 0), 0);
        const annualAccountsGross = remuneratedWallets.reduce((s, w) => s + (Math.max(0, Number(w.balance) || 0) * ((Number(w.interestRate) || 0) / 100)), 0);
        const annualAccountsNet = annualAccountsGross * 0.74;
        const monthlyAccountsNet = annualAccountsNet / 12;

        // BTP Annual Net (717.50 + 1137.50 + 984.36 = 2839.36)
        const annualBtpNet = 2839.36;
        const totalAnnualPassiveNet = annualAccountsNet + annualBtpNet;
        const totalMonthlyPassiveNet = totalAnnualPassiveNet / 12;

        const dayOfYearAna = body.dayOfYearAna || Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(now.getFullYear(), 0, 0)) / 86400000);
        const theoreticalAnnualAna = body.theoreticalAnnualAna || totalAnnualPassiveNet;
        const theoreticalToDateAna = body.theoreticalToDateAna || (annualAccountsNet * (dayOfYearAna / 365));
        const interestDeltavsTheory = body.interestDeltavsTheory !== undefined ? Number(body.interestDeltavsTheory) : (totalInterestAll - theoreticalToDateAna);

        // Pension tax shield
        const pensionLimit = 5300.00;
        const pensionRemaining = Math.max(0, pensionLimit - currentYearPensionContributed);
        const pensionRefund = currentYearPensionContributed * 0.43;

        // 1. Tabella Saldi Conti & Rendimenti Attesi
        const accountsBalancesRowsHtml = liquidWallets.map(w => {
            const bal = Number(w.balance) || 0;
            const rate = Number(w.interestRate) || 0;
            const grossAnn = bal > 0 && rate > 0 ? bal * (rate / 100) : 0;
            const netAnn = grossAnn * 0.74;
            const netMon = netAnn / 12;
            const promoTag = w.promoMonths ? ` <span style="background:#0284c7; color:#fff; padding:1px 5px; border-radius:4px; font-size:10px; font-weight:700;">Promo ${w.promoMonths}M</span>` : '';
            const rateStr = rate > 0 ? `<strong style="color:#f59e0b;">${rate.toFixed(2)}%</strong> <span style="color:#64748b; font-size:10px;">(${(rate * 0.74).toFixed(2)}% netto)</span>${promoTag}` : '<span style="color:#64748b;">0,00%</span>';
            const balColor = bal < 0 ? '#ef4444' : '#ffffff';

            return `
                <tr style="border-bottom: 1px solid #1e293b;">
                    <td style="padding: 9px 10px; font-weight: 700; color: #f8fafc;">${w.accountIcon} ${w.accountName}</td>
                    <td style="padding: 9px 10px; color: #cbd5e1;">${w.name}</td>
                    <td style="padding: 9px 10px; text-align: right; font-family: monospace;">${rateStr}</td>
                    <td style="padding: 9px 10px; text-align: right; font-family: monospace; font-weight: 700; color: ${balColor};">${fmt(bal)}</td>
                    <td style="padding: 9px 10px; text-align: right; font-family: monospace; color: #10b981;">${netMon > 0 ? `+${fmt(netMon)}/m` : '—'}</td>
                    <td style="padding: 9px 10px; text-align: right; font-family: monospace; font-weight: 700; color: #10b981;">${netAnn > 0 ? `+${fmt(netAnn)}/a` : '—'}</td>
                </tr>
            `;
        }).join('');

        // 2. Per-wallet interest & fee breakdown rows
        const intBreakdown = Object.entries(walletInterestTotals)
            .sort((a, b) => b[1] - a[1])
            .map(([wid, tot]) => {
                const w = walletMap[wid] || {};
                const rate = w.interestRate ? ` (${w.interestRate}%)` : '';
                return `<tr style="border-bottom: 1px solid #1e293b;">
                    <td style="padding: 7px 10px; color: #e2e8f0; font-weight: 600;">${w.accountName || wid}</td>
                    <td style="padding: 7px 10px; color: #94a3b8;">${w.name || ''}${rate}</td>
                    <td style="padding: 7px 10px; text-align: right; font-family: monospace; color: #10b981; font-weight: 700;">+${fmt(tot)}</td>
                </tr>`;
            }).join('') || '<tr><td colspan="3" style="padding:10px; color:#64748b; text-align:center;">Nessun accredito registrato</td></tr>';

        const feeBreakdown = Object.entries(walletFeeTotals)
            .sort((a, b) => b[1] - a[1])
            .map(([wid, tot]) => {
                const w = walletMap[wid] || {};
                return `<tr style="border-bottom: 1px solid #1e293b;">
                    <td style="padding: 7px 10px; color: #e2e8f0; font-weight: 600;">${w.accountName || wid}</td>
                    <td style="padding: 7px 10px; color: #94a3b8;">${w.name || ''}</td>
                    <td style="padding: 7px 10px; text-align: right; font-family: monospace; color: #ef4444; font-weight: 700;">-${fmt(tot)}</td>
                </tr>`;
            }).join('') || '<tr><td colspan="3" style="padding:10px; color:#64748b; text-align:center;">Nessun costo registrato</td></tr>';

        // 3. Monthly History (Cash Flow + Interessi & Costi, last 12 months)
        const allChronoMonths = Array.from(new Set([...Object.keys(monthlyStats), ...sortedMonths])).sort().slice(-12);
        const monthRows = allChronoMonths.map((m, idx) => {
            const ms = monthlyStats[m] || { income: 0, expense: 0, interest: 0, fees: 0, pac: 0 };
            const passedIdx = Array.isArray(body.allMonths) ? body.allMonths.indexOf(m) : -1;
            const intVal = passedIdx >= 0 && Array.isArray(body.interestValues) ? (body.interestValues[passedIdx] || 0) : ms.interest;
            const feeVal = passedIdx >= 0 && Array.isArray(body.feeValues) ? (body.feeValues[passedIdx] || 0) : ms.fees;
            const netIntFee = intVal - feeVal;
            const netSavings = ms.income - ms.expense + intVal;
            const netColor = netIntFee >= 0 ? '#10b981' : '#ef4444';
            const savColor = netSavings >= 0 ? '#38bdf8' : '#ef4444';

            return `<tr style="border-bottom: 1px solid #1e293b;">
                <td style="padding: 8px 10px; color: #f8fafc; font-weight: 700;">${shortLabel(m)}</td>
                <td style="padding: 8px 10px; text-align: right; font-family: monospace; color: #10b981;">+${fmt(ms.income)}</td>
                <td style="padding: 8px 10px; text-align: right; font-family: monospace; color: #ef4444;">-${fmt(ms.expense)}</td>
                <td style="padding: 8px 10px; text-align: right; font-family: monospace; color: #f59e0b; font-weight: 600;">+${fmt(intVal)}</td>
                <td style="padding: 8px 10px; text-align: right; font-family: monospace; color: #f87171;">-${fmt(feeVal)}</td>
                <td style="padding: 8px 10px; text-align: right; font-family: monospace; color: ${netColor}; font-weight: 700;">${netIntFee >= 0 ? '+' : ''}${fmt(netIntFee)}</td>
                <td style="padding: 8px 10px; text-align: right; font-family: monospace; color: ${savColor}; font-weight: 700;">${netSavings >= 0 ? '+' : ''}${fmt(netSavings)}</td>
            </tr>`;
        }).join('') || '<tr><td colspan="7" style="padding:10px; color:#64748b; text-align:center;">Nessun dato mensile disponibile</td></tr>';

        const htmlContent = `<!DOCTYPE html>
        <html lang="it">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Report Conti, Liquidità &amp; Interessi OdusIA</title>
        </head>
        <body style="margin: 0; padding: 0; background-color: #07090e; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; color: #f1f5f9;">
        <div style="max-width: 780px; margin: 24px auto; padding: 0 12px;">

            <!-- Header -->
            <div style="background-color: #0f172a; border: 1px solid #1e293b; border-top: 4px solid #10b981; border-radius: 16px; padding: 26px 28px; margin-bottom: 18px; text-align: center;">
                <div style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #10b981; margin-bottom: 6px; font-weight: 700;">
                    ODUSIA &bull; TREASURY &amp; BANKING REPORT
                </div>
                <h1 style="margin: 0; font-size: 22px; color: #ffffff; font-weight: 800;">
                    🏦 Situazione Conti, Rendita Passiva &amp; Analisi Interessi
                </h1>
                <p style="margin: 6px 0 0; font-size: 12px; color: #94a3b8; font-family: monospace;">
                    Generato il ${reportDate} &bull; ${nMonths} mesi tracciati
                </p>
            </div>

            <!-- KPI Strip: Email-safe 2x3 Table -->
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 18px; border-collapse: separate; border-spacing: 8px 8px;">
                <tr>
                    <td width="33.3%" valign="top" style="background-color: #0f172a; border: 1px solid #10b981; border-radius: 12px; padding: 14px; text-align: center;">
                        <div style="font-size: 10px; color: #10b981; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">💧 Liquidità Disponibile</div>
                        <div style="font-size: 18px; font-weight: 800; color: #ffffff; font-family: monospace;">${fmt(totalAvailableLiquidity)}</div>
                        <div style="font-size: 10px; color: #94a3b8; margin-top: 3px;">Remunerata: ${fmt(totalRemuneratedCash)}</div>
                    </td>
                    <td width="33.3%" valign="top" style="background-color: #0f172a; border: 1px solid #f59e0b; border-radius: 12px; padding: 14px; text-align: center;">
                        <div style="font-size: 10px; color: #f59e0b; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">⚡ Rendita Conti a Regime</div>
                        <div style="font-size: 18px; font-weight: 800; color: #f59e0b; font-family: monospace;">+${fmt(annualAccountsNet)}/a</div>
                        <div style="font-size: 10px; color: #94a3b8; margin-top: 3px;">Netto 26%: +${fmt(monthlyAccountsNet)}/mese</div>
                    </td>
                    <td width="33.3%" valign="top" style="background-color: #0f172a; border: 1px solid #3b82f6; border-radius: 12px; padding: 14px; text-align: center;">
                        <div style="font-size: 10px; color: #60a5fa; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">💎 Rendita Totale (Conti+BTP)</div>
                        <div style="font-size: 18px; font-weight: 800; color: #60a5fa; font-family: monospace;">+${fmt(totalAnnualPassiveNet)}/a</div>
                        <div style="font-size: 10px; color: #94a3b8; margin-top: 3px;">Flusso netto: +${fmt(totalMonthlyPassiveNet)}/mese</div>
                    </td>
                </tr>
                <tr>
                    <td width="33.3%" valign="top" style="background-color: #0f172a; border: 1px solid #334155; border-radius: 12px; padding: 14px; text-align: center;">
                        <div style="font-size: 10px; color: #10b981; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">📈 Interessi Reali Incassati</div>
                        <div style="font-size: 17px; font-weight: 800; color: #10b981; font-family: monospace;">+${fmt(totalInterestAll)}</div>
                        <div style="font-size: 10px; color: #94a3b8; margin-top: 3px;">Media ${fmt(avgInterest)}/mese</div>
                    </td>
                    <td width="33.3%" valign="top" style="background-color: #0f172a; border: 1px solid #334155; border-radius: 12px; padding: 14px; text-align: center;">
                        <div style="font-size: 10px; color: #ef4444; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">💸 Costi &amp; Canoni Conti</div>
                        <div style="font-size: 17px; font-weight: 800; color: #ef4444; font-family: monospace;">-${fmt(totalFeesAll)}</div>
                        <div style="font-size: 10px; color: #94a3b8; margin-top: 3px;">Media ${fmt(avgFees)}/mese</div>
                    </td>
                    <td width="33.3%" valign="top" style="background-color: #0f172a; border: 1px solid #6366f1; border-radius: 12px; padding: 14px; text-align: center;">
                        <div style="font-size: 10px; color: #818cf8; text-transform: uppercase; font-weight: 700; margin-bottom: 4px;">⚖️ Netto (Interessi − Costi)</div>
                        <div style="font-size: 17px; font-weight: 800; color: ${netBenefit >= 0 ? '#10b981' : '#ef4444'}; font-family: monospace;">${netBenefit >= 0 ? '+' : ''}${fmt(netBenefit)}</div>
                        <div style="font-size: 10px; color: #94a3b8; margin-top: 3px;">Δ vs Pro-Rata: ${interestDeltavsTheory >= 0 ? '+' : ''}${fmt(interestDeltavsTheory)}</div>
                    </td>
                </tr>
            </table>

            <!-- Saldi Conti Bancari & Rendita Attesa -->
            <div style="background-color: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 18px; margin-bottom: 18px;">
                <h2 style="font-size: 15px; color: #ffffff; font-weight: 700; margin: 0 0 12px 0;">
                    🏦 Dettaglio Saldi Conti Bancari &amp; Remunerazione Attiva
                </h2>
                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse; font-size: 12px;">
                    <thead>
                        <tr style="border-bottom: 2px solid #334155; color: #94a3b8; text-align: left;">
                            <th style="padding: 8px 10px;">Istituto</th>
                            <th style="padding: 8px 10px;">Wallet / Conto</th>
                            <th style="padding: 8px 10px; text-align: right;">Tasso Annuo</th>
                            <th style="padding: 8px 10px; text-align: right;">Saldo Attuale</th>
                            <th style="padding: 8px 10px; text-align: right;">Stima Netta/Mese</th>
                            <th style="padding: 8px 10px; text-align: right;">Stima Netta/Anno</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${accountsBalancesRowsHtml}
                    </tbody>
                    <tfoot>
                        <tr style="border-top: 2px solid #334155; background-color: #172033; font-weight: 700;">
                            <td colspan="3" style="padding: 10px; color: #ffffff;">TOTALE LIQUIDITÀ DISPONIBILE &amp; RENDITA CONTI</td>
                            <td style="padding: 10px; text-align: right; font-family: monospace; color: #10b981; font-size: 13px;">${fmt(totalAvailableLiquidity)}</td>
                            <td style="padding: 10px; text-align: right; font-family: monospace; color: #f59e0b;">+${fmt(monthlyAccountsNet)}/m</td>
                            <td style="padding: 10px; text-align: right; font-family: monospace; color: #f59e0b; font-size: 13px;">+${fmt(annualAccountsNet)}/a</td>
                        </tr>
                    </tfoot>
                </table>
            </div>

            <!-- Storico Mensile Cash Flow, Interessi & Costi -->
            <div style="background-color: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 18px; margin-bottom: 18px;">
                <h2 style="font-size: 15px; color: #ffffff; font-weight: 700; margin: 0 0 12px 0;">
                    📅 Riepilogo Mensile Flussi di Cassa, Interessi &amp; Costi (ultimi 12 mesi)
                </h2>
                <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse; font-size: 12px;">
                    <thead>
                        <tr style="border-bottom: 2px solid #334155; color: #94a3b8;">
                            <th style="padding: 8px 10px; text-align: left;">Mese</th>
                            <th style="padding: 8px 10px; text-align: right;">Entrate</th>
                            <th style="padding: 8px 10px; text-align: right;">Uscite</th>
                            <th style="padding: 8px 10px; text-align: right; color: #f59e0b;">Interessi/Cedole</th>
                            <th style="padding: 8px 10px; text-align: right; color: #f87171;">Costi Conto</th>
                            <th style="padding: 8px 10px; text-align: right; color: #818cf8;">Netto Int−Costi</th>
                            <th style="padding: 8px 10px; text-align: right; color: #38bdf8;">Risparmio Netto</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${monthRows}
                    </tbody>
                </table>
            </div>

            <!-- Breakdown per Conto (Table 2 Colonne compatibile Email) -->
            <table width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-bottom: 18px; border-collapse: separate; border-spacing: 10px 0;">
                <tr>
                    <td width="50%" valign="top" style="background-color: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 16px;">
                        <h2 style="font-size: 14px; color: #10b981; font-weight: 700; margin: 0 0 10px 0;">🏦 Interessi &amp; Cedole Incassati per Conto</h2>
                        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse; font-size: 11px;">
                            <thead>
                                <tr style="border-bottom: 1px solid #334155; color: #94a3b8;">
                                    <th style="padding: 6px 10px; text-align: left;">Banca</th>
                                    <th style="padding: 6px 10px; text-align: left;">Conto</th>
                                    <th style="padding: 6px 10px; text-align: right;">Totale</th>
                                </tr>
                            </thead>
                            <tbody>${intBreakdown}</tbody>
                        </table>
                    </td>
                    <td width="50%" valign="top" style="background-color: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 16px;">
                        <h2 style="font-size: 14px; color: #ef4444; font-weight: 700; margin: 0 0 10px 0;">💸 Costi &amp; Canoni per Conto</h2>
                        <table width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse: collapse; font-size: 11px;">
                            <thead>
                                <tr style="border-bottom: 1px solid #334155; color: #94a3b8;">
                                    <th style="padding: 6px 10px; text-align: left;">Banca</th>
                                    <th style="padding: 6px 10px; text-align: left;">Conto</th>
                                    <th style="padding: 6px 10px; text-align: right;">Totale</th>
                                </tr>
                            </thead>
                            <tbody>${feeBreakdown}</tbody>
                        </table>
                    </td>
                </tr>
            </table>

            <!-- Box Deduzione Fiscale Fondo Pensione -->
            <div style="background-color: #0f172a; border: 1px solid #f59e0b; border-radius: 14px; padding: 16px 18px; margin-bottom: 18px;">
                <table width="100%" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                        <td>
                            <div style="font-size: 12px; font-weight: 700; color: #f59e0b;">🛡️ Deduzione Fiscale Fondo Pensione ${currentYear} (Plafond 5.300,00 €)</div>
                            <div style="font-size: 11px; color: #94a3b8; margin-top: 4px;">
                                Versato nel ${currentYear}: <strong style="color:#fff;">${fmt(currentYearPensionContributed)}</strong> &bull;
                                Residuo deducibile: <strong style="color:#10b981;">${fmt(pensionRemaining)}</strong> &bull;
                                Rimborso IRPEF 43% maturato: <strong style="color:#f59e0b;">+${fmt(pensionRefund)}</strong>
                            </div>
                        </td>
                    </tr>
                </table>
            </div>

            <!-- Footer -->
            <div style="padding: 14px; border-top: 1px solid #1e293b; text-align: center;">
                <p style="color: #64748b; font-size: 11px; margin: 0;">Generato automaticamente da <strong>OdusIA Investment Agent</strong> &bull; Gestione Conti &amp; Tesoreria</p>
            </div>
        </div>
        </body>
        </html>`;

        const mailResult = await sendSummaryEmail({
            subject: `🏦 Report Conti, Liquidità & Interessi OdusIA — Liquido ${fmt(totalAvailableLiquidity)} (${reportDate})`,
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
