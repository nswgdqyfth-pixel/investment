import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

vi.mock('fs', () => ({
    default: {
        writeFileSync: vi.fn(),
        readFileSync: vi.fn(() => JSON.stringify({
            portfolio: {
                equity: { lots: 10, isin: 'ABC', pmc: 100, commission: 0 },
                bond: { lots: 10, isin: 'DEF', pmc: 50, commission: 0 },
                gold: { lots: 10, isin: 'GHI', pmc: 30, commission: 0 },
                cash: 0,
                history: [{ id: '123', split: { equity: { lots: 1 }, bond: { lots: 1 }, gold: { lots: 1 }, cashBuffer: 0 } }]
            },
            market: {
                prices: { equity: 110, bond: 55, gold: 35 },
                signals: {
                    equity: { trend: 1, vol: 'low', dd: 'shallow' },
                    bond: { trend: -1, vol: 'high', dd: 'deep' },
                    gold: { trend: 1, vol: 'low', dd: 'shallow' }
                }
            }
        })),
        existsSync: vi.fn(() => true)
    },
    writeFileSync: vi.fn(),
    readFileSync: vi.fn(() => JSON.stringify({
        portfolio: {
            equity: { lots: 10, isin: 'ABC', pmc: 100, commission: 0 },
            bond: { lots: 10, isin: 'DEF', pmc: 50, commission: 0 },
            gold: { lots: 10, isin: 'GHI', pmc: 30, commission: 0 },
            cash: 0,
            history: [{ id: '123', split: { equity: { lots: 1 }, bond: { lots: 1 }, gold: { lots: 1 }, cashBuffer: 0 } }]
        },
        market: {
            prices: { equity: 110, bond: 55, gold: 35 },
            signals: {
                equity: { trend: 1, vol: 'low', dd: 'shallow' },
                bond: { trend: -1, vol: 'high', dd: 'deep' },
                gold: { trend: 1, vol: 'low', dd: 'shallow' }
            }
        }
    })),
    existsSync: vi.fn(() => true)
}));

const { app, setGoogleGenerativeAI, setYahooFinance } = require('../server');

// Inject Yahoo Finance Mock
setYahooFinance({
    quote: vi.fn().mockImplementation(async (ticker) => {
        if (ticker === 'VWCE.MI') return { regularMarketPrice: 155 };
        if (ticker === 'AGGH.MI') return { regularMarketPrice: 5 };
        if (ticker === 'SGLN.MI') return { regularMarketPrice: 77 };
        if (ticker === '0P0000XA12.F') return { regularMarketPrice: 28.28 };
        if (ticker === '0P00018088.F') return { regularMarketPrice: 22.11 };
        if (ticker === 'FPIF.F') return { regularMarketPrice: 86.69 };
        if (ticker === 'XC4M.F') return { regularMarketPrice: 34.70 };
        if (ticker === '0P00012BR9.F') return { regularMarketPrice: 31.43 };
        return { regularMarketPrice: 100 };
    }),
    search: vi.fn().mockImplementation(async (isin) => {
        if (isin === 'ABC') return { quotes: [{ symbol: 'VWCE.MI', exchange: 'MIL' }] };
        if (isin === 'DEF') return { quotes: [{ symbol: 'AGGH.MI', exchange: 'MIL' }] };
        if (isin === 'GHI') return { quotes: [{ symbol: 'SGLN.MI', exchange: 'MIL' }] };
        return { quotes: [] };
    }),
    chart: vi.fn().mockImplementation(async (ticker) => {
        return {
            quotes: [
                { date: new Date('2026-06-01T00:00:00.000Z'), close: 100, volume: 1000 },
                { date: new Date('2026-07-01T00:00:00.000Z'), close: 105, volume: 1100 },
                { date: new Date('2026-08-01T00:00:00.000Z'), close: 110, volume: 1200 }
            ]
        };
    })
});

// Inject the mock AI
setGoogleGenerativeAI(class {
    constructor() {
        this.getGenerativeModel = vi.fn().mockReturnValue({
            generateContent: vi.fn().mockImplementation(async (prompt) => {
                const promptText = typeof prompt === 'string' ? prompt : JSON.stringify(prompt);
                if (promptText.includes("Analizza il mercato")) {
                    return {
                        response: {
                            text: () => JSON.stringify({
                                prices: { equity: 155, bond: 5, gold: 77 },
                                signals: {
                                    equity: { trend: 1, vol: 'low', dd: 'shallow' },
                                    bond: { trend: 1, vol: 'low', dd: 'shallow' },
                                    gold: { trend: -1, vol: 'med', dd: 'shallow' }
                                }
                            })
                        }
                    };
                }
                return { response: { text: () => "Spiegazione AI." } };
            })
        });
    }
});

describe('Investment Agent API', () => {

    it('GET /api/v2/portfolio should return portfolio data with VALL, VHYA, ZPRV, ZPRX and without japan/managedfutures', async () => {
        const res = await request(app).get('/api/v2/portfolio');
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('equity');
        expect(res.body.traderepublic.smallcap.isin).toBe('IE000VAHT5T0');
        expect(res.body.traderepublic.dividend.isin).toBe('IE00BK5BR626');
        expect(res.body.traderepublic.scv_us.isin).toBe('IE00BSPLC413');
        expect(res.body.traderepublic.scv_eu.isin).toBe('IE00BSPLC298');
        expect(res.body.traderepublic.japan).toBeUndefined();
        expect(res.body.traderepublic.managedfutures).toBeUndefined();
    });

    it('POST /api/v2/portfolio should update portfolio settings', async () => {
        const res = await request(app)
            .post('/api/v2/portfolio')
            .send({ equityLots: 50 });
        expect(res.status).toBe(200);
        expect(res.body.portfolio.bpm.equity.lots).toBe(50);
    });

    it('POST /api/v2/refresh-market should update market data (Mocked)', async () => {
        process.env.GEMINI_API_KEY = 'test-key';
        const res = await request(app).post('/api/v2/refresh-market');
        expect(res.status).toBe(200);
        expect(res.body.prices).toHaveProperty('equity');
    });

    it('POST /api/v2/refresh-market should still refresh prices when AI is unavailable', async () => {
        const previousKey = process.env.GEMINI_API_KEY;
        delete process.env.GEMINI_API_KEY;
        const res = await request(app).post('/api/v2/refresh-market');
        process.env.GEMINI_API_KEY = previousKey;

        expect(res.status).toBe(200);
        expect(res.body.ai_status).toBe('offline');
        expect(res.body.isinPrices).toHaveProperty('IE000VAHT5T0');
    });

    it('POST /api/v2/allocate should return allocation split', async () => {
        const res = await request(app)
            .post('/api/v2/allocate')
            .send({ amount: 1000 });
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('split');
    });

    it('POST /api/v2/allocate for Trade Republic should distribute 100% across VALL, VHYA, ZPRV and ZPRX', async () => {
        const res = await request(app)
            .post('/api/v2/allocate')
            .send({ broker: 'traderepublic', amount: 1500 });
        expect(res.status).toBe(200);
        expect(res.body.split).toHaveProperty('equity');
        expect(res.body.split).toHaveProperty('dividend');
        expect(res.body.split).toHaveProperty('scv_us');
        expect(res.body.split).toHaveProperty('scv_eu');
        expect(res.body.split.japan).toBeUndefined();
        expect(res.body.split.managedfutures).toBeUndefined();
        expect(res.body.split.bond.amount).toBe(0);
        expect(res.body.split.gold.amount).toBe(0);
        expect(res.body.split.equity.amount + res.body.split.dividend.amount + res.body.split.scv_us.amount + res.body.split.scv_eu.amount).toBeCloseTo(1500, 1);
    });

    it('POST /api/v2/execute should update history', async () => {
        const res = await request(app)
            .post('/api/v2/execute')
            .send({
                split: {
                    equity: { lots: 1, price: 100, commission: 0 },
                    bond: { lots: 1, price: 50, commission: 0 },
                    gold: { lots: 1, price: 30, commission: 0 },
                    cashBuffer: 10
                },
                totalAmount: 190
            });
        expect(res.status).toBe(200);
        expect(res.body.portfolio.history.length).toBeGreaterThan(0);
    });

    it('POST /api/v2/execute should save isCashback flag when true', async () => {
        const res = await request(app)
            .post('/api/v2/execute')
            .send({
                broker: 'traderepublic',
                split: {
                    equity: { lots: 0.1, price: 150, amount: 15, commission: 0 }
                },
                totalAmount: 15,
                isCashback: true
            });
        expect(res.status).toBe(200);
        const lastOp = res.body.portfolio.history[res.body.portfolio.history.length - 1];
        expect(lastOp.isCashback).toBe(true);
        expect(lastOp.broker).toBe('traderepublic');
    });

    it('POST /api/v2/sell should process ETF sale and credit net cash proceeds', async () => {
        const res = await request(app)
            .post('/api/v2/sell')
            .send({
                broker: 'bpm',
                asset: 'equity',
                lots: 2,
                netAmount: 330.50,
                month: 'Settembre 2026',
                note: 'Test sale'
            });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.operation.lotsSold).toBe(2);
        expect(res.body.operation.netAmount).toBe(330.50);

        // Rollback sale
        const deleteRes = await request(app).delete(`/api/v2/history/${res.body.operation.id}`);
        expect(deleteRes.status).toBe(200);
    });

    it('DELETE /api/v2/history/:id should rollback', async () => {
        // Execute a new one to be sure
        const execRes = await request(app)
            .post('/api/v2/execute')
            .send({
                split: {
                    equity: { lots: 1, price: 100, commission: 0 },
                    bond: { lots: 1, price: 50, commission: 0 },
                    gold: { lots: 1, price: 30, commission: 0 },
                    cashBuffer: 10
                },
                totalAmount: 190
            });
        
        const history = execRes.body.portfolio.history;
        const id = history[history.length - 1].id;
        
        const res = await request(app).delete(`/api/v2/history/${id}`);
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
    });

    it('GET /api/bank-data and POST /api/bank-data should read and save bank data atomically', async () => {
        const testAccounts = [{ id: 'acc_bpm', wallets: [{ id: 'w_bpm_main', balance: 3000 }] }];
        const testTransactions = [{ id: 'tx_1', amount: -50, walletId: 'w_bpm_main' }];

        const postRes = await request(app)
            .post('/api/bank-data')
            .send({ accounts: testAccounts, transactions: testTransactions });

        expect(postRes.status).toBe(200);
        expect(postRes.body.success).toBe(true);

        const getRes = await request(app).get('/api/bank-data');
        expect(getRes.status).toBe(200);
    });

    it('GET /api/v2/historical-prices should return price history for 3m and 1y including VHYA, ZPRV and ZPRX', async () => {
        const res = await request(app).get('/api/v2/historical-prices?period=3m');
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('period', '3m');
        expect(res.body.data).toHaveProperty('DARTA-CHP');
        expect(res.body.data['DARTA-CHP'].prices.length).toBeGreaterThan(0);
        expect(res.body.data['DARTA-CHP'].summary.lastPrice).toBeGreaterThan(0);
        expect(res.body.data).toHaveProperty('IE00BK5BR626');
        expect(res.body.data).toHaveProperty('IE00BSPLC413');
        expect(res.body.data).toHaveProperty('IE00BSPLC298');

        const res1y = await request(app).get('/api/v2/historical-prices?period=1y');
        expect(res1y.status).toBe(200);
        expect(res1y.body).toHaveProperty('period', '1y');
        expect(res1y.body.data).toHaveProperty('IE00BK5BR626');
        expect(res1y.body.data).toHaveProperty('IE00BSPLC413');
        expect(res1y.body.data).toHaveProperty('IE00BSPLC298');
    });

    it('GET /api/v2/snapshots should return daily snapshots', async () => {
        const res = await request(app).get('/api/v2/snapshots');
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('snapshots');
        expect(Array.isArray(res.body.snapshots)).toBe(true);
        expect(res.body).toHaveProperty('count');
    });

    it('POST /api/v2/portfolio/investment should update asset parameters and reportUrl', async () => {
        const updateRes = await request(app)
            .post('/api/v2/portfolio/investment')
            .send({
                broker: 'allianz',
                assetKey: 'fid_technology',
                lots: 157.41,
                pmc: 25.33,
                isin: 'LU0115773425',
                marketValue: 8442.88,
                unitPrice: 53.64,
                reportUrl: 'https://fidelity.it/report-tech.pdf',
                notes: 'Top performer 111%'
            });

        expect(updateRes.status).toBe(200);
        expect(updateRes.body.success).toBe(true);
        expect(updateRes.body.portfolio.allianz.fidelity.funds.fid_technology.reportUrl).toBe('https://fidelity.it/report-tech.pdf');
    });

    it('POST /api/v2/allianz/quick-update should recalibrate the 5 Fidelity funds proportionally', async () => {
        const quickRes = await request(app)
            .post('/api/v2/allianz/quick-update')
            .send({ newTotal: 32000 });

        expect(quickRes.status).toBe(200);
        expect(quickRes.body.success).toBe(true);
        expect(quickRes.body.totalValue).toBe(32000);
        expect(quickRes.body.funds).toHaveProperty('fid_technology');
        expect(quickRes.body.funds.fid_technology.marketValue).toBeGreaterThan(8442.88);
    });

    it('GET /api/v2/portfolio should include both Fidelity and Challenge Pro with macro separation', async () => {
        const res = await request(app).get('/api/v2/portfolio');
        expect(res.status).toBe(200);
        expect(res.body.allianz).toHaveProperty('fidelity');
        expect(res.body.allianz).toHaveProperty('challenge_pro');
        // Positive case: FID Global Dividend (LU1038895451) present after switch
        expect(res.body.allianz.fidelity.assets).toHaveProperty('LU1038895451');
        expect(res.body.allianz.fidelity.funds).toHaveProperty('fid_dividend');
        expect(res.body.allianz.fidelity.funds.fid_dividend.isin).toBe('LU1038895451');
        // Negative case: switched-out FID Water & Waste (LU1915587072) no longer present
        expect(res.body.allianz.fidelity.assets).not.toHaveProperty('LU1915587072');
        expect(res.body.allianz.fidelity.funds).not.toHaveProperty('fid_water');
        expect(res.body.allianz.challenge_pro.allocation).toBeDefined();
        expect(res.body.allianz.challenge_pro.allocation.equity.percent).toBeCloseTo(70.28, 1);
        expect(res.body.allianz.challenge_pro.allocation.bond.percent).toBeCloseTo(29.72, 1);
        expect(res.body.totalAllianzValue).toBeGreaterThan(60000);
    });

    it('POST /api/v2/allianz/quick-update for challenge_pro should update macro equity and bond proportionally', async () => {
        const res = await request(app)
            .post('/api/v2/allianz/quick-update')
            .send({
                dossierKey: 'challenge_pro',
                newTotal: 38000
            });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.totalValue).toBe(38000);
        expect(res.body.allianz.challenge_pro.allocation.equity.value).toBeGreaterThan(26000);
        expect(res.body.allianz.challenge_pro.allocation.bond.value).toBeGreaterThan(11000);
        expect(res.body.allianz.challenge_pro.allocation.equity.value + res.body.allianz.challenge_pro.allocation.bond.value).toBeCloseTo(38000, 1);
        expect(res.body.allianz.challenge_pro.history).toBeDefined();
        expect(res.body.allianz.challenge_pro.history.length).toBeGreaterThan(0);
        const lastEntry = res.body.allianz.challenge_pro.history[res.body.allianz.challenge_pro.history.length - 1];
        expect(lastEntry.value).toBe(38000);
    });

    it('GET /api/v2/portfolio should include pension_fund under allianz with ~44k value and breakdown', async () => {
        const res = await request(app).get('/api/v2/portfolio');
        expect(res.status).toBe(200);
        expect(res.body.allianz).toHaveProperty('pension_fund');
        const pf = res.body.allianz.pension_fund;
        expect(pf.name).toContain('FONDO PENSIONE APERTO ALLIANZ INSIEME');
        expect(pf.totalValue).toBeGreaterThanOrEqual(44000);
        expect(pf.personalContributions).toBeDefined();
        expect(pf.tfrContributions).toBeDefined();
        expect(pf.accruedInterest).toBeDefined();
    });

    it('POST /api/v2/allianz/quick-update for pension_fund should update market value and recalculate accrued interests', async () => {
        const res = await request(app)
            .post('/api/v2/allianz/quick-update')
            .send({
                dossierKey: 'pension_fund',
                newTotal: 45500
            });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.totalValue).toBe(45500);
        expect(res.body.allianz.pension_fund.totalValue).toBe(45500);
        expect(res.body.allianz.pension_fund.accruedInterest).toBe(res.body.allianz.pension_fund.totalValue - (res.body.allianz.pension_fund.personalContributions + res.body.allianz.pension_fund.tfrContributions));
    });

    it('POST /api/v2/allianz/pension-fund should increment personal contributions and total value on deposit', async () => {
        const initialRes = await request(app).get('/api/v2/portfolio');
        const prevTotal = initialRes.body.allianz.pension_fund.totalValue;
        const prevPers = initialRes.body.allianz.pension_fund.personalContributions;

        const res = await request(app)
            .post('/api/v2/allianz/pension-fund')
            .send({
                addContribution: 1000
            });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.pensionFund.personalContributions).toBeCloseTo(prevPers + 1000, 1);
        expect(res.body.pensionFund.totalValue).toBeCloseTo(prevTotal + 1000, 1);
    });

    it('POST /api/v2/allianz/pension-fund should record TFR contribution in history and recalculate interests', async () => {
        const initialRes = await request(app).get('/api/v2/portfolio');
        const prevTfr = initialRes.body.allianz.pension_fund.tfrContributions;
        const prevTotal = initialRes.body.allianz.pension_fund.totalValue;

        const res = await request(app)
            .post('/api/v2/allianz/pension-fund')
            .send({
                contributionType: 'tfr',
                amount: 1500,
                note: 'Quota TFR Test 2026',
                updateTotalValue: true
            });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.pensionFund.tfrContributions).toBeCloseTo(prevTfr + 1500, 1);
        expect(res.body.pensionFund.totalValue).toBeCloseTo(prevTotal + 1500, 1);
        expect(Array.isArray(res.body.pensionFund.contributionsHistory)).toBe(true);
        expect(res.body.pensionFund.contributionsHistory[0].type).toBe('tfr');
        expect(res.body.pensionFund.contributionsHistory[0].amount).toBe(1500);
        expect(res.body.pensionFund.accruedInterest).toBe(res.body.pensionFund.totalValue - (res.body.pensionFund.personalContributions + res.body.pensionFund.tfrContributions));
    });

    it('POST /api/v2/send-email should build full 4-pillar investment overview email', async () => {
        const portRes = await request(app).get('/api/v2/portfolio');
        const mktRes = await request(app).get('/api/v2/market-data');
        const res = await request(app)
            .post('/api/v2/send-email')
            .send({
                portfolio: portRes.body,
                market: mktRes.body,
                wallets: [
                    { id: 'w_bbva_main', accountName: 'BBVA', name: 'Conto Corrente Remunerato (4.0%)', type: 'STANDARD_SAVINGS', balance: 15000, interestRate: 4.0, promoMonths: 6 },
                    { id: 'w_tr_main', accountName: 'Trade Republic', name: 'Conto Remunerato (2.5%)', type: 'STANDARD_SAVINGS', balance: 30000, interestRate: 2.5 }
                ]
            });

        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('success');
    });

    it('POST /api/v2/send-analytics-email should build full accounts and passive income email even without precomputed analytics payload', async () => {
        const res = await request(app)
            .post('/api/v2/send-analytics-email')
            .send({
                walletMap: {
                    w_bbva_main: { accountName: 'BBVA', name: 'Conto Corrente Remunerato (4.0%)', interestRate: 4.0, promoMonths: 6, balance: 15000, type: 'STANDARD_SAVINGS' }
                }
            });

        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('success');
    });
});
