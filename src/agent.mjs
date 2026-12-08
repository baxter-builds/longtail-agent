// Agent interface: structured queries + MCP-style tool definitions.
// An AI agent asks in words; the engine answers with ranked, explained rows.

export const TOOLS = [
  {
    name: "find_longtail_tokens",
    description:
      "Find long-tail Solana tokens matching momentum, liquidity and size criteria. Returns ranked tokens with scores, risk flags and reasons.",
    inputSchema: {
      type: "object",
      properties: {
        minScore: { type: "number", description: "Minimum LongTail score 0-100" },
        maxMarketCapUsd: { type: "number", description: "Upper market-cap bound (long-tail ceiling)" },
        minTurnover: { type: "number", description: "Minimum 24h volume / market cap ratio" },
        minChange24h: { type: "number", description: "Minimum 24h price change %" },
        excludeRisk: {
          type: "array",
          items: { type: "string" },
          description: "Risk flags to exclude: microcap, illiquid, wash_volume_risk, extreme_move_24h, falling_knife",
        },
        limit: { type: "number", description: "Max results (default 10)" },
      },
    },
  },
  {
    name: "get_token_brief",
    description: "Full intelligence brief for one token: score components, momentum, liquidity, risk flags, reasons.",
    inputSchema: {
      type: "object",
      properties: { id: { type: "string", description: "CoinGecko coin id or symbol" } },
      required: ["id"],
    },
  },
  {
    name: "category_rotation",
    description: "Solana category rotation: which Solana sub-categories are gaining or losing market cap in 24h.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "market_brief",
    description: "One-paragraph market brief an agent can quote: breadth, top movers, rotation, top long-tail picks.",
    inputSchema: { type: "object", properties: {} },
  },
];

export function findTokens(snapshot, q = {}) {
  const {
    minScore = 0,
    maxMarketCapUsd = Infinity,
    minTurnover = 0,
    minChange24h = -Infinity,
    excludeRisk = [],
    limit = 10,
  } = q;
  return snapshot.longTail
    .filter(
      (t) =>
        t.score >= minScore &&
        t.marketCap <= maxMarketCapUsd &&
        t.turnover >= minTurnover &&
        t.change.h24 >= minChange24h &&
        !t.riskFlags.some((f) => excludeRisk.includes(f))
    )
    .slice(0, limit);
}

export function tokenBrief(snapshot, idOrSymbol) {
  const key = String(idOrSymbol).toLowerCase();
  const t =
    snapshot.longTail.find((x) => x.id === key || x.symbol.toLowerCase() === key) ||
    snapshot.majors.find((x) => x.id === key || x.symbol.toLowerCase() === key);
  if (!t) return null;
  return {
    ...t,
    brief:
      `${t.name} (${t.symbol}) scores ${t.score}/100 on the LongTail radar ` +
      `(momentum ${t.components.momentum}, liquidity ${t.components.liquidity}, ` +
      `size ${t.components.size}, alignment ${t.components.alignment}). ` +
      `Price $${fmtPrice(t.price)}, mcap $${fmtUsd(t.marketCap)}, 24h volume $${fmtUsd(t.volume24h)} ` +
      `(turnover ${(t.turnover * 100).toFixed(1)}%). ` +
      (t.reasons.length ? `Why it ranks: ${t.reasons.join("; ")}. ` : "") +
      (t.riskFlags.length ? `Risk flags: ${t.riskFlags.join(", ")}.` : "No risk flags."),
  };
}

export function marketBrief(snapshot) {
  const s = snapshot.stats;
  const top = snapshot.longTail.slice(0, 3);
  const rot = snapshot.rotation[0];
  return (
    `Solana long-tail brief (${snapshot.generated_at.slice(0, 16)}Z): ` +
    `${s.advancers24h} of ${s.universe} tracked Solana-ecosystem tokens are green on 24h; ` +
    `24h volume $${fmtUsd(s.totalVolume24h)}. ` +
    (rot ? `Strongest Solana category rotation: ${rot.name} ${rot.change24h >= 0 ? "+" : ""}${rot.change24h}% mcap 24h. ` : "") +
    `Top long-tail radar picks: ${top.map((t) => `${t.symbol} ${t.score}/100 (${t.reasons[0] || "balanced profile"})`).join(", ")}.`
  );
}

// Natural-language-ish query: keyword intent -> structured filters.
// Deliberately transparent: the response echoes the filters it applied.
export function parseQuery(text) {
  const q = {};
  const t = ` ${String(text).toLowerCase()} `;
  const applied = [];
  if (/rising|momentum|pumping|hot|gainer/.test(t)) { q.minChange24h = 3; applied.push("24h change ≥ +3%"); }
  if (/liquid|healthy liquidity|tradeable|tradable/.test(t)) { q.minTurnover = 0.03; applied.push("turnover ≥ 3%/day"); }
  if (/safe|low risk|conservative/.test(t)) {
    q.excludeRisk = ["microcap", "illiquid", "wash_volume_risk", "extreme_move_24h", "falling_knife"];
    q.minScore = 55; applied.push("exclude all risk flags, score ≥ 55");
  }
  if (/small|micro|early|under.?\$? ?(\d+)\s*m/.test(t)) {
    const m = t.match(/under.?\$? ?(\d+)\s*m/);
    q.maxMarketCapUsd = m ? Number(m[1]) * 1e6 : 1e8;
    applied.push(`mcap ≤ $${fmtUsd(q.maxMarketCapUsd)}`);
  }
  if (/top\s*(\d+)/.test(t)) { q.limit = Number(t.match(/top\s*(\d+)/)[1]); applied.push(`limit ${q.limit}`); }
  if (/best|top|strongest/.test(t) && q.minScore === undefined) { q.minScore = 50; applied.push("score ≥ 50"); }
  return { filters: q, applied };
}

export function answerQuery(snapshot, text) {
  const { filters, applied } = parseQuery(text);
  const results = findTokens(snapshot, filters);
  return {
    query: text,
    appliedFilters: applied.length ? applied : ["ranked by LongTail score"],
    count: results.length,
    results: results.map((t) => ({
      symbol: t.symbol, name: t.name, score: t.score,
      price: t.price, marketCap: t.marketCap, volume24h: t.volume24h,
      turnover: t.turnover, change: t.change,
      riskFlags: t.riskFlags, reasons: t.reasons,
    })),
    note: "Scores blend momentum, liquidity health, long-tail size and trend alignment. Not financial advice.",
  };
}

export const fmtUsd = (v) =>
  v >= 1e9 ? `${(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : `${Math.round(v)}`;
export const fmtPrice = (p) => (p >= 1 ? p.toFixed(2) : p >= 0.01 ? p.toFixed(4) : p.toPrecision(3));
