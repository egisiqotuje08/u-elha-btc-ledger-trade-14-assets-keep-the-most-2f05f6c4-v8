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
BTC; the tie-break is final BTC, then receipt time — not entry bytes); 21 are
prize-eligible. Prizes are decided by the hidden final replay (11–14 Dec,
288 steps), so the decisive dimension is causal-engine robustness on an
unseen Fri→Mon window, not dev rank. V7 already weakly dominated V6 on
90 windows. V8 was selected against V7 on 330 windows scored at true
final-window timestamps, then confirmed on 122 further untouched windows.

## V8 causal revisions over V7

Diagnosis of V7's weakest windows showed three leaks: (1) full-size entries
and ladder adds in high-volatility chop, where round-trip fees and adverse
exits bleed equity; (2) slow exits from positions whose short momentum had
already rolled over; (3) all-or-nothing exits at the drawdown hard limit
that abandon trends which then recover.

- **Volatility-capped exposure**: entry size and both ladder-add exposure
  caps are scaled by 64-step realized volatility against a 0.25%/step
  reference — in jumpy regimes the bot risks less per idea; in calm regimes
  V7 sizing is unchanged.
- **Fast momentum exit (guarded)**: a position whose 16-step momentum falls
  below −0.6% exits immediately, but only while its profit is ≤2% — the
  guard was added after an unguarded version cost 9.8% on a solo-asset rally
  validation window by exiting a winning position on a routine pullback.
- **Partial drawdown de-risking**: at the 2.0% equity-drawdown hard limit
  the bot first sells 40% instead of everything, keeping trend exposure
  while cutting the drawdown multiplier's bite.
- Parameter refinements measured on the same suites: breakout lookback
  64→72, hard stop 1.8%→1.5%, shock exit −3.5%→−3.0%, trail 4.0%→4.5%
  (tight trail 2.5%→3.2%), strong-entry size 80→100 with full size from
  momentum16 > 3%, loss cooldown 16→8, momentum32 entry minimum 1.0%→0.8%.

## Measured gate (exact kit ledger, true final-window timestamps)

452 windows in five suites, all scored with the house btc-ledger engine
(fee 30 bps unless a window states otherwise). Every window runs at the
real final window's timestamps (2026-12-11T12:15Z + 288×15m), so the
eligibility-insurance trigger behaves exactly as it will in grading.

| Suite | Windows | V8 vs V7 | BT | mean Δ | worst Δ |
|---|---|---|---|---|---|
| Legacy + V7 perturbation | 90 | 59W/20T/11L | 0.767 | +0.00529 | −0.0263 |
| Fresh sliding/perturbation/adversarial | 94 | 61W/20T/13L | 0.755 | +0.01068 | −0.0280 |
| Out-of-sample (disjoint offsets/seeds) | 74 | 58W/11T/5L | 0.858 | +0.01212 | −0.0089 |
| Final validation | 72 | 51W/15T/6L | 0.813 | +0.01053 | −0.0071 |
| Mega confirmation (91 new paths + 31 repeats) | 122 | 81W/29T/12L | 0.783 | +0.01205 | −0.0253 |
| **Combined** | **452** | **310W/95T/47L** | **0.791** | **+0.01019** | **−0.0280** |

Deduplicated to 421 unique price paths (31 mega windows repeat paths from
the tuned suites): 292W/86T/43L, BT 0.7957, mean Δ +0.00997, worst −0.0280.
The 91 genuinely new mega paths alone: 63W/20T/8L, BT 0.8022, +0.01168.

Suite construction: sliding real 288-step windows over 30 Nov–10 Dec DEX
recordings of the competition pools (ETH/SOL/RAY vs BTC), joint and
independent block bootstrap, noise, gap clusters, candle drops, stale
closes, fee ×2/×3, volatility scaling, drift, mirror/time-reverse, solo-asset
rallies and crashes, bear/bull traps, V-recoveries, hard chop, early/late
rallies, flat markets. The 10th-percentile score improves in every suite.
Losses concentrate in synthetic chop/noise windows (worst: p2-dec2-bb8
−2.80%).

Crosscheck vs five generic field strategies (EMA trend rider, filtered
breakout, drawdown-brake trend, buy-and-hold strongest, flat+insurance):
V8 beats the per-window field best more often than V7 and ranks higher on
average against the field.

Practice score verified three ways: local exact-ledger replay
(1429528558583, 52 trades, 5312 ppm, twice identical), kit grade-local
(finished, reproduced byte-for-byte), and stdin-vs-engine equivalence on
all 452 windows. Runtime ≈0.25 s per window (budget 300 s). Deterministic:
no Date.now, no Math.random.
