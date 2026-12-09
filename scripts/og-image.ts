// Builds public/og-home.png, the 1200x630 link-preview image (Facebook, LinkedIn, X, iMessage) for the home page.
// Run: bun scripts/og-image.ts  (needs Playwright + Chromium). Re-run only if the headline or map changes.
// Evergreen on purpose: no figures, so the shared preview never goes stale or disagrees with the live page.
import { PARISH_PATHS, RIVER_PATH } from "../src/site/geodata.ts";
import { chromium } from "playwright";

const LOGO = `<svg width="34" height="34" viewBox="0 0 26 26"><path d="M3 15c2.5-3 5-3 7.5 0s5 3 7.5 0 3-2 5-2" stroke="#4a6782" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M3 9.5c2.5-3 5-3 7.5 0s5 3 7.5 0 3-2 5-2" stroke="#b5c3d0" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
const parishes = Object.values(PARISH_PATHS).map(d => `<path d="${d}" fill="#f3f1e6" stroke="#b9b5a6" stroke-width="1.6" stroke-linejoin="round"/>`).join("");
const map = `<svg viewBox="0 0 1000 726" width="560" height="407"><defs><clipPath id="c"><rect x="0" y="0" width="1000" height="726"/></clipPath></defs>${parishes}<path d="${RIVER_PATH}" clip-path="url(#c)" fill="none" stroke="#4a6782" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
<g font-family="Inter" font-size="22" fill="#6b6960"><text x="140" y="130" text-anchor="end">Baton Rouge</text><text x="640" y="205" text-anchor="middle">New Orleans</text><text x="760" y="690" text-anchor="end">Gulf</text></g></svg>`;

const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}html,body{margin:0}
body{width:1200px;height:630px;background:#fffff8;color:#111;font-family:"Bitstream Charter",Georgia,serif;-webkit-font-smoothing:antialiased;position:relative;overflow:hidden}
.brand{position:absolute;left:64px;top:52px;display:flex;align-items:center;gap:14px;font-variant:small-caps;letter-spacing:.05em;font-size:34px}
h1{position:absolute;left:64px;top:140px;width:600px;margin:0;font-weight:400;font-size:56px;line-height:1.12;letter-spacing:-.005em}
p{position:absolute;left:64px;top:372px;width:560px;margin:0;font-size:24px;line-height:1.45;color:#333}
.rule{position:absolute;left:64px;right:64px;bottom:76px;border-top:1.5px solid #111}
.foot{position:absolute;left:64px;right:64px;bottom:30px;display:flex;justify-content:space-between;font:21px Inter,sans-serif;color:#6b6960}
.foot b{color:#111;font-weight:500}
.map{position:absolute;right:28px;top:76px}
</style></head><body>
<div class="brand">${LOGO}<span>Louisiana River Watch</span></div>
<h1>What the government records show along the lower Mississippi</h1>
<p>Chemical release, incident and enforcement records for the eleven river parishes, Baton Rouge to the Gulf.</p>
<div class="map">${map}</div>
<div class="rule"></div>
<div class="foot"><span>Public records from EPA, LDEQ and the National Response Center</span><b>louisianariverwatch.com</b></div>
</body></html>`;

const browser = await chromium.launch();
const pg = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await pg.setContent(html, { waitUntil: "load" });
await pg.screenshot({ path: new URL("../public/og-home.png", import.meta.url).pathname });
await browser.close();
console.log("wrote public/og-home.png");
