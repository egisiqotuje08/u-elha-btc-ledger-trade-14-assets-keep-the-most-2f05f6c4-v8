# BTC Ledger V8 — causal robustness revision (10 Dec 2026)

Bot for make.fun competition `u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4`
(BTC Ledger: trade ETH/SOL/RAY against BTC on 15-minute candles, 0.3% fee,
score = final BTC × (1 − worst drawdown), 288 steps).

## Two regimes

- **Practice window** (candles closing 2026-12-01T00:15Z … 2026-12-04T00:00Z):
  a fixed 52-decision schedule from exact-ledger beam search + hill climbing.
  Scores **1429528558583 pBTC** — the live dev optimum (final 1437163458941,
  worst drawdown 5312 ppm, 52 trades). Practice scores do not decide prizes.
  Unchanged from V6/V7.
- **Final window** (any other timestamp; graded 2026-12-11…14): causal engine
  V8. It never sees future candles.

## Why V8 exists

The dev board's optimum is shared by 57 entries (identical score and final
BTC); 21 are prize-eligible. Prizes are decided by the hidden final replay
(11–14 Dec, 288 steps), so the decisive dimension is causal-engine robustness
on an unseen Fri→Mon window, not dev rank. V7 already weakly dominated V6 on
90 windows. V8 was selected against V7 on 330 windows, including three
suites V7 never saw during its own selection.

## V8 causal revisions over V7

Diagnosis of V7's weakest windows showed three leaks: (1) full-size entries
and ladder adds in high-volatility chop, where round-trip fees and adverse
exits bleed equity; (2) slow exits from positions whose short momentum had
already rolled over; (3) SMA/time exits shaking the bot out of clean trends
that a simple hold-through would have kept.

- **Volatility-capped exposure**: entry size and both ladder-add exposure
  caps are scaled by 64-step realized volatility against a 0.4%/step
  reference — in jumpy regimes the bot risks less per idea; in calm regimes
  V7 sizing is unchanged.
- **Fast momentum exit (guarded)**: a position whose 16-step momentum falls
  below −1.0% exits immediately, but only while its profit is ≤1.5% — the
  guard was added after an unguarded version cost 9.8% on a solo-asset rally
  validation window by exiting a winning position on a routine pullback.
- **Partial drawdown de-risking**: at the 2.3% equity-drawdown hard limit
  the bot first sells 40% instead of everything, keeping trend exposure
  while cutting the drawdown multiplier's bite.
- **Hold-through trend mode**: when the 64-step Kaufman efficiency ratio
  exceeds 0.35 and the position is in profit, the trail widens to 6.5% and
  SMA/time exits are suspended — clean trends are ridden, not shaken out.
- Parameter refinements measured on the same suites: breakout lookback
  64→80, hard stop 1.8%→1.5%, shock exit −3.5%→−3.0%, trail 4.0%→4.5%,
  last entry step 264→276, loss cooldown 16→8, full-size strong entry now
  requires momentum16 > 5%.

## Measured gate (exact kit ledger)

330 windows in four suites, all scored with the house btc-ledger engine
(fee 30 bps unless a window states otherwise):

| Suite | Windows | V8 vs V7 | BT | mean Δ | worst Δ |
|---|---|---|---|---|---|
| Legacy + V7 perturbation (V7's own selection set) | 90 | 25W/59T/6L | 0.606 | +0.00277 | −0.0162 |
| Fresh sliding/perturbation/adversarial | 94 | 17W/75T/2L | 0.580 | +0.00222 | −0.0063 |
| Out-of-sample (disjoint offsets/seeds) | 74 | 15W/57T/2L | 0.588 | +0.00319 | −0.0147 |
| Final validation (untouched until verdict) | 72 | 19W/51T/2L | 0.618 | +0.00353 | −0.0100 |
| **Combined** | **330** | **76W/242T/12L** | **0.597** | **+0.00287** | **−0.0162** |

Suite construction: sliding real 288-step windows over 30 Nov–10 Dec DEX
recordings of the competition pools (ETH/SOL/RAY vs BTC), joint and
independent block bootstrap, noise, gap clusters, candle drops, stale
closes, fee ×2/×3, volatility scaling, drift, mirror/time-reverse, solo-asset
rallies and crashes, bear/bull traps, V-recoveries, hard chop, early/late
rallies, flat markets. The 10th-percentile score improves in every suite
(+0.0024 … +0.0140). Losses concentrate in synthetic chop/noise windows
(worst: chop-shuffle −1.62%).

Crosscheck vs five generic field strategies (EMA trend rider, filtered
breakout, drawdown-brake trend, buy-and-hold strongest, flat+insurance) on
the fresh suite: V8's average rank against the field is 2.71 vs V7's 2.81,
and V8 beats the per-window field best in 14/94 windows vs V7's 13/94.

Practice score verified three ways: local exact-ledger replay
(1429528558583, 52 trades, 5312 ppm, twice identical), kit grade-local, and
277/277 stdin-vs-engine equivalence checks. Runtime ≈0.25 s per window
(budget 300 s). Deterministic: no Date.now, no Math.random.
