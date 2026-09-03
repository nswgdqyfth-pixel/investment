const AllocationEngine = require('../engine.js');
const engine = new AllocationEngine();

const prices = {
    equity: 158.62,
    bond: 4.92,
    gold: 77.94
};

const currentPortfolio = {
    equity: { lots: 88 },
    bond: { lots: 1998 },
    gold: { lots: 20 },
    cash: 0
};

const signals = {
    equity: { trend: 1, vol: 'low', dd: 'shallow' },
    bond: { trend: 1, vol: 'low', dd: 'shallow' },
    gold: { trend: 1, vol: 'low', dd: 'shallow' }
};

const amount = 2000;

const result = engine.calculateAllocation(amount, signals, prices, currentPortfolio);

console.log("=== RISULTATI TEST ===");
console.log("Valore Totale Attuale:", result.totalCurrentValue);
console.log("Valore Totale Futuro:", result.totalFutureValue);
console.log("--- Pesi Attuali ---");
console.log(result.currentWeights);
console.log("--- Pesi Target ---");
console.log(result.finalWeights);
console.log("--- Gaps ---");
console.log(result.gaps);
console.log("--- Suggerimento Acquisto (Purchase Weights) ---");
console.log(result.purchaseWeights);
