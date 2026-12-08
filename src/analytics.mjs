// Analytics engine: turns raw CoinGecko markets rows into a long-tail radar.
// Every score ships with human-readable reasons so an agent (or a judge)
// can see exactly why a token ranks where it does.

export const STABLE_SYMBOLS = new Set([
  "usdt", "usdc", "usds", "dai", "usde", "usd1", "fdusd", "tusd", "usdd",
  "pyusd", "usdg", "usd0", "usdx", "eusd", "usdc.e", "usdt.e",
]);

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const log10 = (v) => Math.log10(Math.max(v, 1e-9));

// Soft-normalize a percentage change into 0..1 (tanh squash, ±50% saturates).
const squashPct = (pct, scale = 25) =>
  0.5 + 0.5 * Math.tanh((pct ?? 0) / scale);

export function isStablecoin(t) {
  if (STABLE_SYMBOLS.has((t.symbol || "").toLowerCase())) return true;
  const p = t.current_price ?? 0;
  return p > 0.98 && p < 1.02 && Math.abs(t.price_change_percentage_24h ?? 0) < 0.5;
}

export function analyzeToken(t, ctx) {
  const mcap = t.market_cap ?? 0;
  const vol = t.total_volume ?? 0;
  const turnover = mcap > 0 ? vol / mcap : 0;
  const ch1h = t.price_change_percentage_1h_in_currency ?? 0;
  const ch24 = t.price_change_percentage_24h_in_currency ?? t.price_change_percentage_24h ?? 0;
  const ch7d = t.price_change_percentage_7d_in_currency ?? 0;
  const ch30 = t.price_change_percentage_30d_in_currency ?? 0;
  const stable = isStablecoin(t);

  // --- Momentum (0..40): 24h leads, 7d confirms, 1h breaks ties.
  const momentum =
    40 * (0.5 * squashPct(ch24) + 0.35 * squashPct(ch7d, 40) + 0.15 * squashPct(ch1h, 8));

  // --- Liquidity health (0..30): turnover sweet spot 0.02..0.6 of mcap/day.
  let liquidity;
  if (turnover <= 0) liquidity = 0;
  else if (turnover < 0.005) liquidity = 30 * (turnover / 0.005) * 0.35;
  else if (turnover <= 0.6) liquidity = 30 * (0.55 + 0.45 * Math.min(1, Math.log10(turnover / 0.005) / 2));
  else liquidity = 30 * clamp(1 - (turnover - 0.6) / 3, 0.35, 1);

  // --- Size sweet spot (0..15): long tail means room to run, not dust.
  // Bell curve peaking around $60M mcap.
  const sizeScore = mcap > 0
    ? 15 * Math.exp(-Math.pow(log10(mcap) - log10(6e7), 2) / (2 * 0.9 * 0.9))
    : 0;

  // --- Trend alignment (0..15): 1h, 24h, 7d, 30d pointing the same way.
  const signs = [ch1h, ch24, ch7d, ch30].map((v) => Math.sign(v));
  const pos = signs.filter((s) => s > 0).length;
  const alignment = 15 * (pos / 4) * (ch24 > 0 ? 1 : 0.55);

  const score = stable ? 0 : Math.round((momentum + liquidity + sizeScore + alignment) * 10) / 10;

  // --- Risk flags
  const flags = [];
  if (stable) flags.push("stablecoin");
  if (mcap > 0 && mcap < 5e6) flags.push("microcap");
  if (turnover > 0 && turnover < 0.005) flags.push("illiquid");
  if (turnover > 2) flags.push("wash_volume_risk");
  if (Math.abs(ch24) > 40) flags.push("extreme_move_24h");
  if (ch24 < -20 && ch7d < -30) flags.push("falling_knife");
  if (!t.image) flags.push("no_icon");

  // --- Reasons (the explanation layer agents quote back)
  const reasons = [];
  if (ch24 > 5) reasons.push(`24h momentum +${ch24.toFixed(1)}%`);
  if (ch7d > 15) reasons.push(`7d trend +${ch7d.toFixed(1)}%`);
  if (ch1h > 2) reasons.push(`1h acceleration +${ch1h.toFixed(1)}%`);
  if (turnover >= 0.05 && turnover <= 0.6)
    reasons.push(`healthy turnover ${(turnover * 100).toFixed(1)}% of mcap/day`);
  if (turnover > 0.6 && turnover <= 2)
    reasons.push(`very active turnover ${(turnover * 100).toFixed(0)}% of mcap/day`);
  if (pos >= 3 && ch24 > 0) reasons.push("all timeframes aligned up");
  if (mcap >= 1e7 && mcap <= 5e8) reasons.push("long-tail size with room to run");
  if (ctx?.trendingIds?.has(t.id)) reasons.push("on CoinGecko trending now");

  const longTail = !stable && (mcap > 0 && mcap < 5e8 || (t.market_cap_rank ?? 9999) > 100);

  return {
    id: t.id,
    symbol: (t.symbol || "").toUpperCase(),
    name: t.name,
    image: t.image || null,
    rank: t.market_cap_rank ?? null,
    price: t.current_price ?? null,
    marketCap: mcap,
    volume24h: vol,
    turnover: Math.round(turnover * 10000) / 10000,
    change: { h1: r2(ch1h), h24: r2(ch24), d7: r2(ch7d), d30: r2(ch30) },
    athChangePct: r2(t.ath_change_percentage ?? 0),
    score,
    components: {
      momentum: r1(momentum),
      liquidity: r1(liquidity),
      size: r1(sizeScore),
      alignment: r1(alignment),
    },
    longTail,
    stablecoin: stable,
    riskFlags: flags,
    reasons,
    sparkline: t.sparkline_in_7d?.price?.filter((_, i) => i % 6 === 0).map(r6) ?? [],
  };
}

const r1 = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round((v ?? 0) * 100) / 100;
const r6 = (v) => Math.round(v * 1e6) / 1e6;

export function buildRadar(markets, { trendingIds = new Set(), categories = [] } = {}) {
  const analyzed = markets.map((t) => analyzeToken(t, { trendingIds }));
  const longTail = analyzed
    .filter((t) => t.longTail && t.marketCap > 0)
    .sort((a, b) => b.score - a.score);
  const majors = analyzed
    .filter((t) => !t.longTail && !t.stablecoin)
    .sort((a, b) => b.marketCap - a.marketCap);

  const rotation = categories
    .filter((c) => /solana/i.test(`${c.name} ${c.id}`))
    .map((c) => ({
      name: c.name,
      marketCap: c.market_cap ?? 0,
      volume24h: c.volume_24h ?? 0,
      change24h: r2(c.market_cap_change_24h ?? 0),
      topCoins: (c.top_3_coins_id || []).slice(0, 3),
    }))
    .sort((a, b) => b.change24h - a.change24h);

  const stats = {
    universe: analyzed.length,
    longTailCount: longTail.length,
    advancers24h: analyzed.filter((t) => t.change.h24 > 0).length,
    decliners24h: analyzed.filter((t) => t.change.h24 < 0).length,
    totalVolume24h: analyzed.reduce((s, t) => s + t.volume24h, 0),
    medianTurnover: median(analyzed.map((t) => t.turnover).filter((v) => v > 0)),
  };

  return { longTail, majors, rotation, stats, analyzed };
}

function median(xs) {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return Math.round(s[Math.floor(s.length / 2)] * 10000) / 10000;
}
