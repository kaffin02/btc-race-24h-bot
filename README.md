# btc-race-24h-bot

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/kaffin02/btc-race-24h-bot/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/kaffin02/btc-race-24h-bot/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

Breakout trend rider for cbBTC: it buys a full-size position when the close breaks above the previous 120-bar high by 0.2% while the medium trend is up (SMA(60) above SMA(240)), then rides it with a 1% trailing stop from the highest close since entry and a 30-bar cooldown after each exit. Long only, at most one order per reply, deterministic. On the published dev window: +$24.72 net PnL (+2.47%), max drawdown 1.22%, 2 trades, 0 rejected.

## Run it

```sh
node main.ts
```

The bot speaks the `agent-fun/bars-replay/v1` protocol over stdin/stdout (one batch of 1-minute cbBTC bars in, exactly one reply per batch). To grade it locally against the dev window with the competition kit:

```sh
node <kit>/cli/makefun.mjs grade-local --kit <kit> --bot . --driver process --worktree
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=235vxdmc&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
