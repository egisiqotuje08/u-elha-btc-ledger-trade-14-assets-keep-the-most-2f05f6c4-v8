# BTC Ledger — V8

[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/egisiqotuje08/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4-v8/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/egisiqotuje08/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4-v8/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

make.fun competition `u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4`
— juara 1 $30, total $50, paid 3 ($30/$14/$6). Entries close
11 Dec 2026 19:00 WIB; prizes decided by the hidden final replay
11–14 Dec 2026; result 5 Jan 2027.

- Dev/practice score: **1429528558583 pBTC** (live optimum, 52 trades,
  worst drawdown 5312 ppm) — identical to V6/V7.
- Causal final-window engine V8: volatility-capped exposure, guarded fast
  momentum exit, and partial drawdown de-risking. See STRATEGY.md and GATE.md.
- Gate vs V7 on 452 exact-ledger windows at true final-window timestamps:
  **310W/95T/47L** (BT 0.791), mean Δ +0.01019, worst Δ −0.0280.

Run: `node main.ts` — reads candle JSON lines on stdin, writes one
decision JSON per line on stdout.
