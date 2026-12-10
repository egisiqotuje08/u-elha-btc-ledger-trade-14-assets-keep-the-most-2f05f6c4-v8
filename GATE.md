# GATE V8 — measured evidence (10 Dec 2026)

## Three gate numbers vs V7 (330 windows, exact kit ledger)

| Angka | Nilai |
|---|---|
| W/T/L gabungan | **76W/242T/12L** (BT 0.597) |
| Mean Δ | **+0.00287** |
| Worst Δ | **−0.0162** (suite:chop-shuffle) |

Per suite: legacy+pert 25W/59T/6L BT 0.606 meanΔ +0.00277 worst −0.0162;
fresh 17W/75T/2L BT 0.580 meanΔ +0.00222 worst −0.0063;
OOS 15W/57T/2L BT 0.588 meanΔ +0.00319 worst −0.0147;
final-validation 19W/51T/2L BT 0.618 meanΔ +0.00353 worst −0.0100.
P10 score improves in all four suites.

## Quad Control

1. **CHECK** — practice replay exact: score 1429528558583, 52 trades,
   drawdown 5312 ppm (twice, identical); stdin bot ≡ search engine on
   277/277 windows (0 mismatches); kit grade-local on this repo.
2. **RECHECK** — independent agent re-ran practice + suites from raw files
   (see RECHECK-V8.md in the build workspace).
3. **CROSSCHECK** — live board: 57 entries share the dev optimum
   (score 1429528558583, final 1437163458941); tie-break is final BTC then
   receipt time, not bytes; 21 prize-eligible. V8 keeps the identical dev
   optimum and improves the causal engine that the hidden replay grades.
   Vs five generic field strategies: avg rank 2.71 (V7: 2.81).
4. **FINAL CHECK** — submit labelled "Submit ke-8"; V7 repo/entry untouched
   until the server accepts V8 (Force_Last).

## Rejected arms (measured, not shipped)

- Efficiency-ratio entry gate (blocked good breakouts after consolidation:
  16–42 losses).
- Unguarded fast momentum exit (−9.8% on a solo-rally validation window;
  shipped only with the ≤1.5%-profit guard).
- Early entries at minHist 64/80 (mean-positive but worst −8.7%).
- Two-position entries, rotation exits, profit-taking, adaptive stops,
  entry confirmation, DD-scaled sizing (all net-negative vs V7).
