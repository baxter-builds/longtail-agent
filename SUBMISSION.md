# Superteam Earn Submission Draft — Long Tail Hackathon

**Track:** AI Agents
**Team X:** @DRamahdani79071
**Deadline:** 2026-12-15 23:59 UTC

## Title
LongTail Agent — Solana long-tail token intelligence for AI agents

## One-liner
An agent-ready radar that turns CoinGecko's Solana-ecosystem data into ranked, explained long-tail token intelligence any AI agent can query in plain language.

## Description (paste-ready)

**The problem.** Solana's long tail — hundreds of ecosystem tokens below the majors — is where momentum starts, but the data is scattered across dashboards built for human eyeballs. AI agents managing portfolios, writing briefs, or hunting early moves have no clean, explainable feed for it.

**What we built.** LongTail Agent is a complete intelligence stack powered by the CoinGecko API:

1. **Pipeline** — ingests CoinGecko Solana-ecosystem markets (500 tokens), trending, and category data. Key-optional (free public API today, Analyst key via env), cached, with snapshot fallback so it never breaks on rate limits.
2. **Analytics engine** — every token gets a 0–100 LongTail score: momentum (1h/24h/7d), liquidity health (turnover sweet-spot model with illiquid/wash-volume penalties), long-tail size fit, and trend alignment — plus explicit risk flags (microcap, illiquid, extreme move, falling knife) and human-readable reasons for every rank.
3. **Agent interface** — natural-language queries ("find long-tail solana tokens with rising volume and healthy liquidity") map to transparent structured filters and return ranked, explained JSON. Ships MCP-style tool definitions: `find_longtail_tokens`, `get_token_brief`, `category_rotation`, `market_brief`.
4. **Dashboard** — live radar with score bars and sparklines, per-token briefs, Solana category rotation, and an agent query console. Runs offline from snapshot.

**Why AI Agents track.** This is infrastructure for agents: deterministic scoring, machine-readable schemas, outputs an agent can quote verbatim, graceful degradation. One endpoint replaces scraping five dashboards.

**Built during the hackathon window** (Dec 1–15, 2026), all original code, zero dependencies, Node ≥ 20.

## Links (fill at submission)
- GitHub repo: https://github.com/baxter-builds/longtail-agent
- Demo video (≤3 min): https://youtu.be/jnhQ3wJIjEQ
- Live demo (optional): <DEPLOYED_URL or "run locally: node src/server.mjs">
- Team X: https://x.com/DRamahdani79071

## How judges can verify in 60 seconds
```bash
git clone https://github.com/baxter-builds/longtail-agent && cd longtail-agent
node src/server.mjs
# open http://localhost:4173 — radar, briefs, query console
node src/query.mjs 'top 5 safest small tokens under $50m'
curl "http://localhost:4173/api/tools"
```

## Remaining steps before submit (owner: team)
1. Create Superteam Earn account (wallet login) + fill CoinGecko Analyst API key form.
2. Push this folder to a public GitHub repo; paste URL above.
3. Record the ≤3-minute demo video from docs/demo-script.md; paste URL.
4. Submit on Superteam Earn under AI Agents track before 2026-12-15 23:59 UTC.
