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
        return { regularMarketPrice: 100 };
    }),
    search: vi.fn().mockImplementation(async (isin) => {
        if (isin === 'ABC') return { quotes: [{ symbol: 'VWCE.MI', exchange: 'MIL' }] };
        if (isin === 'DEF') return { quotes: [{ symbol: 'AGGH.MI', exchange: 'MIL' }] };
        if (isin === 'GHI') return { quotes: [{ symbol: 'SGLN.MI', exchange: 'MIL' }] };
        return { quotes: [] };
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

    it('GET /api/v2/portfolio should return portfolio data', async () => {
        const res = await request(app).get('/api/v2/portfolio');
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('equity');
        expect(res.body.traderepublic.smallcap.isin).toBe('IE00BF4RFH31');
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
        expect(res.body.isinPrices).toHaveProperty('IE00BF4RFH31');
    });

    it('POST /api/v2/allocate should return allocation split', async () => {
        const res = await request(app)
            .post('/api/v2/allocate')
            .send({ amount: 1000 });
        expect(res.status).toBe(200);
        expect(res.body).toHaveProperty('split');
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
});
