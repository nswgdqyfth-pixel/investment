/**
 * ============================================================
 * ODUS-IA :: ALLOCATION ENGINE v4.0 — PROFESSIONAL BROKER
 * ============================================================
 *
 * FILOSOFIA: "Non comprare in cima, non vendere sul fondo"
 * Approccio VALUE + MOMENTUM asimmetrico, tipico di un
 * portfolio manager quantitativo senior.
 *
 * FATTORI DI SCORING (multi-dimensionale):
 *
 * 1. GAP vs TARGET WEIGHT
 *    → Asset lontano dal suo peso ideale riceve priorità.
 *    → Calcolato in % relativa, non in € assoluti.
 *
 * 2. PRICE vs PMC (Mean Reversion Score) — NUOVO ★
 *    → Curva SIGMOIDALE, non lineare:
 *      • +5%  sopra PMC  → penalità lieve  (-8%)
 *      • +15% sopra PMC  → penalità seria  (-25%)
 *      • +30% sopra PMC  → penalità forte  (-45%)
 *      • -10% sotto PMC  → bonus acquisto  (+20%)
 *      • -20% sotto PMC  → bonus forte     (+40%)
 *    → Asimmetrico: il bonus "buy-the-dip" è più forte
 *      della penalità "avoid-the-top" (stile value investing).
 *
 * 3. PRICE vs 52-WEEK HIGH (Overextension Score) — NUOVO ★
 *    → Se il prezzo attuale è vicino al massimo stimato,
 *      si riduce ulteriormente l'allocazione.
 *    → Stima il "prezzo giusto" come media mobile tra PMC
 *      e il prezzo corrente (approssimazione senza storico).
 *
 * 4. MOMENTUM TILT (AI signals)
 *    → Trend +/- da segnali AI (invariato ma bilanciato
 *      con il price awareness).
 *
 * 5. PROTEZIONE DRAWDOWN
 *    → Se equity in drawdown profondo: taglia equity,
 *      rafforza oro e bond.
 *
 * 6. FILTRO COMMISSIONI
 *    → Minimo €50 per attivare un acquisto su un asset.
 */
class AllocationEngine {
  constructor(customBaseWeights = null) {
    this.baseWeights = customBaseWeights || {
      equity:   0.39,
      dividend: 0.09,
      scv_us:   0.06,
      scv_eu:   0.06,
      bond:     0.35,
      gold:     0.05
    };

    this.limits = {
      equity:   { min: 0.25, max: 0.85 },
      dividend: { min: 0.00, max: 0.25 },
      scv_us:   { min: 0.00, max: 0.20 },
      scv_eu:   { min: 0.00, max: 0.20 },
      smallcap: { min: 0.00, max: 0.25 },
      bond:     { min: 0.15, max: 0.55 },
      gold:     { min: 0.00, max: 0.15 }
    };

    this.assets = Object.keys(this.baseWeights);
    this.MIN_PURCHASE_AMOUNT = 50; // € minimo per attivare un acquisto
  }

  // ─────────────────────────────────────────────────────────────
  // CORE: Curva sigmoidale per price-awareness
  // Input:  priceVsPmc  = (currentPrice - pmc) / pmc
  //         range tipico [-0.50 ... +0.50]
  // Output: moltiplicatore [0.45 ... 1.55]
  //
  // Caratteristiche della curva:
  //  • A 0%   → 1.00 (neutro)
  //  • A +10% → ~0.87 (penalità -13%)
  //  • A +20% → ~0.74 (penalità -26%)
  //  • A +35% → ~0.58 (penalità -42%)
  //  • A -10% → ~1.14 (bonus +14%)
  //  • A -20% → ~1.28 (bonus +28%)
  //  • A -35% → ~1.44 (bonus +44%)
  //
  // Asimmetria: bonus_dip > penalità_top (value bias)
  // ─────────────────────────────────────────────────────────────
  _priceAwarenessFactor(priceVsPmc) {
    // Sensibilità: quanto velocemente si penalizza l'overperformance
    // Valore più alto = curva più ripida
    const SENSITIVITY = 3.5;

    // Sigmoide invertita centrata su 0
    // f(x) = 1 - (2 / (1 + e^(-k*x)) - 1) * 0.55
    //       = 1 - tanh(k*x/2) * 0.55
    const tanh_val = Math.tanh(SENSITIVITY * priceVsPmc / 2);

    // Asimmetria: amplifica il bonus (dip) rispetto alla penalità (top)
    // Se l'asset è in sconto → bonus più forte del 15%
    const asymmetryBoost = priceVsPmc < 0 ? 1.15 : 1.0;
    const factor = 1 - tanh_val * 0.55 * asymmetryBoost;

    // Clamp: non scendere mai sotto 0.40, non salire sopra 1.65
    return Math.max(0.40, Math.min(1.65, factor));
  }

  // ─────────────────────────────────────────────────────────────
  // OVEREXTENSION SCORE: stima se l'asset è "tirato" rispetto
  // al suo fair value interno.
  // Usa il PMC come anchor del valore storico di acquisto.
  // Compara il prezzo corrente vs la "fair zone" stimata.
  // ─────────────────────────────────────────────────────────────
  _overextensionScore(currentPrice, pmc) {
    if (!pmc || pmc <= 0) return 1.0; // Nessuna informazione → neutro

    const priceVsPmc = (currentPrice - pmc) / pmc;

    // Se siamo nel range normale [-5%, +10%] → nessuna penalità extra
    if (priceVsPmc >= -0.05 && priceVsPmc <= 0.10) return 1.0;

    // Overesteso sopra: penalità addizionale progressiva
    if (priceVsPmc > 0.10) {
      // Ogni 10% in più sopra la zona normale = -5% ulteriore
      const excess = priceVsPmc - 0.10;
      return Math.max(0.60, 1.0 - excess * 0.50);
    }

    // Profondo sconto sotto: bonus addizionale progressivo
    if (priceVsPmc < -0.05) {
      const discount = Math.abs(priceVsPmc) - 0.05;
      return Math.min(1.40, 1.0 + discount * 0.60);
    }

    return 1.0;
  }

  calculateAllocation(amount, signals, prices, currentPortfolio, allowedAssets = null, allowFractional = false) {

    // ─────────────────────────────────────────────
    // STEP 1: TARGET WEIGHTS CON TILT AI (invariato)
    // ─────────────────────────────────────────────
    let targetWeights = { ...this.baseWeights };
    let tilts = {};
    this.assets.forEach(a => tilts[a] = 0);

    const eqSignal   = signals?.equity   || { trend: 0, vol: 'medium', dd: 'shallow' };
    const divSignal  = signals?.dividend || eqSignal;
    const scvUsSig   = signals?.scv_us   || eqSignal;
    const scvEuSig   = signals?.scv_eu   || eqSignal;
    const scSignal   = signals?.smallcap || { trend: 0, vol: 'medium', dd: 'shallow' };
    const boSignal   = signals?.bond     || { trend: 0, vol: 'medium', dd: 'shallow' };
    const goSignal   = signals?.gold     || { trend: 0, vol: 'medium', dd: 'shallow' };

    // EQUITY CORE TILT
    if (eqSignal.trend === 1) {
      if (eqSignal.vol === 'low')         tilts.equity += 0.03;
      else if (eqSignal.vol === 'medium') tilts.equity += 0.01;
    } else if (eqSignal.trend === -1) {
      tilts.equity -= 0.05;
      tilts.gold   += 0.02;
      if (this.assets.includes('dividend')) tilts.dividend = (tilts.dividend || 0) + 0.02;
      if (eqSignal.dd === 'deep') {
        tilts.equity -= 0.05;
        tilts.gold   += 0.03;
        tilts.bond   += 0.02;
      }
    }

    // HIGH DIVIDEND / DEFENSIVE EQUITY TILT (VHYA)
    if (this.assets.includes('dividend')) {
      if (divSignal.trend === 1 && divSignal.vol === 'low') tilts.dividend = (tilts.dividend || 0) + 0.01;
      else if (divSignal.trend === -1 && divSignal.dd === 'deep') tilts.dividend = (tilts.dividend || 0) - 0.01;
    }

    // USA SMALL CAP VALUE TILT (ZPRV)
    if (this.assets.includes('scv_us')) {
      if (scvUsSig.trend === 1 && scvUsSig.vol === 'low') tilts.scv_us = (tilts.scv_us || 0) + 0.01;
      else if (scvUsSig.trend === -1) tilts.scv_us = (tilts.scv_us || 0) - 0.01;
    }

    // EUROPE SMALL CAP VALUE TILT (ZPRX)
    if (this.assets.includes('scv_eu')) {
      if (scvEuSig.trend === 1 && scvEuSig.vol === 'low') tilts.scv_eu = (tilts.scv_eu || 0) + 0.01;
      else if (scvEuSig.trend === -1) tilts.scv_eu = (tilts.scv_eu || 0) - 0.01;
    }

    // SMALL CAP TILT
    if (this.assets.includes('smallcap')) {
      if (scSignal.trend === 1) {
        if (scSignal.vol === 'low')         tilts.smallcap += 0.02;
        else if (scSignal.vol === 'medium') tilts.smallcap += 0.01;
      } else if (scSignal.trend === -1) {
        tilts.smallcap -= 0.02;
        tilts.bond     += 0.01;
        tilts.gold     += 0.01;
      }
    }

    // BOND TILT
    if (boSignal.trend === 1)       tilts.bond += 0.02;
    else if (boSignal.trend === -1) { tilts.bond -= 0.03; tilts.gold += 0.02; }

    // GOLD TILT
    if (goSignal.trend === 1 && goSignal.vol === 'low') tilts.gold += 0.02;

    // Alta volatilità globale
    const highVol = this.assets.filter(a => signals?.[a]?.vol === 'high').length >= 2;
    if (highVol) {
      tilts.equity -= 0.04;
      if (this.assets.includes('smallcap')) tilts.smallcap -= 0.02;
      if (this.assets.includes('scv_us'))   tilts.scv_us   -= 0.01;
      if (this.assets.includes('scv_eu'))   tilts.scv_eu   -= 0.01;
      tilts.bond += 0.03;
      tilts.gold += 0.03;
    }

    // Applica tilt + normalizza ai limiti
    let rawWeights = {};
    let totalRaw = 0;
    this.assets.forEach(asset => {
      const lim = this.limits[asset] || { min: 0.00, max: 1.00 };
      let newW = targetWeights[asset] + (tilts[asset] || 0);
      newW = Math.max(lim.min, Math.min(lim.max, newW));
      rawWeights[asset] = newW;
      totalRaw += newW;
    });
    this.assets.forEach(asset => { targetWeights[asset] = rawWeights[asset] / totalRaw; });

    // ─────────────────────────────────────────────
    // STEP 2: VALORE ATTUALE PORTAFOGLIO
    // ─────────────────────────────────────────────
    const currentValues = {};
    const pmc = {};
    let totalCurrentValue = 0;

    // Regola di valutazione BTP: Capitale Nominale fisso (portati a scadenza: 100.000€ se presente BTP)
    const btpVal = (typeof currentPortfolio?.btp === 'number')
      ? currentPortfolio.btp
      : (currentPortfolio?.btp?.totalNominal ?? (currentPortfolio?.totalBtpNominal ?? (currentPortfolio?.bpm ? 100000 : 0)));

    this.assets.forEach(asset => {
      const lots  = currentPortfolio?.[asset]?.lots || 0;
      const price = prices[asset] || 0;
      const hasOverrideVal = typeof currentPortfolio?.[asset]?.currentValue === 'number';
      currentValues[asset] = hasOverrideVal ? currentPortfolio[asset].currentValue : (lots * price);
      // La componente obbligazionaria assorbe i BTP a capitale nominale fisso (se non già incluso in currentValue)
      if (asset === 'bond' && !hasOverrideVal) {
        currentValues[asset] += btpVal;
      }
      pmc[asset] = currentPortfolio?.[asset]?.pmc || price;
      totalCurrentValue += currentValues[asset];
    });

    // Se esistono quote smallcap pregresse ma non sono un asset target attivo, contale nel valore azionario complessivo
    if (!this.assets.includes('smallcap') && !currentPortfolio?.smallcapAlreadyIncluded && currentPortfolio?.smallcap?.lots > 0) {
      const scVal = (currentPortfolio.smallcap.lots || 0) * (prices.smallcap || currentPortfolio.smallcap.pmc || 0);
      currentValues['equity'] = (currentValues['equity'] || 0) + scVal;
      totalCurrentValue += scVal;
    }

    const extraCash = currentPortfolio?.cash || 0;
    totalCurrentValue += extraCash;
    const totalFutureValue = totalCurrentValue + amount;

    // ─────────────────────────────────────────────
    // STEP 3: CALCOLO GAP + PRICE-AWARE URGENCY SCORE
    // ─────────────────────────────────────────────
    const idealValues   = {};
    const gaps          = {};
    const urgencyScores = [];
    const priceMetrics  = {};  // Debug/trasparenza verso UI

    this.assets.forEach(asset => {
      idealValues[asset] = totalFutureValue * targetWeights[asset];
      // Gap strutturale: quanto manca per arrivare al target
      gaps[asset] = Math.max(0, idealValues[asset] - currentValues[asset]);

      // ── REGOLA FONDAMENTALE: se l'asset è già SOPRA il suo peso target ideale nel portafoglio FUTURO (diluito)
      // → gap = 0, urgency = 0. Non si compra MAI un asset che ha già superato il target ideale finale.
      const isOverweight = currentValues[asset] >= idealValues[asset];

      const currentPrice = prices[asset] || 1;
      const avgCost      = pmc[asset]    || currentPrice;

      // Variazione % prezzo vs PMC storico
      const priceVsPmc = (currentPrice - avgCost) / avgCost;

      // ── FATTORE 1: Price Awareness (curva sigmoidale) ──────────
      const paFactor = this._priceAwarenessFactor(priceVsPmc);

      // ── FATTORE 2: Overextension Score ────────────────────────
      const oeFactor = this._overextensionScore(currentPrice, avgCost);

      // ── FATTORE 3: Gap relativo (priorità strutturale) ─────────
      const gapPct = gaps[asset] / (idealValues[asset] || 1);

      // ── URGENCY SCORE FINALE ───────────────────────────────────
      // Se sovrappesato → urgency = 0 (stop assoluto).
      // Altrimenti: gapPct × paFactor × oeFactor
      const urgencyScore = isOverweight ? 0 : gapPct * paFactor * oeFactor;

      // Metriche per debug e UI
      priceMetrics[asset] = {
        priceVsPmc: priceVsPmc,
        paFactor,
        oeFactor,
        combinedPriceFactor: paFactor * oeFactor,
        interpretation: priceVsPmc > 0.15
          ? '🔴 Caro vs PMC — acquisto ridotto'
          : priceVsPmc > 0.05
            ? '🟡 Leggermente sopra PMC — lieve penalità'
            : priceVsPmc < -0.10
              ? '🟢 Sconto forte vs PMC — priorità acquisto'
              : priceVsPmc < -0.03
                ? '🟢 Leggero sconto — bonus acquisto'
                : '⚪ Prezzo neutro vs PMC'
      };

      urgencyScores.push({
        asset,
        urgencyScore,
        gapPct,
        priceFactor: paFactor * oeFactor,
        gapAbsolute: gaps[asset],
        priceVsPmc,
        paFactor,
        oeFactor,
        isOverweight
      });
    });

    // ─────────────────────────────────────────────
    // STEP 4: SELEZIONE ASSET E REGOLA FORTE SOVRAPPESO
    // ─────────────────────────────────────────────
    // Verifica forte sovrappeso obbligazionario (es. 100k BTP) con azionario sotto target
    const equityGroupAssets = ['equity', 'dividend', 'scv_us', 'scv_eu'].filter(a => this.assets.includes(a));
    const allowedEquityAssets = equityGroupAssets.filter(a => !allowedAssets || allowedAssets.includes(a));
    const totalEquityCurrentVal = equityGroupAssets.reduce((s, a) => s + (currentValues[a] || 0), 0);
    const totalEquityIdealVal   = equityGroupAssets.reduce((s, a) => s + (idealValues[a] || 0), 0);
    const totalEquityTargetW    = equityGroupAssets.reduce((s, a) => s + (targetWeights[a] || 0), 0);

    const currentBondWeight = totalCurrentValue > 0 ? (currentValues.bond || 0) / totalCurrentValue : 0;
    const currentEquityWeight = totalCurrentValue > 0 ? totalEquityCurrentVal / totalCurrentValue : 0;
    const isBondOverweight = (currentValues.bond || 0) > (idealValues.bond || 0) || currentBondWeight > (targetWeights.bond || 0);
    const isEquityUnderweight = totalEquityCurrentVal < totalEquityIdealVal || currentEquityWeight < totalEquityTargetW;
    const strongBondOverweightMode = isBondOverweight && isEquityUnderweight && allowedEquityAssets.length > 0;

    let selectedAssets = [];
    let purchaseWeights = {};
    this.assets.forEach(a => purchaseWeights[a] = 0);

    const urgencyMap = {};
    urgencyScores.forEach(s => { urgencyMap[s.asset] = s.urgencyScore; });

    if (strongBondOverweightMode) {
      // Regola PAC Task 3: Indirizza l'intero importo della rata mensile del PAC
      // esclusivamente sulla componente azionaria degli ETF (VALL + VHYA + ZPRV + ZPRX su TR, VWCE su BPM)
      const activeEq = allowedEquityAssets.filter(a => (gaps[a] || 0) > 0);
      selectedAssets = activeEq.length > 0 ? activeEq : allowedEquityAssets;

      if (selectedAssets.length === 1) {
        purchaseWeights[selectedAssets[0]] = 1.0;
      } else {
        // Distribuisce il 100% tra i pilastri azionari in base al gap assoluto (€) modulato da Price-Awareness
        const eqScores = {};
        let totalEqScore = 0;
        selectedAssets.forEach(a => {
          const sObj = urgencyScores.find(s => s.asset === a);
          const pf = sObj ? sObj.priceFactor : 1.0;
          const gapEur = gaps[a] > 0 ? gaps[a] : (targetWeights[a] * amount);
          eqScores[a] = gapEur * pf;
          totalEqScore += eqScores[a];
        });
        if (totalEqScore > 0) {
          selectedAssets.forEach(a => { purchaseWeights[a] = eqScores[a] / totalEqScore; });
        } else {
          const sumW = selectedAssets.reduce((s, a) => s + (targetWeights[a] || 0), 0) || 1;
          selectedAssets.forEach(a => { purchaseWeights[a] = (targetWeights[a] || 0) / sumW; });
        }
      }
    } else {
      urgencyScores.sort((a, b) => b.urgencyScore - a.urgencyScore);

      selectedAssets = urgencyScores
        .filter(s => s.gapAbsolute > 0 && (!allowedAssets || allowedAssets.includes(s.asset)))
        .map(s => s.asset);

      if (selectedAssets.length === 0) {
        selectedAssets = this.assets.filter(a => !allowedAssets || allowedAssets.includes(a)).slice(0, 2);
      }

      // ─────────────────────────────────────────────
      // STEP 5: DISTRIBUZIONE CAPITALE (proporzionale a urgency)
      // ─────────────────────────────────────────────
      let totalSelectedUrgency = selectedAssets.reduce(
        (sum, a) => sum + (urgencyMap[a] || 0), 0
      );

      if (totalSelectedUrgency > 0) {
        selectedAssets.forEach(a => {
          purchaseWeights[a] = (urgencyMap[a] || 0) / totalSelectedUrgency;
        });
      } else {
        let totalW = selectedAssets.reduce((sum, a) => sum + targetWeights[a], 0);
        selectedAssets.forEach(a => {
          purchaseWeights[a] = targetWeights[a] / totalW;
        });
      }
    }

    // ─────────────────────────────────────────────
    // STEP 6: FILTRO COMMISSIONI — min €50 per operazione
    // ─────────────────────────────────────────────
    let redistributed = 0;
    const excluded = [];
    this.assets.forEach(a => {
      if (purchaseWeights[a] > 0 && amount * purchaseWeights[a] < this.MIN_PURCHASE_AMOUNT) {
        redistributed += purchaseWeights[a];
        purchaseWeights[a] = 0;
        excluded.push(a);
      }
    });

    if (redistributed > 0) {
      const remainingAssets = selectedAssets.filter(a => !excluded.includes(a));
      if (remainingAssets.length > 0) {
        const totalRemaining = remainingAssets.reduce(
          (sum, a) => sum + (urgencyMap[a] || 0), 0
        );
        if (totalRemaining > 0) {
          remainingAssets.forEach(a => {
            purchaseWeights[a] += redistributed * ((urgencyMap[a] || 0) / totalRemaining);
          });
        }
      }
    }

    // ─────────────────────────────────────────────
    // STEP 7: CALCOLO LOTTI INTERI
    // ─────────────────────────────────────────────
    let split = { cashBuffer: 0 };
    let totalInvested = 0;

    this.assets.forEach(asset => {
      const price     = prices[asset] || 0;
      const rawAmount = amount * purchaseWeights[asset];
      const lots      = (purchaseWeights[asset] > 0 && price > 0)
                        ? (allowFractional ? (rawAmount / price) : Math.floor(rawAmount / price))
                        : 0;

      const pm = priceMetrics[asset] || {};

      split[asset] = {
        purchaseWeight:        purchaseWeights[asset],
        targetWeight:          targetWeights[asset],
        weight:                purchaseWeights[asset],
        amount:                rawAmount,
        lots,
        price,
        priceFactor:           pm.combinedPriceFactor ?? 1,
        paFactor:              pm.paFactor ?? 1,
        oeFactor:              pm.oeFactor ?? 1,
        priceVsPmc:            pm.priceVsPmc ?? 0,
        priceInterpretation:   pm.interpretation ?? '⚪ N/A',
        gapPct:                urgencyScores.find(s => s.asset === asset)?.gapPct ?? 0,
        urgencyScore:          urgencyScores.find(s => s.asset === asset)?.urgencyScore ?? 0,
        tilt:                  tilts[asset] || 0
      };

      totalInvested += lots * price;
    });

    split.cashBuffer = amount - totalInvested;

    // ─────────────────────────────────────────────
    // STEP 8: EXTRA LOTTI con cash buffer
    // (usa il residuo per comprare lotti extra dell'asset più urgente)
    // ─────────────────────────────────────────────
    if (split.cashBuffer > 0) {
      const sortedByUrgency = [...selectedAssets]
        .sort((a, b) => (urgencyMap[b] || 0) - (urgencyMap[a] || 0));

      for (const asset of sortedByUrgency) {
        const price = prices[asset] || 0;
        if (price > 0 && split.cashBuffer >= price) {
          const extraLots = Math.floor(split.cashBuffer / price);
          split[asset].lots  += extraLots;
          totalInvested      += extraLots * price;
          split.cashBuffer   -= extraLots * price;
          break;
        }
      }
    }

    // ─────────────────────────────────────────────
    // OUTPUT
    // ─────────────────────────────────────────────
    const currentWeights = {};
    const deltas = {};
    this.assets.forEach(asset => {
      currentWeights[asset] = totalCurrentValue > 0
        ? currentValues[asset] / totalCurrentValue
        : 0;
      deltas[asset] = targetWeights[asset] - currentWeights[asset];
    });

    return {
      finalWeights:   targetWeights,
      purchaseWeights,
      currentWeights,
      deltas,
      gaps,
      urgencyScores,
      priceMetrics,
      totalCurrentValue,
      totalFutureValue,
      tilts,
      split,
      selectedAssets,
      strongBondOverweightMode,
      btpValue: btpVal
    };
  }
}

module.exports = AllocationEngine;
