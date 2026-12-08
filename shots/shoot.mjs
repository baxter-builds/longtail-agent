// Dashboard screenshots + render verification (Playwright headless).
import { chromium } from "playwright";
import { statSync } from "node:fs";

const BASE = "http://127.0.0.1:4173";
const OUT = "/home/hatch/workspace/longtail/shots";

const browser = await chromium.launch({ args: ["--no-sandbox", "--disable-dev-shm-usage"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
page.on("pageerror", (e) => errors.push(String(e)));

await page.goto(BASE, { waitUntil: "networkidle", timeout: 60000 });
await page.waitForSelector("#radar tbody tr", { timeout: 30000 });
await page.waitForTimeout(1200);
const rows = await page.locator("#radar tbody tr").count();
const brief = await page.locator("#brief").innerText();
console.log(`rows=${rows} brief="${brief.slice(0, 90)}..."`);
await page.screenshot({ path: `${OUT}/1-dashboard.png` });
console.log(`shot 1-dashboard.png ${statSync(`${OUT}/1-dashboard.png`).size} bytes`);

// Token detail: click 3rd row
await page.locator("#radar tbody tr").nth(2).click();
await page.waitForTimeout(500);
const detail = await page.locator("#detail").innerText();
console.log(`detail="${detail.slice(0, 90).replace(/\n/g, " ")}..."`);
await page.screenshot({ path: `${OUT}/2-token-brief.png` });
console.log(`shot 2-token-brief.png ${statSync(`${OUT}/2-token-brief.png`).size} bytes`);

// Agent query console: preset chip
await page.locator(".chips button").first().click();
await page.waitForSelector(".qres", { timeout: 30000 });
await page.waitForTimeout(600);
const qcount = await page.locator(".qres").count();
console.log(`query results=${qcount}`);
await page.locator(".qout").scrollIntoViewIfNeeded();
await page.screenshot({ path: `${OUT}/3-agent-query.png` });
console.log(`shot 3-agent-query.png ${statSync(`${OUT}/3-agent-query.png`).size} bytes`);

console.log("console errors:", errors.length ? errors : "none");
await browser.close();
