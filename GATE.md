# GATE V8 — measured evidence (10 Dec 2026)

## Three gate numbers vs V7 (452 windows, exact kit ledger, final timestamps)

| Angka | Nilai |
|---|---|
| W/T/L gabungan | **310W/95T/47L** (BT 0.791) |
| Mean Δ | **+0.01019** |
| Worst Δ | **−0.0280** (p2-dec2-bb8) |

Per suite: legacy+pert 59W/20T/11L BT 0.767 +0.00529; fresh 61W/20T/13L
BT 0.755 +0.01068; OOS 58W/11T/5L BT 0.858 +0.01212; final-validation
51W/15T/6L BT 0.813 +0.01053; mega confirmation (91 new paths + 31 repeats)
81W/29T/12L BT 0.783 +0.01205. Deduplicated to 421 unique paths:
292W/86T/43L, BT 0.7957, +0.00997. P10 score improves in all five suites.

## Quad Control

1. **CHECK** — practice replay exact: score 1429528558583, 52 trades,
   drawdown 5312 ppm (twice, identical); stdin bot ≡ search engine on
   452/452 windows at final-window timestamps; kit grade-local finished +
   reproduced byte-for-byte.
2. **RECHECK** — independent agent re-ran practice + suites from raw files
   and caught a timestamp artifact in the first measurement round (six
   legacy windows overlapped the practice range; suite timestamps in 2027
   also fired the insurance trigger early). All suites were re-scored at
   true final-window timestamps and the candidate re-tuned; a second
   independent recheck of the final candidate confirmed every claim
   (452/452 bot≡engine including trades and drawdown; combined mean Δ
   corrected to +0.01019; mega suite's 31 repeated paths disclosed).
3. **CROSSCHECK** — live board: 57 entries share the dev optimum
   (score 1429528558583, final 1437163458941); tie-break is final BTC then
   receipt time, not bytes; 21 prize-eligible. V8 keeps the identical dev
   optimum and improves the causal engine that the hidden replay grades.
   Vs five generic field strategies V8 ranks higher than V7 on average.
4. **FINAL CHECK** — submit labelled "Submit ke-8"; V7 repo/entry untouched
   until the server accepts V8 (Force_Last).

## Rejected arms (measured, not shipped)

- Efficiency-ratio entry gate (blocked good breakouts after consolidation).
- Unguarded fast momentum exit (−9.8% on a solo-rally validation window;
  shipped only with the ≤2%-profit guard).
- Breakout lookback 80 (entry delay cost −13.9% on a V-recovery window at
  final timestamps; 72 shipped).
- Early entries at minHist 64/80 (mean-positive but worst −8.7%).
- Two-position entries, rotation exits, profit-taking, adaptive stops,
  entry confirmation, DD-scaled sizing, hold-through trend mode
  (all net-negative vs V7 at final timestamps).
