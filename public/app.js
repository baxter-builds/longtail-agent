const $ = (s) => document.querySelector(s);
const fmtUsd = (v) => v >= 1e9 ? "$" + (v / 1e9).toFixed(2) + "B" : v >= 1e6 ? "$" + (v / 1e6).toFixed(1) + "M" : v >= 1e3 ? "$" + (v / 1e3).toFixed(1) + "K" : "$" + Math.round(v);
const fmtPrice = (p) => p >= 1 ? "$" + p.toFixed(2) : p >= 0.01 ? "$" + p.toFixed(4) : "$" + p.toPrecision(3);
const pct = (v) => `<span class="${v >= 0 ? "pos" : "neg"}">${v >= 0 ? "+" : ""}${v.toFixed(1)}%</span>`;

function spark(points, up) {
  if (!points || points.length < 2) return "";
  const w = 56, h = 22, min = Math.min(...points), max = Math.max(...points), rg = max - min || 1;
  const pts = points.map((p, i) => `${(i / (points.length - 1) * w).toFixed(1)},${(h - 2 - (p - min) / rg * (h - 4)).toFixed(1)}`).join(" ");
  return `<svg width="${w}" height="${h}"><polyline points="${pts}" fill="none" stroke="${up ? "#14f195" : "#ff5c7a"}" stroke-width="1.6"/></svg>`;
}

let SNAP = null;

async function load() {
  try { SNAP = await (await fetch("/api/snapshot")).json(); }
  catch { SNAP = await (await fetch("snapshot.json")).json(); }
  render();
}

function render() {
  const s = SNAP.stats;
  $("#headstats").innerHTML = [
    [s.universe, "tokens tracked"],
    [s.longTailCount, "long-tail"],
    [`${s.advancers24h}/${s.universe}`, "green 24h"],
    [fmtUsd(s.totalVolume24h), "volume 24h"],
  ].map(([v, l]) => `<div class="hstat"><b>${v}</b><span>${l}</span></div>`).join("");
  $("#genat").textContent = "· " + SNAP.generated_at.slice(0, 16).replace("T", " ") + "Z · " + SNAP.data_sources.join(", ");

  fetch("/api/brief").then(r => r.json()).then(d => { $("#brief").textContent = d.brief; }).catch(() => {
    const top = SNAP.longTail.slice(0, 3);
    $("#brief").textContent = `${s.advancers24h} of ${s.universe} Solana-ecosystem tokens green on 24h. Top long-tail picks: ${top.map(t => `${t.symbol} ${t.score}/100`).join(", ")}.`;
  });

  const tb = $("#radar tbody");
  tb.innerHTML = SNAP.longTail.slice(0, 25).map((t, i) => `
    <tr data-id="${t.id}">
      <td>${i + 1}</td>
      <td class="tok">${t.image ? `<img src="${t.image}" alt="" onerror="this.remove()">` : ""}<b>${t.symbol}</b><small>${t.name}</small></td>
      <td><div class="scorecell"><b>${t.score}</b><span class="bar"><i style="width:${t.score}%"></i></span></div></td>
      <td>${fmtPrice(t.price)}</td>
      <td>${pct(t.change.h1)}</td><td>${pct(t.change.h24)}</td><td>${pct(t.change.d7)}</td>
      <td>${fmtUsd(t.marketCap)}</td><td>${fmtUsd(t.volume24h)}</td>
      <td>${(t.turnover * 100).toFixed(1)}%</td>
      <td>${spark(t.sparkline, t.change.d7 >= 0)}</td>
      <td>${t.riskFlags.length ? t.riskFlags.map(f => `<span class="flag">${f.replaceAll("_", " ")}</span>`).join("") : `<span class="flag ok">clean</span>`}</td>
    </tr>`).join("");
  tb.querySelectorAll("tr").forEach(tr => tr.addEventListener("click", () => select(tr.dataset.id, tr)));
  if (SNAP.longTail[0]) select(SNAP.longTail[0].id, tb.querySelector("tr"));

  const maxAbs = Math.max(...SNAP.rotation.map(r => Math.abs(r.change24h)), 1);
  $("#rotation").innerHTML = SNAP.rotation.map(r => `
    <div class="rotrow"><span class="name">${r.name}</span>
      <span class="rotbar"><i style="left:${r.change24h >= 0 ? 50 : 50 - Math.abs(r.change24h) / maxAbs * 50}%;width:${Math.abs(r.change24h) / maxAbs * 50}%;background:${r.change24h >= 0 ? "#14f195" : "#ff5c7a"}"></i></span>
      <span class="${r.change24h >= 0 ? "pos" : "neg"}">${r.change24h >= 0 ? "+" : ""}${r.change24h}%</span>
    </div>`).join("") || `<p class="muted">No Solana categories in snapshot.</p>`;

  fetch("/api/tools").then(r => r.json()).then(d => {
    $("#tools").innerHTML = d.tools.map(t => `<div class="tool"><code>${t.name}</code><p>${t.description}</p></div>`).join("");
  }).catch(() => { $("#tools").innerHTML = `<p class="muted">Tool definitions at <code>GET /api/tools</code>.</p>`; });
}

function select(id, tr) {
  document.querySelectorAll("#radar tbody tr").forEach(x => x.classList.remove("sel"));
  if (tr) tr.classList.add("sel");
  const t = SNAP.longTail.find(x => x.id === id) || SNAP.majors.find(x => x.id === id);
  if (!t) return;
  const comp = (label, v, max) => `<span>${label}</span><span class="scorecell"><b>${v}</b><span class="bar"><i style="width:${v / max * 100}%"></i></span></span>`;
  $("#detail").innerHTML = `
    <div class="cardtitle">Token brief</div>
    <h3>${t.image ? `<img src="${t.image}" onerror="this.remove()" style="width:24px;height:24px;border-radius:50%;vertical-align:-5px;margin-right:6px">` : ""}${t.name} <span class="muted">${t.symbol} · rank #${t.rank ?? "—"}</span></h3>
    <div class="comp">
      ${comp("Momentum", t.components.momentum, 40)}
      ${comp("Liquidity", t.components.liquidity, 30)}
      ${comp("Size fit", t.components.size, 15)}
      ${comp("Alignment", t.components.alignment, 15)}
      <span><b>LongTail score</b></span><span class="scorecell"><b>${t.score}/100</b><span class="bar"><i style="width:${t.score}%"></i></span></span>
    </div>
    <div class="kv">
      <span>Price</span><b>${fmtPrice(t.price)}</b>
      <span>Market cap</span><b>${fmtUsd(t.marketCap)}</b>
      <span>Volume 24h</span><b>${fmtUsd(t.volume24h)}</b>
      <span>Turnover</span><b>${(t.turnover * 100).toFixed(1)}% of mcap/day</b>
      <span>Change</span><b>1h ${pct(t.change.h1)} · 24h ${pct(t.change.h24)} · 7d ${pct(t.change.d7)} · 30d ${pct(t.change.d30)}</b>
      <span>From ATH</span><b>${pct(t.athChangePct)}</b>
    </div>
    ${t.reasons.length ? `<ul class="reasons">${t.reasons.map(r => `<li>${r}</li>`).join("")}</ul>` : ""}
    <p>${t.riskFlags.length ? t.riskFlags.map(f => `<span class="flag">${f.replaceAll("_", " ")}</span>`).join("") : `<span class="flag ok">no risk flags</span>`}</p>
    <p class="muted" style="font-size:12px">Agent call: <code>GET /api/token/${t.id}</code></p>`;
}

async function ask(q) {
  const out = $("#qout");
  out.innerHTML = `<p class="muted">Asking…</p>`;
  try {
    const d = await (await fetch("/api/query?q=" + encodeURIComponent(q))).json();
    out.innerHTML = `<div class="filters">Filters applied: ${d.appliedFilters.join(" · ")} — ${d.count} results</div>` +
      d.results.map((t, i) => `<div class="qres"><b>${i + 1}. ${t.symbol}</b> score ${t.score} · ${fmtPrice(t.price)} · mcap ${fmtUsd(t.marketCap)} · 24h ${pct(t.change.h24)} · 7d ${pct(t.change.d7)}<br><span class="muted">${t.reasons.join("; ") || "balanced profile"}${t.riskFlags.length ? " · risk: " + t.riskFlags.join(", ") : ""}</span></div>`).join("") +
      `<p class="muted" style="font-size:12px">${d.note}</p>`;
  } catch {
    out.innerHTML = `<p class="muted">Query API unreachable in static mode — run <code>node src/server.mjs</code> for live agent queries.</p>`;
  }
}

document.querySelectorAll(".chips button").forEach(b => b.addEventListener("click", () => { $("#q").value = b.dataset.q; ask(b.dataset.q); }));
$("#ask").addEventListener("click", () => ask($("#q").value || "best long-tail tokens"));
$("#q").addEventListener("keydown", (e) => { if (e.key === "Enter") ask(e.target.value); });

load();
