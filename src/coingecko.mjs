// CoinGecko client: key-optional, cached, snapshot-fallback.
// Works with the free public API (no key, low rate) and upgrades cleanly
// when COINGECKO_API_KEY is set (Analyst plan key for hackathon builders).
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const CACHE_DIR = path.join(ROOT, "data", "cache");
const API_KEY = process.env.COINGECKO_API_KEY || "";
const BASE = API_KEY
  ? "https://pro-api.coingecko.com/api/v3"
  : "https://api.coingecko.com/api/v3";

async function cacheRead(name) {
  const p = path.join(CACHE_DIR, name);
  if (!existsSync(p)) return null;
  try {
    const raw = JSON.parse(await readFile(p, "utf8"));
    return raw;
  } catch {
    return null;
  }
}

async function cacheWrite(name, data) {
  await mkdir(CACHE_DIR, { recursive: true });
  await writeFile(
    path.join(CACHE_DIR, name),
    JSON.stringify({ fetched_at: new Date().toISOString(), data }, null, 1)
  );
}

// GET with: live fetch -> cache (maxAgeMin) -> bundled snapshot file fallback.
// The demo must never break because the API is rate-limited.
export async function cgGet(endpoint, { snapshotFile, maxAgeMin = 30 } = {}) {
  const cacheName = endpoint.replace(/[^a-z0-9]+/gi, "_") + ".json";
  const cached = await cacheRead(cacheName);
  if (cached && Date.now() - Date.parse(cached.fetched_at) < maxAgeMin * 60000) {
    return { data: cached.data, source: "cache", fetched_at: cached.fetched_at };
  }
  try {
    const headers = { "User-Agent": "LongTailAgent/1.0 (hackathon)" };
    if (API_KEY) headers["x-cg-pro-api-key"] = API_KEY;
    const res = await fetch(BASE + endpoint, { headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    await cacheWrite(cacheName, data);
    return { data, source: "live", fetched_at: new Date().toISOString() };
  } catch (err) {
    if (cached) return { data: cached.data, source: "stale-cache", fetched_at: cached.fetched_at };
    if (snapshotFile) {
      const p = path.join(ROOT, "data", snapshotFile);
      const data = JSON.parse(await readFile(p, "utf8"));
      return { data, source: "snapshot", fetched_at: null };
    }
    throw err;
  }
}

export const ENDPOINTS = {
  solanaMarkets: (page) =>
    `/coins/markets?vs_currency=usd&category=solana-ecosystem&order=market_cap_desc&per_page=250&page=${page}&price_change_percentage=1h,24h,7d,30d`,
  trending: "/search/trending",
  categories: "/coins/categories",
  global: "/global",
};
