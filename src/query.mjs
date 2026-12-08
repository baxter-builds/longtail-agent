// CLI agent query: node src/query.mjs "find long-tail solana tokens with rising volume and healthy liquidity"
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSnapshot } from "./pipeline.mjs";
import { answerQuery, fmtUsd, fmtPrice } from "./agent.mjs";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const snapPath = path.join(ROOT, "data", "snapshot.json");
const snapshot = existsSync(snapPath) ? JSON.parse(await readFile(snapPath, "utf8")) : await buildSnapshot();

const text = process.argv.slice(2).join(" ") || "best long-tail solana tokens";
const out = answerQuery(snapshot, text);
console.log(`Query: ${out.query}`);
console.log(`Filters: ${out.appliedFilters.join(" · ")}`);
console.log(`Results: ${out.count}\n`);
for (const [i, t] of out.results.entries()) {
  console.log(`${String(i + 1).padStart(2)}. ${t.symbol.padEnd(10)} score ${String(t.score).padStart(5)}  $${fmtPrice(t.price)}  mcap $${fmtUsd(t.marketCap)}  vol $${fmtUsd(t.volume24h)}  24h ${t.change.h24 >= 0 ? "+" : ""}${t.change.h24}%  7d ${t.change.d7 >= 0 ? "+" : ""}${t.change.d7}%`);
  if (t.reasons.length) console.log(`    why: ${t.reasons.join("; ")}`);
  if (t.riskFlags.length) console.log(`    risk: ${t.riskFlags.join(", ")}`);
}
console.log(`\n${out.note}`);
