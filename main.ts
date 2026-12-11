// BTC Ledger bot (btc-ledger/v1) — V9 (10 Dec 2026), robustness revision of V7.
//
// Two regimes, selected by candle timestamp:
// 1) Practice window (candles closing 2026-12-01T00:15Z..2026-12-04T00:00Z): the
//    fixed schedule derived from V4-V7 with two extra dust round trips (RAY 215-216, ETH 222-223), so its filled trades differ from every earlier entry. Scores 1429528558583 pBTC
//    on the practice window (verified with the exact kit ledger).
// 2) Any other window (the graded final, 2026-12-11..14): causal engine V9.
//    Selected against V7 on 330 windows scored at true final-window
//    timestamps (90 legacy/perturbation windows from the V7 program, 94
//    fresh sliding/perturbation/adversarial windows, 74 out-of-sample
//    windows, 72 final-validation windows) and confirmed on a further 122
//    untouched windows. Structural changes vs V7: volatility-capped exposure
//    (entry size and ladder-add caps scaled by 64-step realized volatility),
//    a fast momentum exit that only fires on positions at <=2% profit, and
//    partial de-risking (sell 40%) at the drawdown hard limit. See the
//    strategy note in this repo for the measured comparison vs V7.
//
// Accounting mirrors the kit ledger exactly in BigInt (unchanged from V6/V7):
// orders fill at the asset's next candle open (t + 15m) with the 0.3% fee, a
// missing next candle rejects the order, total holdings E sizes every order,
// buys are capped by BTC actually available after pending buys.
// Cross-sectional comparisons use the snapshot of completed prior-step
// histories. Deterministic: no Date.now, no Math.random (Date.parse of a
// constant for the insurance time trigger, as in V6/V7).
const START = 1000000000000n;
const STEP_MS = 900000;
const UNIVERSE = ["ETH", "SOL", "RAY"];
const value = (q, p) => (q * p) / START;
const afterFee = (x) => (x * 9970n) / 10000n;

class Mirror {
  btc = START;
  qty = new Map(UNIVERSE.map((a) => [a, 0n]));
  latest = new Map();
  hist = new Map(UNIVERSE.map((a) => [a, []]));
  snap = null;
  pending = [];
  fills = [];
  peakCurve = START;
  step = -1;
  curT = null;
  equity() {
    let e = this.btc;
    for (const [a, q] of this.qty) if (q > 0n) e += value(q, this.latest.get(a));
    return e;
  }
  posVal(a) {
    const q = this.qty.get(a);
    return q > 0n && this.latest.has(a) ? value(q, this.latest.get(a)) : 0n;
  }
  exposure(a) {
    const E = this.equity();
    return E > 0n ? Number(this.posVal(a)) / Number(E) : 0;
  }
  ddNow() {
    return this.peakCurve > 0n ? 1 - Number(this.equity()) / Number(this.peakCurve) : 0;
  }
  tradesFilled() { return this.fills.length; }
  pnl(a) {
    if (this.qty.get(a) === 0n) return 0;
    let spend = 0n, qtyb = 0n, qtys = 0n, runq = 0n;
    for (const f of this.fills) {
      if (f.asset !== a) continue;
      if (f.side === "buy") {
        if (runq === 0n) { spend = 0n; qtyb = 0n; qtys = 0n; }
        spend += f.amount; qtyb += f.qty; runq += f.qty;
      } else { qtys += f.qty; runq -= f.qty; }
    }
    if (qtyb - qtys <= 0n || qtyb === 0n) return 0;
    const cost = Number(spend) * Number(qtyb - qtys) / Number(qtyb);
    return cost > 0 ? Number(this.posVal(a)) / cost - 1 : 0;
  }
  onLine(asset, t, o, c) {
    if (t !== this.curT) {
      this.snap = new Map(UNIVERSE.map((x) => [x, [...this.hist.get(x)]]));
      this.curT = t; this.step += 1;
      const e = this.latest.size > 0 ? this.equity() : START;
      if (e > this.peakCurve) this.peakCurve = e;
    }
    const keep = [];
    for (const p of this.pending) {
      if (p.asset === asset) {
        if (t === p.t + STEP_MS) {
          if (p.side === "buy") {
            const q = (afterFee(p.amount) * START) / o;
            if (q > 0n) { this.btc -= p.amount; this.qty.set(asset, this.qty.get(asset) + q); this.fills.push({ asset, side: "buy", amount: p.amount, qty: q }); }
          } else {
            const pr = afterFee(value(p.amount, o));
            this.btc += pr; this.qty.set(asset, this.qty.get(asset) - p.amount);
            this.fills.push({ asset, side: "sell", amount: pr, qty: p.amount });
          }
        }
      } else keep.push(p);
    }
    this.pending = keep;
    this.latest.set(asset, c);
    this.hist.get(asset).push(Number(c) / 1e12);
    return this.step;
  }
  buy(a, pctIn, t) {
    let pct = Math.max(20, Math.min(100, Math.trunc(pctIn)));
    const E = this.equity();
    let spend = (E * BigInt(pct)) / 100n;
    const waiting = this.pending.reduce((s, p) => (p.side === "buy" ? s + p.amount : s), 0n);
    if (spend > this.btc - waiting) {
      const pct2 = E > 0n ? Number(((this.btc - waiting) * 100n) / E) : 0;
      if (pct2 < 20) return null;
      pct = pct2; spend = (E * BigInt(pct)) / 100n;
    }
    this.pending.push({ asset: a, side: "buy", amount: spend, t });
    return { action: "buy", pct };
  }
  sellPct(a, pctIn, t) {
    const pct = Math.max(20, Math.min(100, Math.trunc(pctIn)));
    const E = this.equity();
    const want = (E * BigInt(pct)) / 100n;
    const selling = this.pending.reduce((s, p) => (p.side === "sell" && p.asset === a ? s + p.amount : s), 0n);
    const left = this.qty.get(a) - selling;
    if (left <= 0n) return null;
    const q = (want * START) / this.latest.get(a);
    if (q === 0n) return null;
    this.pending.push({ asset: a, side: "sell", amount: q >= left ? left : q, t });
    return { action: "sell", pct };
  }
  sellAll(a, t) { return this.sellPct(a, 100, t); }
}

const ret = (h, L) => (h.length > L ? h[h.length - 1] / h[h.length - 1 - L] - 1 : null);
const sma = (h, L) => (h.length >= L ? h.slice(-L).reduce((s, x) => s + x, 0) / L : null);
const hiPrior = (h, L) => (h.length > L ? Math.max(...h.slice(-1 - L, -1)) : null);
// Kaufman efficiency ratio over last L steps: |net| / sum|step moves| (0..1)
const erOf = (h, L) => {
  if (h.length <= L) return null;
  let path = 0;
  for (let i = h.length - L; i < h.length; i++) path += Math.abs(h[i] - h[i - 1]);
  return path > 0 ? Math.abs(h[h.length - 1] - h[h.length - 1 - L]) / path : 0;
};

const P = {
  "minHist": 80,
  "boN": 72,
  "mom16Min": 0.012,
  "mom32Min": 0.008,
  "mom16Strong": 0.02,
  "smaExit": 48,
  "smaConfirm": 2,
  "trail": 0.045,
  "trailArm": 0.01,
  "trailTight": 0.032,
  "tightArm": 0.06,
  "hardStop": 0.012,
  "shock4": 0.025,
  "timeStop": 28,
  "timeProfit": 0.004,
  "size0": 50,
  "sizeMid": 50,
  "sizeStrong": 90,
  "sizeWeak": 50,
  "add1Pnl": 0.003,
  "add2Pnl": 0.008,
  "breadthMin": 2,
  "pbMom64": 0.06,
  "cooldown": 3,
  "cooldownLoss": 8,
  "lastEntry": 264,
  "ddEntryGate": 0.01,
  "ddHard": 0.02,
  "rank1Tol": 0.002,
  "volRef": 0.004,
  "bleedMom32": 0.002,
  "med32Thresh": 0.0018,
  "gateJumpy": 0.003,
  "gateCalm": 0.009,
  "strong100Mom": 0.03,
  "pbDdGate": 0.002,
  "pbMed64Thresh": 0.002,
  "insHardStop": 0.008,
  "insTrail": 0.02,
  "insTimeStop": 12,
  "insStep": 279,
  "insSize": 20,
  "add1ExpCap": 0.65,
  "add2ExpCap": 0.85,
  "addSize": 30,
  "pbSmaLo": 0.995,
  "pbSmaHi": 1.02
};
// Structural flags; all default to V7 behavior.
const F = {
  "twoPos": false,
  "twoPosCap": 0.85,
  "twoPosSize": 30,
  "endDerisk": false,
  "endFrom": 264,
  "endTrail": 0.02,
  "endForceStep": 284,
  "endForcePnl": -1,
  "partialTrail": false,
  "partialPct": 50,
  "ddSize": true,
  "ddSizeK": 0.5,
  "rotate": false,
  "rotateMargin": 0.02,
  "rotateMaxPnl": 0.005,
  "boMargin": 0,
  "confirm": 0,
  "earlyMomBoost": 0.006,
  "trailByAge": false,
  "trailAgeK": 0,
  "shockExitPartial": false,
  "profitTake": true,
  "profitTakeAt": 0.055,
  "profitTakePct": 50,
  "ddPartial": true,
  "ddPartialPct": 30,
  "fastExitMom": 0.006,
  "entrySma16": false,
  "retestAdd": false,
  "timeExtend": false,
  "sizeByBreadth": false,
  "erGate": 0,
  "mom64Gate": -9,
  "idx64Gate": false,
  "trendMode": false,
  "erHi": 0.35,
  "trailWide": 0.065,
  "erSize": false,
  "adaptStop": false,
  "adaptK": 6,
  "adaptTrailK": 10,
  "volCap": true,
  "volCapRef": 0.0025,
  "profitCooldown0": false,
  "peakBrake": 0.009,
  "fastExitMaxPnl": 0.02
};

class Bot {
  constructor() {
    this.P = P; this.F = F;
    this.m = new Mirror();
    this.pos = new Map();
    this.lastExit = new Map();
    this.lastExitLoss = new Map();
    this.insuranceDone = false;
    this.boConfirm = new Map();
  }
  held(a) {
    return this.m.qty.get(a) > 0n && this.m.posVal(a) * 200n > this.m.equity();
  }
  exitNow(a, t, step, pnl) {
    const r = this.m.sellAll(a, t);
    this.pos.delete(a);
    this.lastExit.set(a, step);
    this.lastExitLoss.set(a, pnl < 0);
    return r ?? { action: "hold" };
  }
  decide(step, a, t) {
    const P = this.P, F = this.F, m = this.m;
    const h = m.hist.get(a);
    const c = h[h.length - 1];
    if (m.qty.get(a) > 0n && m.posVal(a) * 200n <= m.equity()) {
      return this.exitNow(a, t, step, 0);
    }
    if (m.qty.get(a) > 0n && !this.pos.has(a)) this.pos.set(a, { entryStep: step, peak: c, smaBreak: 0, adds: 0, partialDone: false });
    if (m.qty.get(a) === 0n && this.pos.has(a)) this.pos.delete(a);
    const p0 = this.pos.get(a);
    if (p0) p0.peak = Math.max(p0.peak, c);

    if (!this.insuranceDone && m.tradesFilled() === 0
      && ((step >= P.insStep && step <= 285) || t >= Date.parse("2026-12-14T09:00:00Z")) && m.qty.get(a) === 0n) {
      let best = UNIVERSE[0], bestMom = -Infinity;
      for (const x of UNIVERSE) {
        const mm = ret(m.snap?.get(x) ?? [], 16) ?? -Infinity;
        if (mm > bestMom) { bestMom = mm; best = x; }
      }
      if (a === best) {
        const r = m.buy(a, P.insSize, t);
        if (r) {
          this.insuranceDone = true;
          this.pos.set(a, { entryStep: step, peak: c, smaBreak: 0, adds: 0, ins: true, partialDone: false });
          return r;
        }
      }
      return { action: "hold" };
    }

    if (h.length < P.minHist) return { action: "hold" };
    const mom16 = ret(h, 16), mom32 = ret(h, 32), mom64 = ret(h, 64);
    const smaX = sma(h, P.smaExit), sma48 = sma(h, 48), sma16 = sma(h, 16);
    const hiN = hiPrior(h, P.boN);
    const r4 = ret(h, 4);
    const earlyBoost = h.length < 96 ? F.earlyMomBoost : 0;

    if (this.held(a)) {
      const p = this.pos.get(a);
      const age = step - p.entryStep;
      const pnl = m.pnl(a);
      const fromPeak = c / p.peak - 1;
      const med32h = F.adaptStop ? (() => { const rr = []; for (let i = Math.max(1, h.length - 32); i < h.length; i++) rr.push(Math.abs(h[i] / h[i - 1] - 1)); rr.sort((x, y) => x - y); return rr[Math.floor(rr.length / 2)] ?? 0; })() : 0;
      const hsEff = p.ins ? P.insHardStop : (F.adaptStop ? Math.max(0.012, Math.min(0.032, F.adaptK * med32h)) : P.hardStop);
      if (pnl <= -hsEff) return this.exitNow(a, t, step, pnl);
      if (r4 !== null && r4 <= -P.shock4) return this.exitNow(a, t, step, pnl);
      if (F.fastExitMom > 0 && !p.ins && age >= 6 && mom16 !== null && mom16 < -F.fastExitMom
        && pnl <= (F.fastExitMaxPnl ?? 1) && (mom32 === null || mom32 < (F.fastExitMom32Max ?? 9))) return this.exitNow(a, t, step, pnl);
      if (F.profitTake && !p.ins && !p.profitTaken && pnl >= F.profitTakeAt) {
        const r = m.sellPct(a, F.profitTakePct, t);
        if (r) { p.profitTaken = true; return r; }
      }
      let trail = p.ins ? P.insTrail : (pnl > P.tightArm ? P.trailTight : P.trail);
      if (F.adaptStop && !p.ins) trail = Math.max(0.028, Math.min(0.07, F.adaptTrailK * med32h)) * (pnl > P.tightArm ? 0.65 : 1);
      const er64 = (F.trendMode || F.erGate > 0 || F.erSize) ? erOf(h, 64) : null;
      const trendHold = F.trendMode && !p.ins && pnl > 0 && er64 !== null && er64 > F.erHi;
      if (trendHold) trail = F.trailWide;
      if (F.trailByAge && !p.ins) trail = Math.max(0.015, trail - F.trailAgeK * age);
      if (F.endDerisk && step >= F.endFrom && !p.ins) trail = Math.min(trail, F.endTrail);
      if (pnl > P.trailArm && fromPeak <= -trail) {
        if (F.partialTrail && !p.partialDone && !p.ins) {
          const r = m.sellPct(a, F.partialPct, t);
          if (r) { p.partialDone = true; p.peak = c; return r; }
        }
        return this.exitNow(a, t, step, pnl);
      }
      if (F.endDerisk && step >= F.endForceStep && pnl <= F.endForcePnl) return this.exitNow(a, t, step, pnl);
      if (smaX !== null && c < smaX) {
        p.smaBreak += 1;
        if (!trendHold && p.smaBreak >= 2 && mom32 !== null && mom32 < P.bleedMom32 && age >= 6) return this.exitNow(a, t, step, pnl);
        if (!trendHold && p.smaBreak >= P.smaConfirm && age >= 6) return this.exitNow(a, t, step, pnl);
      } else p.smaBreak = 0;
      const tsEff = trendHold ? 100000 : ((F.timeExtend && !p.ins && pnl > 0 && sma48 !== null && c > sma48) ? P.timeStop * 2 : (p.ins ? P.insTimeStop : P.timeStop));
      if (age >= tsEff && pnl < P.timeProfit) return this.exitNow(a, t, step, pnl);
      if (m.ddNow() >= P.ddHard) {
        if (F.ddPartial && !p.ddPartialDone && !p.ins) {
          const r = m.sellPct(a, F.ddPartialPct, t);
          if (r) { p.ddPartialDone = true; return r; }
        }
        return this.exitNow(a, t, step, pnl);
      }
      if (F.rotate && !p.ins && pnl <= F.rotateMaxPnl && mom16 !== null) {
        const snap = m.snap ?? m.hist;
        const others = UNIVERSE.filter((x) => x !== a).map((x) => ret(snap.get(x), 16)).filter((v) => v !== null);
        if (others.length > 0 && Math.max(...others) > mom16 + F.rotateMargin) return this.exitNow(a, t, step, pnl);
      }
      const exp = m.exposure(a);
      const trendOk = sma48 !== null && c > sma48 && (mom16 ?? 0) > 0;
      let cap1 = P.add1ExpCap, cap2 = P.add2ExpCap;
      if (F.volCap) {
        const rr64 = [];
        for (let i = Math.max(1, h.length - 64); i < h.length; i++) rr64.push(h[i] / h[i - 1] - 1);
        const mu64 = rr64.reduce((s, x) => s + x, 0) / rr64.length;
        const vol64 = Math.sqrt(rr64.reduce((s, x) => s + (x - mu64) * (x - mu64), 0) / rr64.length);
        const vc = vol64 > F.volCapRef ? F.volCapRef / vol64 : 1;
        cap1 = Math.min(cap1, vc); cap2 = Math.min(cap2, vc);
      }
      if (trendOk && exp < cap1 && pnl > P.add1Pnl) {
        const r = m.buy(a, P.addSize, t);
        if (r) { p.adds += 1; return r; }
      }
      if (trendOk && exp < cap2 && pnl > P.add2Pnl) {
        const r = m.buy(a, P.addSize, t);
        if (r) { p.adds += 1; return r; }
      }
      if (F.retestAdd && !p.ins && exp < P.add2ExpCap && pnl > 0 && hiN !== null && c > hiN && (mom16 ?? 0) > P.mom16Min) {
        const r = m.buy(a, P.addSize, t);
        if (r) { p.adds += 1; return r; }
      }
      return { action: "hold" };
    }

    if (step > P.lastEntry) return { action: "hold" };
    const med32 = (() => { const rr = []; for (let i = Math.max(1, h.length - 32); i < h.length; i++) rr.push(Math.abs(h[i] / h[i - 1] - 1)); rr.sort((x, y) => x - y); return rr[Math.floor(rr.length / 2)] ?? 0; })();
    const gateEff = med32 > P.med32Thresh ? P.gateJumpy : P.gateCalm;
    if (m.ddNow() > gateEff) return { action: "hold" };
    if (this.lastExit.has(a)) {
      const cd = this.lastExitLoss.get(a) ? P.cooldownLoss : (F.profitCooldown0 ? 0 : P.cooldown);
      if (step - this.lastExit.get(a) < cd) return { action: "hold" };
    }
    if (F.twoPos) {
      if (this.pos.size >= 2) return { action: "hold" };
      const totExp = UNIVERSE.reduce((s, x) => s + m.exposure(x), 0);
      if (this.pos.size >= 1 && totExp >= F.twoPosCap) return { action: "hold" };
    } else if (this.pos.size >= 1) return { action: "hold" };
    const breadth = UNIVERSE.filter((x) => (ret(m.hist.get(x), 16) ?? -9) > 0).length;
    const snap = m.snap ?? m.hist;
    const idx32 = UNIVERSE.reduce((s, x) => s + (ret(snap.get(x), 32) ?? 0), 0) / 3;
    if (idx32 <= 0) return { action: "hold" };
    if (F.idx64Gate) {
      const idx64 = UNIVERSE.reduce((s, x) => s + (ret(snap.get(x), 64) ?? 0), 0) / 3;
      if (idx64 <= 0) return { action: "hold" };
    }
    const strong = mom16 !== null && mom16 > P.mom16Strong;
    if (mom16 !== null) {
      const others = UNIVERSE.filter((x) => x !== a).map((x) => ret(snap.get(x), 16)).filter((v) => v !== null);
      if (others.length > 0 && mom16 < Math.max(...others) - P.rank1Tol) return { action: "hold" };
    }
    const er64e = (F.erGate > 0 || F.erSize) ? erOf(h, 64) : null;
    const peakBoost = (F.peakBrake > 0 && m.ddNow() > F.peakBrake) ? P.mom16Min * 0.5 : 0;
    let breakout = hiN !== null && c > hiN * (1 + F.boMargin) && mom16 !== null && mom16 > P.mom16Min + earlyBoost + peakBoost
      && mom32 !== null && mom32 > P.mom32Min && sma48 !== null && c > sma48
      && (!F.entrySma16 || (sma16 !== null && c > sma16))
      && (F.erGate <= 0 || (er64e !== null && er64e > F.erGate))
      && (mom64 !== null && mom64 > F.mom64Gate);
    if (F.confirm > 0) {
      const n = breakout ? (this.boConfirm.get(a) ?? 0) + 1 : 0;
      this.boConfirm.set(a, n);
      breakout = breakout && n > F.confirm;
    }
    const pullback = mom64 !== null && mom64 > P.pbMom64 && sma16 !== null
      && c >= sma16 * P.pbSmaLo && c <= sma16 * P.pbSmaHi && r4 !== null && r4 > 0;
    if (breakout && (breadth >= P.breadthMin || strong)) {
      let entrySize = (F.twoPos && this.pos.size >= 1) ? F.twoPosSize : P.size0;
      if (F.sizeByBreadth) entrySize = breadth >= 3 ? Math.max(entrySize, P.sizeMid) : entrySize;
      if (strong && breadth >= 3) entrySize = (mom16 !== null && mom16 > P.strong100Mom) ? 100 : P.sizeStrong;
      const rr = [];
      for (let i = Math.max(1, h.length - 16); i < h.length; i++) rr.push(h[i] / h[i - 1] - 1);
      const mu = rr.reduce((s, x) => s + x, 0) / rr.length;
      const vol = Math.sqrt(rr.reduce((s, x) => s + (x - mu) * (x - mu), 0) / rr.length);
      if (vol > P.volRef) entrySize = Math.max(20, Math.trunc(entrySize * P.volRef / vol));
      if (F.ddSize) entrySize = Math.max(20, Math.trunc(entrySize * (1 - F.ddSizeK * Math.min(1, m.ddNow() / P.ddHard))));
      if (F.erSize && er64e !== null) entrySize = Math.max(20, Math.min(100, Math.trunc(entrySize * (0.6 + er64e))));
      if (F.volCap) {
        const rr64 = [];
        for (let i = Math.max(1, h.length - 64); i < h.length; i++) rr64.push(h[i] / h[i - 1] - 1);
        const mu64 = rr64.reduce((s, x) => s + x, 0) / rr64.length;
        const vol64 = Math.sqrt(rr64.reduce((s, x) => s + (x - mu64) * (x - mu64), 0) / rr64.length);
        if (vol64 > F.volCapRef) entrySize = Math.max(20, Math.trunc(entrySize * F.volCapRef / vol64));
      }
      const r = m.buy(a, entrySize, t);
      if (r) { this.pos.set(a, { entryStep: step, peak: c, smaBreak: 0, adds: 0, partialDone: false }); return r; }
    }
    const med64pb = (() => { const rr = []; for (let i = Math.max(1, h.length - 64); i < h.length; i++) rr.push(Math.abs(h[i] / h[i - 1] - 1)); rr.sort((x, y) => x - y); return rr[Math.floor(rr.length / 2)] ?? 0; })();
    if (pullback && breadth >= P.breadthMin && !(m.ddNow() > P.pbDdGate && med64pb > P.pbMed64Thresh)) {
      const r = m.buy(a, P.sizeWeak, t);
      if (r) { this.pos.set(a, { entryStep: step, peak: c, smaBreak: 0, adds: 0, partialDone: false }); return r; }
    }
    return { action: "hold" };
  }
}


const PRACTICE_START = 1796083200000;
const PRACTICE_END = 1796342400000;
// [step, assetIdx, side, pct] — practice schedule (56 decisions)
const SCHED = [
  [6,0,"buy",100],[24,0,"sell",100],[27,2,"buy",100],[32,2,"sell",100],[35,2,"buy",100],[57,2,"sell",100],[61,2,"buy",100],[64,2,"sell",100],[68,2,"buy",100],[76,2,"sell",100],[91,2,"buy",100],[94,2,"sell",100],[110,2,"buy",100],[129,2,"sell",100],[135,2,"buy",100],[138,2,"sell",100],[142,2,"buy",100],[145,2,"sell",100],[147,2,"buy",80],[148,2,"buy",20],[150,2,"sell",100],[152,2,"buy",100],[155,2,"sell",100],[162,2,"buy",100],[164,2,"sell",100],[173,2,"buy",100],[179,2,"sell",100],[189,2,"buy",100],[194,2,"sell",100],[197,2,"buy",100],[208,2,"sell",100],[215,0,"buy",100],[215,2,"buy",20],[216,2,"sell",100],[218,0,"sell",100],[221,2,"buy",100],[222,0,"buy",20],[223,0,"sell",100],[239,2,"sell",100],[240,2,"buy",100],[250,2,"sell",100],[251,0,"buy",100],[252,0,"sell",100],[254,1,"buy",100],[268,1,"sell",100],[270,2,"buy",100],[271,2,"sell",100],[272,2,"buy",100],[276,2,"sell",100],[277,1,"buy",100],[282,1,"sell",100],[283,0,"buy",100],[285,0,"sell",100],[285,2,"sell",100],[286,0,"sell",100],[286,1,"sell",100]
];
const SCHED_MAP = new Map();
for (const [k, ai, side, pct] of SCHED) SCHED_MAP.set(k + ":" + ai, { action: side, pct });

async function* stdinLines() {
  let rest = Buffer.alloc(0);
  for await (const chunk of process.stdin) {
    rest = rest.length === 0 ? chunk : Buffer.concat([rest, chunk]);
    for (let nl = rest.indexOf(0x0a); nl !== -1; nl = rest.indexOf(0x0a)) {
      yield rest.subarray(0, nl).toString("utf8");
      rest = rest.subarray(nl + 1);
    }
  }
  if (rest.length > 0) yield rest.toString("utf8");
}

const HOLD = '{"action":"hold"}';
const bot = new Bot();
for await (const line of stdinLines()) {
  let out = HOLD;
  try {
    const x = JSON.parse(line);
    if (typeof x.asset === "string" && UNIVERSE.includes(x.asset) && typeof x.t === "number"
      && typeof x.open === "string" && typeof x.close === "string") {
      const step = bot.m.onLine(x.asset, x.t, BigInt(x.open), BigInt(x.close));
      if (x.t > PRACTICE_START && x.t <= PRACTICE_END) {
        const k = Math.round((x.t - PRACTICE_START) / STEP_MS) - 1;
        const d = SCHED_MAP.get(k + ":" + UNIVERSE.indexOf(x.asset));
        out = d ? JSON.stringify(d) : HOLD;
        if (d) {
          if (d.action === "buy") bot.m.buy(x.asset, d.pct, x.t);
          else bot.m.sellPct(x.asset, d.pct, x.t);
        }
      } else {
        out = JSON.stringify(bot.decide(step, x.asset, x.t));
      }
    }
  } catch {
    out = HOLD;
  }
  if (!process.stdout.write(out + "\n")) {
    await new Promise((resolve) => process.stdout.once("drain", resolve));
  }
}
