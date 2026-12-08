# Demo Video Script — LongTail Agent (≤3 minutes)

Format: screen recording of the dashboard + terminal, voice-over (or captions).
Shots to reuse: `shots/1-dashboard.png`, `shots/2-token-brief.png`, `shots/3-agent-query.png`.

## 0:00–0:25 — Hook
"Everyone watches SOL and the top twenty. But Solana's momentum starts in the
long tail — hundreds of tokens nobody has a clean feed for. LongTail Agent is
that feed, built for AI agents, powered by CoinGecko."
*Screen: dashboard top, header stats (500 tokens, 453 long-tail).*

## 0:25–1:00 — The radar
"This radar ranks 453 long-tail Solana tokens with a 0–100 score: momentum,
liquidity health, size fit, trend alignment. Every rank explains itself —
FIGHT scores 91.7 because its 24h momentum, 7d trend and turnover all agree."
*Screen: radar table; click FIGHT → token brief with component bars and reasons.*

## 1:00–1:40 — Risk honesty
"We flag what dashboards hide: microcaps, illiquid tokens, wash-volume risk,
falling knives. Stablecoins are detected and excluded automatically."
*Screen: scroll radar showing risk flags; category rotation panel.*

## 1:40–2:30 — The agent interface (the point)
"Here's why this is an AI Agents product. An agent asks in plain language…"
*Screen: query console, click "Rising + liquid" → ranked explained results.*
"…and gets JSON it can quote, with the filters it applied shown openly.
Same engine in the terminal, and MCP-style tool definitions any agent
framework can plug into."
*Screen: terminal `node src/query.mjs 'top 5 safest small tokens under $50m'`;
brief flash of `GET /api/tools` JSON.*

## 2:30–3:00 — Close
"Zero dependencies, runs offline from snapshot, upgrades to the CoinGecko
Analyst key with one env var. LongTail Agent: the long tail, finally
machine-readable. Built for the Long Tail Hackathon by @DRamahdani79071."
*Screen: README architecture section / repo.*

## Recording checklist
- [ ] Fresh snapshot: `node src/pipeline.mjs` right before recording
- [ ] Server running: `node src/server.mjs`, browser at localhost:4173, 1440×1000
- [ ] Terminal ready with the two CLI commands pre-typed
- [ ] Keep total ≤ 3:00; export 1080p MP4; upload (YouTube unlisted / Loom) and paste URL into SUBMISSION.md
