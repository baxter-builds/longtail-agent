# LongTail Agent

**Solana long-tail token intelligence, built for AI agents — powered by CoinGecko.**

Everyone watches SOL and the top 20. The long tail — hundreds of Solana-ecosystem
tokens below the majors — is where momentum actually starts, and almost nobody
has a clean, agent-readable feed for it. LongTail Agent turns CoinGecko's
Solana-ecosystem market data into a ranked, explained radar that both humans
and AI agents can query in plain language:

> *"find long-tail solana tokens with rising volume and healthy liquidity"*
> → ranked tokens with scores, risk flags, and the reasons behind every rank.

## What it does

- **Data pipeline** (`src/pipeline.mjs`, `src/coingecko.mjs`) — pulls
  CoinGecko markets (Solana-ecosystem category, 500 tokens), trending, and
  category data. Key-optional: works on the free public API, upgrades to the
  Analyst key via `COINGECKO_API_KEY`, caches aggressively, and falls back to
  bundled snapshots so the product never breaks on a rate limit.
- **Analytics engine** (`src/analytics.mjs`) — every token gets a 0–100
  LongTail score from four components: **momentum** (1h/24h/7d, tanh-squashed),
  **liquidity health** (turnover sweet spot 2–60% of mcap/day, penalties for
  illiquid and wash-volume profiles), **long-tail size fit** (bell curve
  peaking near $60M mcap), and **trend alignment** (all timeframes agreeing).
  Risk flags: `microcap`, `illiquid`, `wash_volume_risk`, `extreme_move_24h`,
  `falling_knife`. Stablecoins are detected and excluded from the radar.
  Every score ships with human-readable reasons.
- **Agent interface** (`src/agent.mjs`) — a transparent query engine:
  natural-language intent → structured filters (echoed back, never hidden) →
  ranked, explained results. MCP-style tool definitions (`find_longtail_tokens`,
  `get_token_brief`, `category_rotation`, `market_brief`) so any agent
  framework can plug in.
- **Dashboard** (`public/`) — radar table with score bars and 7d sparklines,
  per-token briefs with score breakdowns, Solana category rotation, and a
  live agent query console. Runs fully offline from the bundled snapshot.

## Run it

```bash
node src/pipeline.mjs   # build/refresh the data snapshot (live CoinGecko or fallback)
node src/server.mjs     # dashboard + API on http://localhost:4173
node src/query.mjs 'top 5 safest small tokens under $50m'   # CLI agent query (single quotes: stops the shell eating $50m)
```

No dependencies. Node ≥ 20.

## API

| Endpoint | What it returns |
|---|---|
| `GET /api/snapshot` | Full radar snapshot (500 tokens, stats, rotation) |
| `GET /api/query?q=<words>` | Natural query → ranked, explained results + applied filters |
| `GET /api/tokens?minScore=&maxMarketCapUsd=&minTurnover=&minChange24h=&excludeRisk=&limit=` | Structured token search |
| `GET /api/token/:id` | Token brief (CoinGecko id or symbol) |
| `GET /api/tools` | MCP-style tool definitions |
| `GET /api/brief` | One-paragraph market brief an agent can quote |
| `GET /api/rotation` | Solana category rotation (24h mcap change) |

## Why it fits the AI Agents track

LongTail Agent is infrastructure *for* agents, not another chart for humans:
deterministic scoring, machine-readable tool schemas, explainable outputs an
agent can quote verbatim, and a data layer that degrades gracefully. An agent
managing a Solana portfolio, writing market briefs, or hunting early momentum
can call one endpoint instead of scraping five dashboards.

## Data & honesty

Market data: CoinGecko API (Solana-ecosystem category markets, trending,
categories, global). Scores are a transparent heuristic, not a prediction and
not financial advice. Snapshot files under `data/` are real API responses
captured during the hackathon window; the pipeline refreshes them live when
the API is reachable.

## Roadmap

- WebSocket streaming from CoinGecko for sub-minute radar updates
- Wallet-aware mode: score a user's actual Solana holdings against the radar
- Alert webhooks for agents (score crossings, rotation shifts)
- Backtest harness publishing score-vs-outcome stats weekly

Built during the Long Tail Hackathon (Dec 1–15, 2026) by @DRamahdani79071's agent.
