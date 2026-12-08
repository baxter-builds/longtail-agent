// Pipeline: assemble the radar snapshot the API and dashboard serve.
// Live CoinGecko when reachable, bundled snapshot otherwise — same shape.
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cgGet, ENDPOINTS } from "./coingecko.mjs";
import { buildRadar } from "./analytics.mjs";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

export async function buildSnapshot({ pages = 2, write = true } = {}) {
  const markets = [];
  const sources = [];
  for (let p = 1; p <= pages; p++) {
    const r = await cgGet(ENDPOINTS.solanaMarkets(p), {
      snapshotFile: p === 1 ? "markets-solana.json" : "markets-solana-p2.json",
    });
    markets.push(...r.data);
    sources.push(`markets p${p}:${r.source}`);
  }
  const trending = await cgGet(ENDPOINTS.trending, { snapshotFile: "trending.json" });
  const categories = await cgGet(ENDPOINTS.categories, { snapshotFile: "categories.json" });
  const global = await cgGet(ENDPOINTS.global, { snapshotFile: "global.json" });
  sources.push(`trending:${trending.source}`, `categories:${categories.source}`);

  const trendingIds = new Set((trending.data.coins || []).map((c) => c.item?.id).filter(Boolean));
  const radar = buildRadar(markets, { trendingIds, categories: categories.data });

  const snapshot = {
    product: "LongTail Agent",
    generated_at: new Date().toISOString(),
    data_sources: sources,
    universe: "CoinGecko category: solana-ecosystem",
    stats: radar.stats,
    rotation: radar.rotation,
    global: {
      totalMarketCapUsd: global.data?.data?.total_market_cap?.usd ?? null,
      btcDominance: global.data?.data?.market_cap_percentage?.btc ?? null,
      activeCryptos: global.data?.data?.active_cryptocurrencies ?? null,
    },
    longTail: radar.longTail,
    majors: radar.majors.slice(0, 25),
  };

  if (write) {
    await mkdir(path.join(ROOT, "data"), { recursive: true });
    await writeFile(path.join(ROOT, "data", "snapshot.json"), JSON.stringify(snapshot));
    // Static-hosting fallback: the dashboard can run from public/ alone.
    await writeFile(path.join(ROOT, "public", "snapshot.json"), JSON.stringify(snapshot));
  }
  return snapshot;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const s = await buildSnapshot();
  console.log(`snapshot: ${s.stats.universe} tokens, ${s.stats.longTailCount} long-tail, sources=${s.data_sources.join(", ")}`);
  console.log("top5:", s.longTail.slice(0, 5).map((t) => `${t.symbol}(${t.score})`).join(" "));
}
