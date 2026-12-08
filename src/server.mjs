// LongTail Agent server: dashboard + JSON agent API, zero dependencies.
//   node src/server.mjs            -> http://localhost:4173
// API:
//   GET /api/snapshot              full radar snapshot
//   GET /api/query?q=<words>       natural query -> ranked, explained results
//   GET /api/tokens?minScore=&maxMarketCapUsd=&minTurnover=&minChange24h=&limit=
//   GET /api/token/:id             token brief (id or symbol)
//   GET /api/tools                 MCP-style tool definitions
//   GET /api/brief                 one-paragraph market brief
//   GET /api/rotation              Solana category rotation
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSnapshot } from "./pipeline.mjs";
import { TOOLS, findTokens, tokenBrief, marketBrief, answerQuery } from "./agent.mjs";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = process.env.PORT || 4173;

let snapshot = await loadSnapshot();
async function loadSnapshot() {
  const p = path.join(ROOT, "data", "snapshot.json");
  if (existsSync(p)) {
    try { return JSON.parse(await readFile(p, "utf8")); } catch { /* rebuild below */ }
  }
  return buildSnapshot();
}
// Refresh in background every 15 min; failures keep the last good snapshot.
setInterval(async () => { try { snapshot = await buildSnapshot(); } catch { /* keep */ } }, 15 * 60000);

const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const send = (code, body, type = "application/json") => {
    res.writeHead(code, { "content-type": type, "access-control-allow-origin": "*" });
    res.end(type === "application/json" ? JSON.stringify(body, null, 1) : body);
  };
  try {
    if (url.pathname === "/api/snapshot") return send(200, snapshot);
    if (url.pathname === "/api/tools") return send(200, { tools: TOOLS });
    if (url.pathname === "/api/brief") return send(200, { brief: marketBrief(snapshot), generated_at: snapshot.generated_at });
    if (url.pathname === "/api/rotation") return send(200, { rotation: snapshot.rotation });
    if (url.pathname === "/api/query") {
      const q = url.searchParams.get("q") || "best long-tail tokens";
      return send(200, answerQuery(snapshot, q));
    }
    if (url.pathname === "/api/tokens") {
      const num = (k, d) => (url.searchParams.get(k) ? Number(url.searchParams.get(k)) : d);
      const results = findTokens(snapshot, {
        minScore: num("minScore", 0),
        maxMarketCapUsd: num("maxMarketCapUsd", Infinity),
        minTurnover: num("minTurnover", 0),
        minChange24h: num("minChange24h", -Infinity),
        excludeRisk: (url.searchParams.get("excludeRisk") || "").split(",").filter(Boolean),
        limit: num("limit", 10),
      });
      return send(200, { count: results.length, results });
    }
    if (url.pathname.startsWith("/api/token/")) {
      const brief = tokenBrief(snapshot, decodeURIComponent(url.pathname.slice(11)));
      return brief ? send(200, brief) : send(404, { error: "token not in universe" });
    }
    // static dashboard
    const rel = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
    const file = path.join(ROOT, "public", rel);
    if (!file.startsWith(path.join(ROOT, "public")) || !existsSync(file)) return send(404, { error: "not found" });
    return send(200, await readFile(file), MIME[path.extname(file)] || "text/plain");
  } catch (err) {
    return send(500, { error: String(err.message || err) });
  }
}).listen(PORT, () => console.log(`LongTail Agent on http://localhost:${PORT}  (snapshot: ${snapshot.stats.universe} tokens, ${snapshot.generated_at})`));
