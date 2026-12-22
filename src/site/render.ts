// HTML for the River Watch site. Every sentence on a record page is built from the record's own fields,
// attributed to its source. No adjectives of judgment, no characterizing intent (see project editorial standards).
import { esc, softCase, PARISH_LABEL, parishSlug, slugify, fmtDate, isoDate, fmtNum, fmtMoney, unitWord, statuteName, facilityPath, town, sitePath, bareName, facilityChemPath } from "./format.ts";
import type { FeedRow, Filters } from "./db.ts";
import { CHART_CSS, CHART_JS } from "./charts.ts";
import { CONTACT_CSS } from "./contact.ts";
import { whatIs, LABEL_TERM, term, EXPLAIN_CSS } from "./explain.ts";
import { MAP_CSS } from "./map.ts";
import { PAGE_SIZE, triTarget, siteIndexed } from "./db.ts";
import { PLACES, IN_LA, STATEWIDE } from "../scope.ts";

export const SITE = "Louisiana River Watch";
export const BASE = (Bun.env.SITE_URL || "https://louisianariverwatch.com").replace(/\/$/, "");
// INDEXING=on: whole site indexable. INDEXING=topics: only the topic pages (TOPIC_PATHS) and the record pages they feature.
// Anything else (default): noindex everywhere. Turn on only with Max's approval.
export const INDEXING = Bun.env.INDEXING === "on";
const GSV = Bun.env.GOOGLE_SITE_VERIFICATION || ""; // Search Console HTML-tag verification token
// Cloudflare Web Analytics site token (cookie-free, aggregate page-view counts). Unset = no beacon.
export const CF_BEACON = Bun.env.CF_BEACON_TOKEN || "";
// Owner opt-out: visiting any page with ?notrack=1 stores a flag in this browser's localStorage and the
// beacon is not loaded on that browser from then on (?notrack=0 undoes it). No cookie, nothing sent anywhere.
const BEACON_ATTR = JSON.stringify(JSON.stringify({ token: CF_BEACON })).replace(/</g, "\\u003c");
export const BEACON = CF_BEACON ? `<script>(()=>{const k='lrw_notrack';try{const p=new URLSearchParams(location.search).get('notrack');if(p==='1'||p==='0'){p==='1'?localStorage.setItem(k,'1'):localStorage.removeItem(k);const n=document.createElement('div');n.textContent=p==='1'?'Analytics off for this browser':'Analytics back on for this browser';n.style.cssText='position:fixed;bottom:12px;left:12px;z-index:9999;background:var(--dark);color:var(--field);padding:6px 10px;border-radius:4px;font:13px sans-serif';document.body.appendChild(n);setTimeout(()=>n.remove(),4000)}if(localStorage.getItem(k))return}catch(e){}const s=document.createElement('script');s.defer=true;s.src='https://static.cloudflareinsights.com/beacon.min.js';s.setAttribute('data-cf-beacon',${BEACON_ATTR});document.head.appendChild(s)})()</script>` : "";
export const INDEX_TOPICS = INDEXING || Bun.env.INDEXING === "topics";
export const TOPIC_PATHS = ["/dow-hahnville-1-4-dioxane", "/1-4-dioxane-louisiana-river-parishes"];
export const TOPIC_RECORD_PREFIXES = ["/records/tri/1324222834780"]; // Union Carbide St. Charles, 1,4-dioxane, TRI 2024
// Single-record pages (one TRI facility+chemical, one ECHO action, one NRC report) stay out of Google unless
// INDEX_RECORDS=on: after Google cut the site's search impressions by 95% on Dec 18, 2026, only the hub pages
// (home, topics, facilities, sites, parishes, chemicals, guides) are offered for indexing. Set INDEX_RECORDS=on to undo.
export const INDEX_RECORDS = Bun.env.INDEX_RECORDS === "on";
// /sites/{registryId}-{slug} pages below the index gate (db.siteIndexed) are treated like record pages: live, noindex,follow.
const gatedSite = (path: string) => { const m = path.match(/^\/sites\/(\d+)-/); return !!m && !siteIndexed(m[1]); };
export const isRecordPage = (path: string) => /^\/records\/(tri|echo|nrc)\//.test(path) || /^\/facilities\/[^/]+\/[^/]+$/.test(path) || gatedSite(path);
export const indexable = (path: string) => (INDEXING && (INDEX_RECORDS || !isRecordPage(path))) || (INDEX_TOPICS && (TOPIC_PATHS.includes(path) || TOPIC_RECORD_PREFIXES.some(x => path.startsWith(x))));
// Hidden record pages still pass links on to the hub pages they point at.
export const robotsFor = (path: string) => indexable(path) ? "index,follow,max-snippet:-1" : INDEXING && isRecordPage(path) ? "noindex,follow" : "noindex,nofollow";

export const SOURCE_LABEL: Record<string, string> = { tri: "EPA TRI", echo: "EPA ECHO", nrc: "NRC" };
const RECORD_TYPE: Record<string, string> = {
  tri: "Annual TRI report (facility-submitted, compiled by EPA)",
  echo: "Enforcement record",
  nrc: "Initial NRC report, not independently verified by Louisiana River Watch",
};

// ---------- URLs and headlines ----------
// A TRI form lives on its facility's page for that chemical (all years), at the row for its year.
export function recordPath(kind: string, rid: string, parts: (string | null | undefined)[]) {
  if (kind === "tri") { const t = triTarget(rid); if (t) return `${facilityChemPath(t.trifd, t.fac, t.chem)}#y${t.year}`; }
  const s = slugify(parts.filter(Boolean).join(" "));
  return `/records/${kind}/${encodeURIComponent(rid)}${s ? "-" + s : ""}`;
}
export function feedPath(r: FeedRow) {
  if (r.kind === "tri") return recordPath("tri", r.rid, [softCase(r.subject), r.a, r.e]);
  if (r.kind === "echo") return recordPath("echo", r.rid, [softCase(r.subject), r.a, isoDate(r.d)]);
  return recordPath("nrc", r.rid, [r.a, r.subject, isoDate(r.d)]);
}
const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const echoKindWord = (k: string | null) => (k === "formal" ? "formal enforcement action" : "notice");

export function headline(r: FeedRow): string {
  if (r.kind === "tri") {
    const n = r.b === null ? null : Number(r.b);
    return n === null
      ? `${softCase(r.subject)} filed a ${r.e} TRI report for ${r.a}`
      : `${softCase(r.subject)} reported ${fmtNum(n)} ${unitWord(r.c, n)} of ${r.a} released on site in ${r.e}`;
  }
  if (r.kind === "echo") return `ECHO lists ${r.a ? softCase(r.a) : "an " + echoKindWord(r.c)}${r.b ? ` (${r.b})` : ""} for ${softCase(r.subject)}, ${fmtDate(r.d)}`;
  const mat = r.b ? softCase(r.b.split("; ")[0]) + (r.b.includes("; ") ? " and other materials" : "") : null;
  const near = softCase(r.subject) || PARISH_LABEL(r.parish);
  if (mat) return `Report to the NRC involving ${mat} near ${near}, ${fmtDate(r.d)}`;
  const t = (r.a || "").toLowerCase();
  return `Report to the NRC of ${t ? (/^[aeiou]/.test(t) ? "an " : "a ") + t + " incident" : "an incident"} near ${near}, ${fmtDate(r.d)}`;
}

// ---------- layout ----------
const CSS = `/* Hallmark v2 | redesign of src/site | genre: editorial | theme: custom, the owner's Tufte paper-and-ink system (deal: manual) | job: look up a place, then read its records | signature: the Louisiana map of every reporting site, in the hero | material: real records only, no photographs, no invented figures */
/* critique: the old pages read as a well-set report with no face: eyebrow labels in tracked capitals, system serifs that change per device, the map below the fold, arrows and middle dots doing the work of layout. Now: ET Book throughout, the map opens the home page beside the ZIP box, sections are named by their headings alone, and every colour is a token. */
/* waive 46-pictures: the site's rule is public records only; the map and the charts are the pictures. */
@font-face{font-family:"ET Book";src:url(/fonts/et-book-roman-line-figures.woff) format("woff");font-weight:400;font-style:normal;font-display:swap}
@font-face{font-family:"ET Book";src:url(/fonts/et-book-display-italic-old-style-figures.woff) format("woff");font-weight:400;font-style:italic;font-display:swap}
@font-face{font-family:"ET Book";src:url(/fonts/et-book-bold-line-figures.woff) format("woff");font-weight:600 700;font-style:normal;font-display:swap}
:root{--ink:#111;--ink2:#333;--muted:#6b6960;--line:#dedbd0;--line-soft:#eeebe1;--rule:#111;--bg:#fffff8;--field:#fff;--field-line:#c9c6ba;
--link:#1f4b73;--link-line:rgba(31,75,115,.4);--data:#4a6782;--data-light:#b5c3d0;--tri:#2f5579;--echo:#7a5a17;--nrc:#2d6248;
--axis:#8a877d;--track:#ebe9e0;--dark:#2b2b2b;--bar-quiet:#a9a69c;--bar-none:#c8c6bd;--water:#8fb0cc;--land:#c9bd9b;--nrc-light:#a9c2b3;--echo-bar:#8a7550;--insp:#6f6c62;
--parish:#f4f2e8;--parish-on:#e6e2d2;--parish-hover:#ebe8da;--parish-off:#c9c5b8;--river:#9fb3c6;--shadow:rgba(0,0,0,.08);--focus:#1f4b73;
--serif:"ET Book","Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif;--sans:"Gill Sans","Gill Sans MT","Segoe UI",system-ui,-apple-system,Roboto,"Helvetica Neue",Arial,sans-serif}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%;overflow-x:clip}
body{margin:0;overflow-x:clip;font:19px/1.55 var(--serif);color:var(--ink);background:var(--bg);font-variant-numeric:lining-nums;-webkit-font-smoothing:antialiased}
input[type=checkbox],input[type=radio]{accent-color:var(--ink)}
a{color:var(--link);text-decoration-thickness:1px;text-underline-offset:2px;text-decoration-color:var(--link-line)}a:hover{text-decoration-color:currentColor}
:where(a,button,input,select,textarea,summary,label,[tabindex]):focus-visible{outline:2px solid var(--focus);outline-offset:2px;transition:none}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important;scroll-behavior:auto!important}}
.wrap{max-width:1120px;margin:0 auto;padding:0 32px}
p,ul,ol,.lead,.lede,.sub,.summary{max-width:42em}
header.top{border-bottom:1px solid var(--line);position:relative;z-index:5;background:var(--bg)}
header.top .wrap{display:flex;align-items:baseline;gap:28px;padding-top:18px;padding-bottom:12px}
.brand{display:flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;font-size:1.3rem;line-height:1;white-space:nowrap;align-self:center}.brand .w1{stroke:var(--data)}.brand .w2{stroke:var(--data-light)}.brand:hover{color:var(--ink)}
.brand svg{flex:none}
nav{display:flex;align-items:baseline;gap:2px 18px;flex-wrap:wrap;font-family:var(--sans);font-size:.88rem}
nav a{color:var(--muted);text-decoration:none;white-space:nowrap;padding:2px 0;border-bottom:1px solid transparent}nav a:hover{color:var(--ink)}nav a.on{color:var(--ink);border-bottom-color:var(--ink)}
nav a.navcta{color:var(--link)}nav a.navcta:hover{color:var(--ink)}
.report{margin:40px 0 0;padding:12px 0 0;border-top:1px solid var(--line);font-size:.92rem;color:var(--muted)}
.hero{padding:44px 0 8px}
.hero h1{font-size:clamp(2.2rem,4.2vw,3.3rem);line-height:1.06;font-weight:400;margin:0 0 16px;max-width:16em;overflow-wrap:break-word;min-width:0}.hero p{color:var(--ink2);font-size:1.25rem;line-height:1.45;max-width:30em;margin:0}
main{padding:24px 0 56px}
h1{font-size:2.35rem;line-height:1.12;font-weight:400;margin:.2em 0 .5em;overflow-wrap:break-word;min-width:0}
h2{font-size:1.75rem;line-height:1.2;font-weight:400;font-style:italic;margin:1.6em 0 .35em;overflow-wrap:break-word;min-width:0}h3{font-size:1.15rem;font-weight:400;font-style:italic;margin:0}
.panel>h2:first-child{margin-top:0}
.from{font:.9rem/1.4 var(--sans);color:var(--muted);margin:-.2em 0 .6em}
.lead,.lede{font-size:1.15rem;color:var(--ink2)}
.sub{color:var(--ink2);font-size:1.02rem;margin:0 0 18px}
.note{font-size:.88rem;color:var(--muted)}
.panel{padding:44px 0 10px;margin:0 0 22px;border-top:1px solid var(--line)}
article.panel{border-top:0;padding-top:0}
.split{display:grid;grid-template-columns:minmax(0,1fr) 230px;gap:36px;align-items:start}
.facts-side{display:flex;flex-direction:column;gap:16px;padding-top:4px;font-family:var(--sans)}
.facts-side .k{font-size:.8rem;color:var(--muted);line-height:1.35}.facts-side .v{font:1.5rem/1.2 var(--serif);font-variant-numeric:lining-nums tabular-nums}.facts-side .d{font-size:.8rem;color:var(--muted)}
.tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:36px;margin:8px 0 26px;padding:18px 0 0;border-top:1px solid var(--rule)}
.tile{text-decoration:none;color:var(--ink);display:block}a.tile:hover{color:var(--ink)}a.tile:hover .big{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:4px}
.tile .lbl{font:.85rem/1.4 var(--sans);color:var(--muted)}.tile .big{font-size:2.1rem;line-height:1.15;margin:8px 0 4px;display:flex;align-items:baseline;gap:12px;flex-wrap:wrap}.tile .sub{font:.8rem/1.4 var(--sans);color:var(--muted);margin:0}
.tile .big svg.spark{vertical-align:baseline}
.rlist{list-style:none;margin:8px 0 0;padding:0;max-width:none}
.rlist li{display:grid;grid-template-columns:0 minmax(0,1fr) 230px 90px;gap:18px;align-items:baseline;padding:9px 0;border-top:1px solid var(--line)}
.rlist li:first-child{border-top:0}.rlist .n{font-variant-numeric:tabular-nums}
.rlist .what a.c{text-decoration:none;color:var(--ink)}.rlist .what a.c:hover{color:var(--link);text-decoration:underline}.rlist .what .f{font:.82rem/1.45 var(--sans);color:var(--muted)}.rlist .what .f a{color:var(--muted)}
.rlist .num{text-align:right;font-family:var(--sans)}.rlist .num b{font:400 1.02rem var(--serif);font-variant-numeric:lining-nums tabular-nums;display:block}.rlist .num span{font-size:.76rem;color:var(--muted);display:block}
.rlist .sp{align-self:center}
.badges{display:flex;gap:4px 14px;flex-wrap:wrap;margin:.2em 0 .5em;font:.8rem var(--sans);color:var(--muted)}.badge{color:var(--muted);text-decoration:none;white-space:nowrap}a.badge:hover{color:var(--ink);text-decoration:underline}
.badge.tri,.badge.echo,.badge.nrc{font-weight:600}.badge.tri{color:var(--tri)}.badge.echo{color:var(--echo)}.badge.nrc{color:var(--nrc)}
form.filters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px 18px;align-items:end;padding:14px 0 16px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);font-family:var(--sans)}
form.filters label{display:flex;flex-direction:column;gap:3px;font-size:.78rem;color:var(--muted)}
form.filters select,form.filters input{font:inherit;font-size:.92rem;padding:6px 8px;border:1px solid var(--field-line);border-radius:2px;background:var(--field);color:var(--ink);width:100%}
form.filters label.q{grid-column:span 3}form.filters button{font:inherit;font-size:.92rem;padding:7px 14px;border:1px solid var(--ink);border-radius:2px;background:var(--ink);color:var(--bg);cursor:pointer}form.filters button:hover{background:var(--ink2)}
ul.feed{list-style:none;padding:0;margin:8px 0;max-width:none}ul.feed li{padding:11px 0;border-bottom:1px solid var(--line)}ul.feed li:last-child{border-bottom:0}
ul.feed a.h{text-decoration:none;color:var(--ink)}ul.feed a.h:hover{color:var(--link);text-decoration:underline}ul.feed .meta{font:.82rem var(--sans);color:var(--muted);margin-top:3px;display:flex;gap:4px 14px;align-items:baseline;flex-wrap:wrap}
.count{color:var(--muted);font:.85rem var(--sans);margin:14px 0 0}.pager{display:flex;gap:18px;margin-top:10px;font-family:var(--sans);font-size:.92rem}
.toggle{display:inline-flex;gap:18px;margin:4px 0 12px;font:.88rem var(--sans)}.toggle a{text-decoration:none;color:var(--muted);padding:2px 0;border-bottom:1px solid transparent}.toggle a.on{color:var(--ink);border-bottom-color:var(--ink)}
dl.facts{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:5px 24px;margin:0;max-width:46em}dl.facts dt{color:var(--muted);font:.85rem/1.9 var(--sans)}dl.facts dd{margin:0}
table{border-collapse:collapse;width:100%;font-size:.95rem;margin:.6em 0;border-top:1px solid var(--rule);border-bottom:1px solid var(--rule)}
th,td{text-align:left;padding:6px 12px 6px 0;vertical-align:baseline}th:last-child,td:last-child{padding-right:0}
thead th{font:.8rem/1.35 var(--sans);color:var(--muted);border-bottom:1px solid var(--rule);padding-top:8px;padding-bottom:6px;vertical-align:bottom}
tbody tr+tr td{border-top:1px solid var(--line-soft)}
td.n,th.n{text-align:right;font-variant-numeric:lining-nums tabular-nums}
.box{border-left:1px solid var(--muted);padding:0 0 0 16px;margin:14px 0;color:var(--ink2);font-size:.95rem;max-width:42em}.box p{margin:.5em 0}
.summary{font-size:1.12rem;color:var(--ink2)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:0 28px;border-top:1px solid var(--line)}.grid a{display:block;padding:9px 0;border-bottom:1px solid var(--line);text-decoration:none;color:var(--ink)}.grid a:hover{color:var(--link)}
.crumb{font:.82rem var(--sans);color:var(--muted);margin-bottom:6px}.crumb a{color:var(--muted)}
.where{font:.95rem/1.5 var(--sans);color:var(--ink2);margin:-.2em 0 .4em}.aka{margin:0 0 .8em}
.more{font-family:var(--sans);font-size:.92rem}
.cta{display:flex;gap:22px;flex-wrap:wrap;margin-top:14px}
footer{border-top:1px solid var(--line);color:var(--muted);font:.84rem/1.55 var(--sans);padding:26px 0 44px}footer a{color:var(--ink2)}footer .cols{display:grid;grid-template-columns:2fr 1fr;gap:36px}footer b{color:var(--ink);font-weight:600;display:block;margin-bottom:4px}footer ul{list-style:none;padding:0;margin:0}footer li{margin:0 0 3px}footer b.fsp{margin-top:14px}footer .indep{margin:12px 0 0}footer p{max-width:none}
ul.cols2{columns:2;column-gap:32px;padding-left:18px;margin:6px 0 0;max-width:none}ul.cols2 li{break-inside:avoid;margin:0 0 6px}@media (max-width:600px){ul.cols2{columns:1}}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:24px}.card{border-top:1px solid var(--line);padding:12px 0}
.card .who{font:.85rem var(--sans);color:var(--muted);margin-bottom:4px}.card .big{font-size:1.5rem}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:24px;margin:16px 0}
.navt,.navbtn{display:none}
.tw{overflow-x:auto;-webkit-overflow-scrolling:touch;margin:.6em 0}.tw table{margin:0}
@media (max-width:860px){.split{grid-template-columns:minmax(0,1fr);gap:16px}.facts-side{flex-direction:row;flex-wrap:wrap;gap:14px 30px}
 .tiles{gap:20px}.tile .big{font-size:1.7rem}.rlist li{grid-template-columns:0 minmax(0,1fr) 150px}.rlist .sp{display:none}form.filters{grid-template-columns:1fr 1fr}form.filters label.q{grid-column:span 2}footer .cols{grid-template-columns:1fr;gap:18px}
 header.top .wrap{justify-content:space-between;align-items:center;padding-top:12px;padding-bottom:12px}
 .navbtn{display:inline-flex;align-items:center;gap:8px;color:var(--ink);font:.9rem var(--sans);padding:5px 10px;border:1px solid var(--field-line);border-radius:2px;cursor:pointer;user-select:none;-webkit-tap-highlight-color:transparent}
 .navbtn i,.navbtn i:before,.navbtn i:after{display:block;width:14px;height:1.5px;background:var(--ink);position:relative;transition:transform .15s ease-out}.navbtn i:before,.navbtn i:after{content:"";position:absolute;left:0}.navbtn i:before{top:-4px}.navbtn i:after{top:4px}
 .navt:checked + .navbtn i{background:transparent}.navt:checked + .navbtn i:before{transform:translateY(4px) rotate(45deg)}.navt:checked + .navbtn i:after{transform:translateY(-4px) rotate(-45deg)}
 .navt:focus-visible + .navbtn{outline:2px solid var(--link);outline-offset:2px}
 nav{display:none;position:absolute;left:0;right:0;top:100%;background:var(--bg);flex-direction:column;align-items:stretch;gap:0;padding:4px 16px 12px;border-bottom:1px solid var(--line)}
 .navt:checked ~ nav{display:flex}nav a{font-size:1rem;padding:11px 0;border-bottom:1px solid var(--line)}nav a.on{border-bottom-color:var(--line);font-weight:600}nav a:last-child{border-bottom:0}}
@media (max-width:600px){body{font-size:17.5px}.wrap{padding:0 18px}.hero{padding:26px 0 0}.hero h1{font-size:2.05rem}.hero p{font-size:1.1rem}.panel{padding-top:30px}h1{font-size:1.8rem}h2{font-size:1.45rem}
 .lead,.lede,.summary{font-size:1.04rem}
 dl.facts{grid-template-columns:1fr;gap:0}dl.facts dt{margin-top:8px;line-height:1.5}dl.facts dd{overflow-wrap:anywhere}
 .rlist li{grid-template-columns:0 minmax(0,1fr);gap:2px 0;align-items:start}.rlist .num{grid-column:2;text-align:left;display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}.rlist .num b,.rlist .num span{display:inline}.rlist .sp{display:block;grid-column:2}
 form.filters{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}form.filters label.q,form.filters button{grid-column:span 2}form.filters select,form.filters input{font-size:16px;padding:9px}form.filters button{padding:11px 16px}
 .tiles{grid-template-columns:minmax(0,1fr);gap:18px}.tile .big{font-size:1.75rem}
 .facts-side .v{font-size:1.3rem}
 th,td{padding:6px 10px 6px 0}table{font-size:.88rem}.tw td:first-child{white-space:nowrap}
 .panel>ul.feed:first-child{margin-top:0}.panel>ul.feed:first-child li:first-child{padding-top:0}
 form.contact input,form.contact select,form.contact textarea{font-size:16px}
 .cards,.grid,.stats{grid-template-columns:minmax(0,1fr)}
 main,footer{overflow-wrap:break-word}ul.feed a.h{overflow-wrap:anywhere}.badge{white-space:normal}
 footer{padding:22px 0 36px}}
@media (max-width:380px){.brand{font-size:1rem}.navbtn b{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}}
`;

const LOGO = `<svg width="22" height="22" viewBox="0 0 26 26" aria-hidden="true"><path d="M3 15c2.5-3 5-3 7.5 0s5 3 7.5 0 3-2 5-2" stroke="#4a6782" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M3 9.5c2.5-3 5-3 7.5 0s5 3 7.5 0 3-2 5-2" stroke="#b5c3d0" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
// Header copy of the logo: strokes come from tokens (the favicon above keeps literal colours; a data: URI cannot read CSS).
const LOGO_INLINE = `<svg width="24" height="24" viewBox="0 0 26 26" aria-hidden="true"><path class="w1" d="M3 15c2.5-3 5-3 7.5 0s5 3 7.5 0 3-2 5-2" stroke-width="2" fill="none" stroke-linecap="round"/><path class="w2" d="M3 9.5c2.5-3 5-3 7.5 0s5 3 7.5 0 3-2 5-2" stroke-width="2" fill="none" stroke-linecap="round"/></svg>`;
const NAV: [string, string][] = [["/", "Home"], ["/near", "Near me"], ["/parishes", "Parishes"], ["/facilities", "Facilities"], ["/chemicals", "Chemicals"], ["/reports", "Reports"], ["/records", "All records"], ["/about", "About"], ["/contact", "Contact"]];

const SITE_LD = [{ "@context": "https://schema.org", "@type": "WebSite", name: SITE, url: BASE + "/", description: `Public government records on reported chemical releases, incident reports and enforcement ${PLACES}.`, inLanguage: "en-US" },
  { "@context": "https://schema.org", "@type": "Organization", name: SITE, url: BASE + "/", email: "contact@louisianariverwatch.com", contactPoint: { "@type": "ContactPoint", contactType: "corrections", email: "contact@louisianariverwatch.com", url: BASE + "/contact" } }];
// Tables scroll sideways inside their own box on narrow screens instead of widening the page.
const wrapTables = (h: string) => h.replace(/<table\b/g, `<div class="tw"><table`).replace(/<\/table>/g, "</table></div>");
// Shorten at a word boundary for <title> (search results cut titles near 60 characters).
export function clip(s: string, n: number) { if (s.length <= n) return s; const c = s.slice(0, Math.max(1, n - 1)); const i = c.lastIndexOf(" "); return (i > n * 0.6 ? c.slice(0, i) : c).replace(/[\s,:;(\-]+$/, "") + "…"; }
const TITLE_MAX = 60;
// <title>: the page title plus the site name when it fits; else the title alone; else the page's own short title.
function docTitle(o: { title: string; path: string; fullTitle?: boolean; shortTitle?: string }) {
  if (o.path === "/" || o.fullTitle) return o.title.length <= TITLE_MAX || !o.shortTitle ? o.title : o.shortTitle;
  const full = `${o.title} | ${SITE}`;
  if (full.length <= TITLE_MAX) return full;
  if (o.title.length <= TITLE_MAX || !o.shortTitle) return o.title;
  return o.shortTitle;
}
// Short <title> for a record page. Neutral wording only: facility, item, date, figure as reported.
// The facility's name is what people search, so shorter forms drop the figure or the legal suffix before cutting the name.
export function recordTitle(r: FeedRow, twn = ""): string {
  const fit = (head: string, tail: string) => clip(head, Math.max(18, TITLE_MAX - tail.length)) + tail;
  const first = (xs: string[]) => xs.find(x => x.length <= TITLE_MAX);
  const name = softCase(r.subject), bare = bareName(name);
  if (r.kind === "tri") { // chemical and year first (one page per chemical and year), then the facility and town, then the figure
    const n = r.b === null ? null : Number(r.b);
    const unit = /gram/i.test(r.c || "") ? "g" : /pound/i.test(r.c || "") || !r.c ? "lb" : unitWord(r.c, n ?? 0);
    const fig = n === null ? "TRI form filed" : `${fmtNum(n)} ${unit} reported`;
    const at = twn && !bare.toLowerCase().includes(twn.toLowerCase()) ? ` (${twn})` : "";
    return first([`${r.a}, ${r.e}: ${fig} by ${name}`, `${r.a}, ${r.e}: ${fig} by ${bare}${at}`, `${r.a}, ${r.e}: ${fig} by ${bare}`, `${r.a}, ${r.e}: ${bare}${at}`, `${r.a}, ${r.e}: ${bare}`])
      ?? clip(`${r.a}, ${r.e}: ${bare}`, TITLE_MAX);
  }

  if (r.kind === "echo") {
    const date = fmtDate(r.d), what = r.a ? softCase(r.a) : echoKindWord(r.c);
    return first([`${name}: ${what}, ${date}`, `${bare}: ${what}, ${date}`, `${bare}: ${cap(echoKindWord(r.c))}, ${date}`]) ?? fit(bare, `: ${cap(echoKindWord(r.c))}, ${date}`);
  }
  const near = softCase(r.subject) || PARISH_LABEL(r.parish);
  return clip(`NRC report near ${near}, ${fmtDate(r.d)}`, TITLE_MAX);
}
export function page(o: { title: string; description?: string; path: string; body: string; jsonld?: object | object[]; fullTitle?: boolean; hero?: string; shortTitle?: string }) {
  const robots = robotsFor(o.path);
  const on = (h: string) => (h === "/" ? o.path === "/" : o.path === h || o.path.startsWith(h + "/") || (h === "/reports" && TOPIC_PATHS.includes(o.path)));
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(docTitle(o))}</title>
<meta name="robots" content="${robots}">${o.description ? `<meta name="description" content="${esc(o.description)}">` : ""}
<link rel="canonical" href="${esc(BASE + o.path)}">${GSV ? `<meta name="google-site-verification" content="${esc(GSV)}">` : ""}<meta name="theme-color" content="#fffff8">
<link rel="preload" href="/fonts/et-book-roman-line-figures.woff" as="font" type="font/woff" crossorigin>
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(LOGO.replace('aria-hidden="true"', 'xmlns="http://www.w3.org/2000/svg"'))}">
<meta property="og:title" content="${esc(o.title)}"><meta property="og:site_name" content="${SITE}"><meta property="og:type" content="${o.path === "/" ? "website" : "article"}"><meta property="og:url" content="${esc(BASE + o.path)}"><meta property="og:locale" content="en_US"><meta property="og:image" content="${BASE}/og-home.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Louisiana River Watch: what the government records show along the lower Mississippi. Map of the eleven river parishes from Baton Rouge to the Gulf."><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="${BASE}/og-home.png"><meta name="twitter:title" content="${esc(o.title)}">${o.description ? `<meta name="twitter:description" content="${esc(o.description)}">` : ""}${o.description ? `<meta property="og:description" content="${esc(o.description)}">` : ""}
${[...(o.path === "/" ? [SITE_LD] : []), ...(Array.isArray(o.jsonld) ? o.jsonld : o.jsonld ? [o.jsonld] : [])].map(j => `<script type="application/ld+json">${JSON.stringify(j).replace(/</g, "\\u003c")}</script>`).join("")}
<style>${CSS}${CHART_CSS}${CONTACT_CSS}${EXPLAIN_CSS}${MAP_CSS}</style></head><body>
<header class="top"><div class="wrap"><a class="brand" href="/">${LOGO_INLINE}<span>${SITE}</span></a>
<input type="checkbox" id="navt" class="navt" aria-label="Show menu"><label for="navt" class="navbtn" aria-hidden="true"><i></i><b>Menu</b></label>
<nav aria-label="Main">${NAV.map(([h, l]) => `<a href="${h}" class="${h === "/contact" ? "navcta" : ""}${on(h) ? " on" : ""}"${on(h) ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav></div></header>
${o.hero ? `<section class="hero"><div class="wrap">${o.hero}</div></section>` : ""}
<main><div class="wrap">${wrapTables(/class="(panel|grid|tiles)/.test(o.body) ? o.body : `<article class="panel">${o.body}</article>`)}${o.path === "/contact" ? "" : `<p class="report">See an error or have a question about this page? <a href="/contact?page=${encodeURIComponent(o.path)}">Contact us</a>, or email <a href="mailto:contact@louisianariverwatch.com">contact@louisianariverwatch.com</a>.</p>`}</div></main>
<footer><div class="wrap cols"><div><b>${SITE}</b>Public government records on reported chemical releases, incident reports and enforcement ${IN_LA}, shown as the sources list them. Every record links to its source. TRI figures are submitted by the facilities and compiled by EPA; NRC entries are initial reports and are not verified; an ECHO listing is an agency action, not a court finding. Information is provided as is and may contain errors; check the linked source before relying on it. Appearing on this site does not mean any company or person did anything wrong.<p class="indep">Louisiana River Watch is an independent informational project. It is not a government agency and is not affiliated with, sponsored by, or endorsed by the U.S. EPA, the U.S. Coast Guard, the Louisiana Department of Environmental Quality, or any other government entity.</p></div>
<div><b>Sources</b><ul><li>EPA Toxics Release Inventory</li><li>EPA ECHO</li><li>National Response Center</li></ul><b class="fsp">This site</b><ul><li><a href="/about">How this site works</a></li><li><a href="/numbers">The numbers in detail</a></li><li><a href="/glossary">Glossary</a></li><li><a href="/filters">Water and air filters</a></li><li><a href="/contact">Report an error</a></li></ul></div></div></footer>${CHART_JS}${BEACON}
</body></html>`;
}

const badges = (kind: string, parish: string | null, extra: string[] = []) =>
  `<div class="badges"><span class="badge ${kind}">${SOURCE_LABEL[kind]}</span><span class="badge">${esc(RECORD_TYPE[kind])}</span>${parish ? `<a class="badge" href="/parishes/${parishSlug(parish)}">${esc(PARISH_LABEL(parish))}</a>` : ""}${extra.map(e => `<span class="badge">${esc(e)}</span>`).join("")}</div>`;

// ---------- feed ----------
export function feedList(rows: FeedRow[]) {
  if (!rows.length) return `<p>No records match these filters.</p>`;
  return `<ul class="feed">${rows.map(r => `<li><a class="h" href="${esc(feedPath(r))}">${esc(headline(r))}</a>
    <div class="meta"><span class="badge ${r.kind}">${SOURCE_LABEL[r.kind]}</span><span>${r.kind === "tri" ? `Reporting year ${esc(r.e)}` : fmtDate(r.d)}</span><span>${esc(PARISH_LABEL(r.parish))}</span>${r.kind === "tri" ? "<span>Facility-reported</span>" : r.kind === "nrc" ? "<span>Initial report, not verified</span>" : ""}${r.kind === "echo" && r.c === "formal" && Number(r.e) > 0 ? `<span>Penalty listed: ${fmtMoney(r.e)}</span>` : ""}</div></li>`).join("")}</ul>`;
}

export function notableToggle(f: Filters, basePath: string) {
  const u = new URLSearchParams(); if (f.source) u.set("source", f.source); if (f.parish && basePath === "/records") u.set("parish", parishSlug(f.parish));
  if (f.year) u.set("year", String(f.year)); if (f.water) u.set("water", f.water); if (f.q) u.set("q", f.q);
  const all = u.toString(); u.set("notable", "1"); const nb = u.toString();
  return `<div class="toggle"><a href="${esc(basePath + "?" + nb)}" class="${f.notable ? "on" : ""}">Above size thresholds</a><a href="${esc(basePath + (all ? "?" + all : ""))}" class="${f.notable ? "" : "on"}">Everything</a></div>`;
}
export function filtersForm(f: Filters, parishes: string[], bodies: { name: string; n: number }[], action = "/records") {
  const opt = (v: string, label: string, cur: string | undefined) => `<option value="${esc(v)}"${cur === v ? " selected" : ""}>${esc(label)}</option>`;
  const yearNow = new Date().getUTCFullYear();
  const years = Array.from({ length: yearNow - 2019 }, (_, i) => String(yearNow - i));
  return `<form class="filters" method="get" action="${esc(action)}">
  <label>Source<select name="source">${opt("", "All sources", f.source || "")}${opt("tri", "EPA TRI (annual facility reports)", f.source)}${opt("echo", "EPA ECHO (enforcement)", f.source)}${opt("nrc", "NRC (initial incident reports)", f.source)}</select></label>
  ${action === "/records" ? `<label>Parish<select name="parish">${opt("", "All parishes covered", f.parish || "")}${parishes.map(p => opt(parishSlug(p), PARISH_LABEL(p), f.parish ? parishSlug(f.parish) : "")).join("")}</select></label>` : ""}
  <label>Year<select name="year">${opt("", "All years", f.year ? "" : "")}${years.map(y => opt(y, y, f.year ? String(f.year) : "")).join("")}</select></label>
  <label>Water<select name="water">${opt("", "All records", f.water || "")}${opt("any", "Released to / reached water", f.water)}${bodies.map(b => opt(b.name, softCase(b.name) + " (NRC)", f.water)).join("")}</select></label>
  <label class="q">Facility, chemical or place<input type="search" name="q" value="${esc(f.q || "")}" placeholder="e.g. Union Carbide, benzene"></label>
  ${f.notable ? `<input type="hidden" name="notable" value="1">` : ""}<button type="submit">Show records</button></form>
  <p class="note">"Released to / reached water" shows TRI forms with a reported water release and NRC reports where the caller said material reached water. Named bodies of water come from NRC reports only.</p>`;
}

export function pager(f: Filters, total: number, basePath: string) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const qs = (pg: number) => {
    const u = new URLSearchParams();
    if (f.source) u.set("source", f.source); if (f.parish && basePath === "/records") u.set("parish", parishSlug(f.parish)); if (f.year) u.set("year", String(f.year));
    if (f.water) u.set("water", f.water); if (f.notable) u.set("notable", "1"); if (f.q) u.set("q", f.q); if (pg > 1) u.set("page", String(pg));
    const s = u.toString(); return basePath + (s ? "?" + s : "");
  };
  return `<p class="count">${total.toLocaleString("en-US")} records, page ${f.page} of ${pages}</p><div class="pager">
    ${f.page > 1 ? `<a href="${esc(qs(f.page - 1))}">Newer records</a>` : ""}${f.page < pages ? `<a href="${esc(qs(f.page + 1))}">Older records</a>` : ""}</div>`;
}

// ---------- record pages ----------
const qty = (n: any, u: string | null) => (n === null || n === undefined ? "not reported" : `${fmtNum(n)} ${unitWord(u, Number(n))}`);
const facts = (rows: [string, string][]) => `<dl class="facts">${rows.map(([k, v]) => `<dt>${LABEL_TERM[k] ? term(LABEL_TERM[k], k) : esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>`;
const sources = (items: { href: string; label: string; note?: string }[]) =>
  `<ul>${items.map(i => `<li><a href="${esc(i.href)}" rel="nofollow">${esc(i.label)}</a>${i.note ? ` <span class="note">${esc(i.note)}</span>` : ""}</li>`).join("")}</ul>`;
// Record pages sit under their facility: Facilities › facility › record (visible crumb and BreadcrumbList).
const crumb = (fac: string, href: string) => `<div class="crumb"><a href="/facilities">Facilities</a> › <a href="${esc(href)}">${esc(fac)}</a></div>`;
const crumbLd = (fac: string, href: string, name: string, url: string) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
  { "@type": "ListItem", position: 1, name: "Facilities", item: BASE + "/facilities" }, { "@type": "ListItem", position: 2, name: fac, item: BASE + href },
  { "@type": "ListItem", position: 3, name, item: BASE + url }] });
// Record pages without a facility page sit under their parish: Parishes › parish › record.
// An ECHO record of a place with its own site page sits one level lower: Parishes › parish › site › record.
const parishCrumb = (parish: string, site?: [string, string]) => `<div class="crumb"><a href="/parishes">Parishes</a> › <a href="/parishes/${parishSlug(parish)}">${esc(PARISH_LABEL(parish))}</a>${site ? ` › <a href="${esc(site[1])}">${esc(site[0])}</a>` : ""}</div>`;
const parishCrumbLd = (parish: string, name: string, url: string, site?: [string, string]) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
  { "@type": "ListItem", position: 1, name: "Parishes", item: BASE + "/parishes" }, { "@type": "ListItem", position: 2, name: PARISH_LABEL(parish), item: `${BASE}/parishes/${parishSlug(parish)}` },
  ...(site ? [{ "@type": "ListItem", position: 3, name: site[0], item: BASE + site[1] }] : []),
  { "@type": "ListItem", position: site ? 4 : 3, name, item: BASE + url }] });
// One government record as a Dataset: when it covers (temporalCoverage, not a publish date), where, and the source dataset it comes from.
const EPA = { "@type": "GovernmentOrganization", name: "U.S. Environmental Protection Agency", url: "https://www.epa.gov/" };
export const SRC: Record<"tri" | "echo" | "nrc", object> = {
  tri: { "@type": "Dataset", name: "EPA Toxics Release Inventory (TRI) Basic Data Files", url: "https://www.epa.gov/toxics-release-inventory-tri-program/tri-basic-data-files-calendar-years-1987-present", publisher: EPA },
  echo: { "@type": "Dataset", name: "EPA Enforcement and Compliance History Online (ECHO)", url: "https://echo.epa.gov/", publisher: EPA },
  nrc: { "@type": "Dataset", name: "National Response Center incident data", url: "https://nrc.uscg.mil/", publisher: { "@type": "GovernmentOrganization", name: "National Response Center (U.S. Coast Guard)" } },
};
const ld = (o: { kind: "tri" | "echo" | "nrc"; name: string; when: string; desc: string; url: string; place?: { name: string; town?: string; parish?: string | null; lat?: any; lon?: any }; vars: string[]; keywords?: (string | null | undefined)[] }) => ({
  "@context": "https://schema.org", "@type": "Dataset", name: o.name, description: o.desc, url: BASE + o.url, isAccessibleForFree: true, inLanguage: "en-US",
  ...(o.when ? { temporalCoverage: o.when } : {}),
  ...(o.place ? { spatialCoverage: { "@type": "Place", name: o.place.name,
    address: { "@type": "PostalAddress", ...(o.place.town ? { addressLocality: o.place.town } : {}), addressRegion: "LA", addressCountry: "US" },
    ...(o.place.parish ? { containedInPlace: { "@type": "AdministrativeArea", name: `${PARISH_LABEL(o.place.parish)}, Louisiana` } } : {}),
    ...(o.place.lat && o.place.lon && Number(o.place.lat) ? { geo: { "@type": "GeoCoordinates", latitude: Number(Number(o.place.lat).toFixed(4)), longitude: Number(Number(o.place.lon).toFixed(4)) } } : {}) } } : {}),
  variableMeasured: o.vars, ...(o.keywords ? { keywords: o.keywords.filter(Boolean) } : {}),
  isBasedOn: SRC[o.kind], creator: { "@type": "Organization", name: SITE, url: BASE + "/" } });


// "About this data" block on every record page: who created the record, its reporting status, and when this site last loaded it.
export type Loaded = Record<string, string | Date | null | undefined>;
const PROV: Record<string, [string, string][]> = {
  tri: [["Source agency", "U.S. Environmental Protection Agency (EPA)"], ["Dataset", `Toxics Release Inventory, <a href="https://www.epa.gov/toxics-release-inventory-tri-program/tri-basic-data-files-calendar-years-1987-present" rel="nofollow">TRI Basic Data Files</a> for Louisiana`],
    ["Reporting status", "Submitted and certified by the facility; compiled and published by EPA. Not a measurement taken by EPA."]],
  echo: [["Source agency", "U.S. Environmental Protection Agency (EPA)"], ["Dataset", `<a href="https://echo.epa.gov/" rel="nofollow">Enforcement and Compliance History Online (ECHO)</a>, which combines EPA and state compliance and enforcement data`],
    ["Reporting status", "Agency action as recorded in ECHO. Not a final legal determination unless the underlying record establishes one."]],
  nrc: [["Source agency", "National Response Center, operated by the U.S. Coast Guard"], ["Dataset", `<a href="https://nrc.uscg.mil/" rel="nofollow">NRC annual incident data</a>`],
    ["Reporting status", "Initial report received by the NRC and forwarded to the appropriate authorities. Not necessarily validated or investigated when published, and not independently verified by Louisiana River Watch."]],
};
export function provenance(kind: string, period: string, loaded?: Loaded) {
  const l = loaded?.[kind];
  return `<h2>About this data</h2>${facts([...PROV[kind], ["Reporting period", esc(period)], ["Last loaded on this site", l ? `${fmtDate(l)} <span class="note">(last successful load from the source)</span>` : "not recorded"],
    ["Known limitations", `<a href="/about#interpret">How to interpret this information</a>`]])}`;
}
export const TRI_CONTEXT = `<h2>About these TRI figures</h2><div class="box"><p>TRI figures are based on information submitted by facilities that are subject to the program's reporting requirements. EPA compiles and publishes these submissions. Depending on the reporting field, quantities may be based on monitoring data, calculations, or estimates.</p>
<p>TRI data cover specified chemicals and facility sectors; they do not represent every chemical, every facility, or every release. A reported release quantity is not, by itself, a measurement of environmental concentration, nearby resident exposure, or health impact.</p>
<p>Facility submissions may be revised. Consult the linked EPA record for the latest available information.</p></div>`;
export const ENF_CONTEXT = `<p>Enforcement and compliance records can describe different stages and types of agency activity, including inspections, alleged violations, notices, complaints, proposed orders, final orders, settlements, and penalties. These categories are not interchangeable. The status shown here reflects the source record available to Louisiana River Watch and should not be read as a final legal determination unless the underlying record establishes one.</p>`;
export const NRC_CONTEXT = `<p>NRC entries are initial reports received by the National Response Center and forwarded to appropriate authorities. They may reflect information supplied by a caller or reporting party and may not have been independently verified or investigated when published. An entry is not, by itself, a finding that a release occurred, that a named facility was responsible, or that environmental harm resulted. Consult the original NRC report and relevant agency follow-up for additional information.</p>`;
const penaltyText = (p: any) => (Number(p) > 0 ? fmtMoney(p) : "none listed ($0 in ECHO)");

// "Where this fits": the same chemical and year in the parish, all the parishes this site covers and Louisiana. Same three levels on every
// TRI record, computed by one rule, so the comparison is never chosen per record. Shares are arithmetic; no words of size.
export function fitsTable(r: any, f: any) {
  if (!f || !(Number(f.s_fac) > 0) || !String(r.unit || "Pounds").toLowerCase().startsWith("pound")) return "";
  const air = (Number(r.fugitive_air) || 0) + (Number(r.stack_air) || 0), tot = Number(r.onsite_total) || 0;
  const share = (a: number, b: number) => (b > 0 ? `${(a / b * 100) >= 1 ? Math.round(a / b * 100) : (a / b * 100).toFixed(1)}%` : "–");
  const row = (label: string, fac: any, a: any, w: any, t: any) => `<tr><td>${label}</td><td class="n">${fmtNum(fac, 0)}</td><td class="n">${fmtNum(a, 0)}</td><td class="n">${fmtNum(w, 0)}</td><td class="n">${fmtNum(t, 0)}</td><td class="n">${share(tot, Number(t))}</td></tr>`;
  return `<h2>Where this fits</h2><p class="sub">The same chemical, ${esc(r.chemical)}, in the same year, ${r.year}, from every TRI form filed in wider areas${f.u_fac ? ", up to the whole United States" : ""}. Pounds, as reported by the facilities.</p>
  <table><thead><tr><th>Area</th><th class="n">Facilities reporting</th><th class="n">Air (lb)</th><th class="n">Water (lb)</th><th class="n">Total on-site (lb)</th><th class="n">This form's share of total on-site</th></tr></thead><tbody>
  ${row("This form", 1, air, r.water, tot)}
  ${r.parish ? row(esc(PARISH_LABEL(r.parish)), f.p_fac, f.p_air, f.p_water, f.p_tot) : ""}
  ${STATEWIDE ? "" : row(`${esc(f.area_name || "Parishes covered")} (${f.area_n})`, f.r_fac, f.r_air, f.r_water, f.r_tot)}
  ${row("Louisiana", f.s_fac, f.s_air, f.s_water, f.s_tot)}
  ${f.u_fac ? row("United States", f.u_fac, f.u_air, f.u_water, f.u_tot) : ""}</tbody></table>
  <p class="note">Method: sum of every ${r.year} TRI form for ${esc(r.chemical)} reported in pounds, from EPA's TRI Basic Data Files for Louisiana${f.u_fac ? " and the national file" : ""}, computed by Louisiana River Watch. Share = this form's total on-site release divided by the area's. <a href="/chemicals/${slugify(r.chemical)}">All ${esc(r.chemical)} reports in ${STATEWIDE ? "Louisiana" : "the parishes this site covers"}</a>.</p>`;
}

export function triPage(d: any, path: string) {
  const r = d.r; const u = r.unit; const fac = softCase(r.facility_name);
  const air = r.fugitive_air === null && r.stack_air === null ? null : (Number(r.fugitive_air) || 0) + (Number(r.stack_air) || 0);
  const fr: FeedRow = { kind: "tri", rid: r.doc_ctrl_num, d: null, parish: r.parish, subject: r.facility_name, a: r.chemical, b: r.onsite_total === null ? null : String(r.onsite_total), c: u, e: String(r.year), waterbody: null };
  const h = headline(fr);
  const where = [town(r.city), r.parish ? PARISH_LABEL(r.parish) : null].filter(Boolean).join(", ");
  const facHref = facilityPath(r.trifd, d.facName || r.facility_name);
  const summary = `${esc(fac)}${where ? ` (${esc(where)})` : ""} reported to the EPA Toxics Release Inventory that it released ${fmtNum(r.onsite_total)} ${unitWord(u, Number(r.onsite_total))} of ${esc(r.chemical)} on site in ${r.year}. `
    + `Of that, the facility reported ${fmtNum(air)} ${unitWord(u, air)} to air and ${fmtNum(r.water)} ${unitWord(u, Number(r.water))} to water. `
    + `TRI figures are submitted and certified by the facility and compiled by EPA; they are not measurements taken by EPA.`;
  const flags = [r.carcinogen ? "TRI carcinogen flag: yes" : null, r.pbt ? "TRI PBT flag: yes" : null, r.pfas ? "TRI PFAS flag: yes" : null].filter(Boolean) as string[];
  const hist = d.history as any[]; const lo = Number(d.range?.lo), hi = Number(d.range?.hi);
  const byYear = new Map(hist.map(x => [Number(x.year), x]));
  const histRows = [] as string[];
  for (let y = hi; y >= lo; y--) { const x = byYear.get(y);
    histRows.push(x ? `<tr><td>${y}${y === r.year ? " (this report)" : ""}</td><td class="n">${fmtNum((Number(x.fugitive_air) || 0) + (Number(x.stack_air) || 0))}</td><td class="n">${fmtNum(x.water)}</td><td class="n">${fmtNum(x.onsite_total)}</td><td>${esc(x.docs)}</td></tr>`
      : `<tr><td>${y}</td><td colspan="4" class="note">No form for this chemical from this facility in the TRI data files loaded here</td></tr>`); }
  const body = `${crumb(fac, facHref)}${badges("tri", r.parish, flags)}<h1>${esc(h)}</h1>${whatIs("tri")}<p class="summary">${summary}</p>
  <p class="note">All of this facility's reports, by year and chemical: <a href="${esc(facHref)}">${esc(fac)}${where ? `, ${esc(where)}` : ""}</a>.</p>
  <h2>Key facts</h2>${facts([
    ["Facility", `<a href="${esc(facHref)}">${esc(fac)}</a>` + (r.parent_co ? ` <span class="note">(parent company listed: ${esc(softCase(r.parent_co))})</span>` : "")],
    ["Location", esc(where || "not listed")], ["Chemical", `${esc(r.chemical)}${r.cas ? ` <span class="note">CAS ${esc(r.cas)}</span>` : ""}`], ["Reporting year", String(r.year)],
    ["Fugitive air", qty(r.fugitive_air, u)], ["Stack air", qty(r.stack_air, u)], ["Water", qty(r.water, u)],
    ["Underground injection", qty(r.underground, u)], ["Total on-site release", qty(r.onsite_total, u)], ["Off-site transfers", qty(r.offsite_total, u)],
    ["Industry sector", esc(r.industry_sector || "not listed")], ["Form type", esc(r.form_type || "not listed")], ["TRI document control number", esc(r.doc_ctrl_num)], ["TRI facility ID", esc(r.trifd)],
  ])}
  ${flags.length ? `<p class="note">These flags are fields in EPA's TRI data for this chemical, shown as EPA publishes them. They describe the chemical's classification in TRI, not the effect of this release. See <a href="https://www.epa.gov/toxics-release-inventory-tri-program/tri-basic-data-files-guide" rel="nofollow">EPA's TRI Basic Data Files guide</a>.</p>` : ""}
  <h2>This facility's reports for ${esc(r.chemical)}, by year</h2>
  <table><thead><tr><th>Year</th><th class="n">Air (${unitWord(u)})</th><th class="n">Water</th><th class="n">Total on-site</th><th>Document control no.</th></tr></thead><tbody>${histRows.join("")}</tbody></table>
  <p class="note">Method: figures from each TRI form this facility filed for this chemical, as published in EPA's TRI Basic Data Files for Louisiana (${lo}–${hi}). Air is fugitive plus stack air. Facility-reported figures; changes between years can reflect production, estimation method or reporting.</p>
  ${fitsTable(r, d.fits)}
  <h2>Source documents</h2>${sources([
    { href: `https://data.epa.gov/efservice/tri_reporting_form/doc_ctrl_num/${encodeURIComponent(r.doc_ctrl_num)}/JSON`, label: `EPA Envirofacts: TRI reporting form ${r.doc_ctrl_num}`, note: `(reporting year ${r.year})` },
    { href: `https://data.epa.gov/efservice/tri_release_qty/doc_ctrl_num/${encodeURIComponent(r.doc_ctrl_num)}/JSON`, label: `EPA Envirofacts: release quantities for form ${r.doc_ctrl_num}` },
    { href: `https://data.epa.gov/efservice/downloads/tri/mv_tri_basic_download/${r.year}_LA/csv`, label: `EPA TRI Basic Data File, Louisiana, ${r.year} (CSV)` },
    ...(r.frs_id ? [{ href: `https://echo.epa.gov/detailed-facility-report?fid=${encodeURIComponent(r.frs_id)}`, label: `EPA ECHO Detailed Facility Report (FRS ID ${r.frs_id})` }] : []),
  ])}
  ${d.echo.length ? `<h2>Enforcement listings for this facility in EPA ECHO</h2><ul>${d.echo.map((a: any) => `<li><a href="${esc(recordPath("echo", a.id, [softCase(a.name), a.action_type, isoDate(a.action_date)]))}">${esc(fmtDate(a.action_date))}: ${esc(softCase(a.action_type) || echoKindWord(a.kind))} (${esc(a.statute || "")})</a>${a.kind === "formal" ? ` <span class="note">${Number(a.penalty) > 0 ? `penalty listed: ${fmtMoney(a.penalty)}` : "no penalty listed"}</span>` : ""}</li>`).join("")}</ul>` : ""}
  ${d.sameYear.length ? `<h2>Other chemicals this facility reported for ${r.year}</h2><ul>${d.sameYear.map((x: any) => `<li><a href="${esc(recordPath("tri", x.doc_ctrl_num, [fac, x.chemical, String(r.year)]))}">${esc(x.chemical)}</a> <span class="note">${fmtNum(x.onsite_total)} ${unitWord(x.unit)} on site</span></li>`).join("")}</ul>` : ""}
  ${TRI_CONTEXT}<p class="note">The newest TRI reporting year loaded on this site is ${hi}; EPA publishes each year's TRI data the following year. Quantities are shown in the unit the facility reported (${esc(unitWord(u))}).</p>
  ${provenance("tri", `Reporting year ${r.year}`, d.loaded)}`;
  return page({ title: h, shortTitle: recordTitle(fr, town(r.city)), description: summary.replace(/<[^>]+>/g, "").slice(0, 300), path, body, jsonld: [ld({ kind: "tri", name: h, when: String(r.year), desc: summary.replace(/<[^>]+>/g, ""), url: path, place: { name: [fac, where].filter(Boolean).join(", "), town: town(r.city), parish: r.parish, lat: r.lat, lon: r.lon },
    vars: [`${r.chemical}: fugitive air, stack air, water, underground injection, on-site and off-site totals (${unitWord(u)}, facility-reported)`], keywords: [fac, r.chemical, r.cas ? `CAS ${r.cas}` : null, town(r.city), r.parish ? PARISH_LABEL(r.parish) : null, "Toxics Release Inventory"] }), crumbLd(fac, facHref, recordTitle(fr), path)] });
}

// One facility's TRI forms for one chemical, every year on one page (replaces one page per form).
export function triChemTitle(fac: string, twn: string, chem: string, lo: number, hi: number) {
  const bare = bareName(fac), yrs = lo === hi ? String(lo) : `${lo}–${hi}`;
  const at = twn && !bare.toLowerCase().includes(twn.toLowerCase()) ? ` (${twn})` : "";
  return [`${fac}${at}: ${chem} releases, ${yrs}`, `${bare}${at}: ${chem} releases, ${yrs}`, `${bare}${at}: ${chem}, ${yrs}`, `${bare}: ${chem}, ${yrs}`].find(x => x.length <= TITLE_MAX)
    ?? clip(`${bare}: ${chem}`, TITLE_MAX);
}
export function triChemPage(d: any, path: string) {
  const forms = d.forms as any[]; const r = forms[0]; const u = r.unit; const fac = softCase(d.facName || r.facility_name);
  const facHref = facilityPath(r.trifd, d.facName || r.facility_name);
  const where = [town(r.city), r.parish ? PARISH_LABEL(r.parish) : null].filter(Boolean).join(", ");
  const lo = Number(d.range?.lo), hi = Number(d.range?.hi);
  const yrs = [...new Set(forms.map(f => Number(f.year)))];
  const first = Math.min(...yrs), last = Math.max(...yrs);
  const air = (f: any) => f.fugitive_air === null && f.stack_air === null ? null : (Number(f.fugitive_air) || 0) + (Number(f.stack_air) || 0);
  const latest = forms.filter(f => Number(f.year) === last);
  const sum = (k: string) => latest.reduce((a, f) => a + (Number(f[k]) || 0), 0);
  const lAir = latest.reduce((a, f) => a + (air(f) || 0), 0);
  const h = `${fac}: ${d.chem} releases reported to EPA`;
  const summary = `${esc(fac)}${where ? ` (${esc(where)})` : ""} filed EPA Toxics Release Inventory forms for ${esc(d.chem)} for ${yrs.length === 1 ? `${last}` : `${yrs.length} reporting years between ${first} and ${last}`}. `
    + `For ${last}, the facility reported ${fmtNum(sum("onsite_total"))} ${unitWord(u, sum("onsite_total"))} released on site: ${fmtNum(lAir)} ${unitWord(u, lAir)} to air and ${fmtNum(sum("water"))} ${unitWord(u, sum("water"))} to water. `
    + `TRI figures are submitted and certified by the facility and compiled by EPA; they are not measurements taken by EPA.`;
  const flags = [r.carcinogen ? "TRI carcinogen flag: yes" : null, r.pbt ? "TRI PBT flag: yes" : null, r.pfas ? "TRI PFAS flag: yes" : null].filter(Boolean) as string[];
  const byYear = new Map<number, any[]>(); for (const f of forms) { const y = Number(f.year); byYear.set(y, [...(byYear.get(y) || []), f]); }
  const rows: string[] = [];
  for (let y = hi; y >= Math.min(lo, first); y--) {
    const fs = byYear.get(y);
    if (!fs) { rows.push(`<tr id="y${y}"><td>${y}</td><td colspan="7" class="note">No form for this chemical from this facility in the TRI data files loaded here</td></tr>`); continue; }
    fs.forEach((f, i) => rows.push(`<tr${i === 0 ? ` id="y${y}"` : ""}><td>${y}</td><td class="n">${fmtNum(f.fugitive_air)}</td><td class="n">${fmtNum(f.stack_air)}</td><td class="n">${fmtNum(f.water)}</td><td class="n">${fmtNum(f.underground)}</td><td class="n">${fmtNum(f.onsite_total)}</td><td class="n">${fmtNum(f.offsite_total)}</td><td><a href="https://data.epa.gov/efservice/tri_reporting_form/doc_ctrl_num/${encodeURIComponent(f.doc_ctrl_num)}/JSON" rel="nofollow">${esc(f.doc_ctrl_num)}</a></td></tr>`));
  }
  const body = `<style>tr:target td{font-weight:bold}</style>${crumb(fac, facHref)}${badges("tri", r.parish, flags)}<h1>${esc(h)}</h1>${whatIs("tri")}<p class="summary">${summary}</p>
  <p class="note">All chemicals and enforcement listings for this facility: <a href="${esc(facHref)}">${esc(fac)}${where ? `, ${esc(where)}` : ""}</a>.</p>
  <h2>Key facts</h2>${facts([
    ["Facility", `<a href="${esc(facHref)}">${esc(fac)}</a>` + (r.parent_co ? ` <span class="note">(parent company listed: ${esc(softCase(r.parent_co))})</span>` : "")],
    ["Location", esc(where || "not listed")], ["Chemical", `${esc(d.chem)}${r.cas ? ` <span class="note">CAS ${esc(r.cas)}</span>` : ""}`],
    ["Years with a form", esc(yrs.length === 1 ? String(last) : `${yrs.length} (${first}–${last})`)], ["Industry sector", esc(r.industry_sector || "not listed")], ["TRI facility ID", esc(r.trifd)],
  ])}
  ${flags.length ? `<p class="note">These flags are fields in EPA's TRI data for this chemical, shown as EPA publishes them. They describe the chemical's classification in TRI, not the effect of any release. See <a href="https://www.epa.gov/toxics-release-inventory-tri-program/tri-basic-data-files-guide" rel="nofollow">EPA's TRI Basic Data Files guide</a>.</p>` : ""}
  <h2>Every form, by year</h2>
  <table><thead><tr><th>Year</th><th class="n">Fugitive air</th><th class="n">Stack air</th><th class="n">Water</th><th class="n">Underground injection</th><th class="n">Total on-site</th><th class="n">Off-site transfers</th><th>Form (EPA Envirofacts)</th></tr></thead><tbody>${rows.join("")}</tbody></table>
  <p class="note">Quantities in ${esc(unitWord(u))}, as the facility reported them. Method: each TRI form this facility filed for this chemical, as published in EPA's TRI Basic Data Files for Louisiana (${lo}–${hi}). Each form number links to the form at EPA. Changes between years can reflect production, estimation method or reporting.</p>
  ${fitsTable(latest[0], d.fits)}
  <h2>Source documents</h2>${sources([
    { href: `https://data.epa.gov/efservice/downloads/tri/mv_tri_basic_download/${last}_LA/csv`, label: `EPA TRI Basic Data File, Louisiana, ${last} (CSV)` },
    { href: "https://www.epa.gov/toxics-release-inventory-tri-program/tri-basic-data-files-calendar-years-1987-present", label: "EPA TRI Basic Data Files, all years" },
    ...(r.frs_id ? [{ href: `https://echo.epa.gov/detailed-facility-report?fid=${encodeURIComponent(r.frs_id)}`, label: `EPA ECHO Detailed Facility Report (FRS ID ${r.frs_id})` }] : []),
  ])}
  ${d.echoN ? `<p class="note">EPA ECHO lists ${fmtNum(d.echoN)} enforcement ${Number(d.echoN) === 1 ? "listing" : "listings"} for this facility; see <a href="${esc(facHref)}">the facility page</a>.</p>` : ""}
  ${d.others.length ? `<h2>Other chemicals this facility reported</h2><ul class="cols2">${(d.others as any[]).map(x => `<li><a href="${esc(facilityChemPath(r.trifd, d.facName, x.chemical))}">${esc(x.chemical)}</a> <span class="note">last form ${esc(x.last)}</span></li>`).join("")}</ul>` : ""}
  ${TRI_CONTEXT}<p class="note">The newest TRI reporting year loaded on this site is ${hi}; EPA publishes each year's TRI data the following year.</p>
  ${provenance("tri", `Reporting years ${first}–${last}`, d.loaded)}`;
  const title = triChemTitle(fac, town(r.city), d.chem, first, last);
  const desc = summary.replace(/<[^>]+>/g, "").slice(0, 300);
  return page({ title, fullTitle: true, description: desc, path, body, jsonld: [ld({ kind: "tri", name: title, when: first === last ? String(last) : `${first}/${last}`, desc, url: path, place: { name: [fac, where].filter(Boolean).join(", "), town: town(r.city), parish: r.parish, lat: r.lat, lon: r.lon },
    vars: [`${d.chem}: fugitive air, stack air, water, underground injection, on-site and off-site totals by year (${unitWord(u)}, facility-reported)`], keywords: [fac, d.chem, r.cas ? `CAS ${r.cas}` : null, town(r.city), r.parish ? PARISH_LABEL(r.parish) : null, "Toxics Release Inventory"] }), crumbLd(fac, facHref, title, path)] });
}

export function echoPage(d: any, path: string) {
  const r = d.r; const fac = softCase(r.name);
  const fr: FeedRow = { kind: "echo", rid: r.id, d: r.action_date, parish: r.parish, subject: r.name, a: r.action_type, b: r.statute, c: r.kind, e: r.penalty, waterbody: null };
  const h = headline(fr);
  const where = [softCase(r.street), town(r.city), r.parish ? PARISH_LABEL(r.parish) : null].filter(Boolean).join(", ");
  const facs = (d.facs || []) as { trifd: string; n: string }[]; const facHref = facs[0] ? facilityPath(facs[0].trifd, facs[0].n) : "";
  const siteHref = facHref ? "" : sitePath(r.registry_id, r.name); // no TRI facility page: the site's own page gathers its ECHO records
  const summary = `EPA's Enforcement and Compliance History Online (ECHO) database lists a ${echoKindWord(r.kind)}${r.action_type ? `, "${esc(r.action_type)}",` : ""} under the ${esc(statuteName(r.statute))} for ${esc(fac)}, dated ${fmtDate(r.action_date)}. `
    + `ECHO lists the lead agency as ${esc(r.lead_agency || "not listed")}.` + (r.kind === "formal" ? (Number(r.penalty) > 0 ? ` Penalty amount listed in ECHO: ${fmtMoney(r.penalty)}.` : ` ECHO lists no penalty amount for this action.`) : "");
  const body = `${facHref ? crumb(softCase(facs[0].n), facHref) : r.parish ? parishCrumb(r.parish, [fac, siteHref]) : ""}${badges("echo", r.parish, [r.kind === "formal" ? "Formal action" : "Notice"])}<h1>${esc(h)}</h1>${whatIs("echo")}<p class="summary">${summary}</p>
  ${facs.length ? `<p class="note">This facility's page, with its yearly chemical release reports and every ECHO listing: ${facs.map(f => `<a href="${esc(facilityPath(f.trifd, f.n))}">${esc(softCase(f.n))}</a>`).join(", ")}.</p>` : `<p class="note">Every ECHO listing and inspection for this site on one page: <a href="${esc(siteHref)}">${esc(fac)}${r.city ? `, ${esc(town(r.city))}` : ""}</a>.</p>`}
  <h2>Key facts</h2>${facts([
    ["Facility", `<a href="${esc(facHref || siteHref)}">${esc(fac)}</a>`], ["Address", esc(where || "not listed")], ["Record type in ECHO", r.kind === "formal" ? "Formal enforcement action" : "Notice (informal action)"],
    ["Action type (as listed)", esc(r.action_type || "not listed")], ["Statute", esc(statuteName(r.statute))], ["Lead agency (as listed)", esc(r.lead_agency || "not listed")],
    ["Date", fmtDate(r.action_date)], ...(r.kind === "formal" ? [["Penalty (as listed)", penaltyText(r.penalty)] as [string, string]] : []), ["Case status", "not included in the ECHO data loaded here; see the ECHO facility report or the underlying document"],
    ["Enforcement identifier", esc(r.enf_identifier || "not listed")], ["ECHO / FRS registry ID", esc(r.registry_id)], ["Programs at this facility", esc(r.programs || "not listed")],
  ])}
  <h2>Source documents</h2>${sources([
    { href: `https://echo.epa.gov/detailed-facility-report?fid=${encodeURIComponent(r.registry_id)}`, label: `EPA ECHO Detailed Facility Report, registry ID ${r.registry_id}`, note: "(enforcement and compliance section)" },
    { href: `https://echodata.epa.gov/echo/dfr_rest_services.get_dfr?output=JSON&p_id=${encodeURIComponent(r.registry_id)}`, label: "EPA ECHO data service record (JSON)" },
    { href: "https://edms.deq.louisiana.gov/", label: "LDEQ Electronic Document Management System (search by facility for state documents)" },
  ])}
  ${d.others.length ? `<h2>Other ECHO records for this facility</h2><ul>${d.others.map((a: any) => `<li><a href="${esc(recordPath("echo", a.id, [fac, a.action_type, isoDate(a.action_date)]))}">${esc(fmtDate(a.action_date))}: ${esc(softCase(a.action_type) || echoKindWord(a.kind))} (${esc(a.statute || "")})</a>${a.kind === "formal" ? ` <span class="note">${Number(a.penalty) > 0 ? `penalty listed: ${fmtMoney(a.penalty)}` : "no penalty listed"}</span>` : ""}</li>`).join("")}</ul>` : ""}
  ${d.tri.length ? `<h2>TRI reports from this facility</h2><ul>${d.tri.map((x: any) => `<li><a href="${esc(recordPath("tri", x.doc_ctrl_num, [fac, x.chemical, String(x.year)]))}">${x.year}: ${esc(x.chemical)}</a> <span class="note">${fmtNum(x.onsite_total)} ${unitWord(x.unit)} on site (facility-reported)</span></li>`).join("")}</ul>` : ""}
  <h2>What this record does not show</h2><div class="box"><p>ECHO lists the date, statute, agency, action type and any penalty. It does not include the enforcement document or say what the action was about. For state-led actions the document is generally filed in LDEQ's document system under the facility. An ECHO listing records an agency enforcement step; it is not by itself a finding that a law was violated, and the facility may have contested or resolved it. Legal status is only what the action type and the underlying document state. ECHO is one database and does not represent this facility's entire compliance history.</p>${ENF_CONTEXT}</div>
  ${provenance("echo", `Action dated ${fmtDate(r.action_date)}`, d.loaded)}`;
  return page({ title: h, shortTitle: recordTitle(fr), description: summary.replace(/<[^>]+>/g, "").slice(0, 300), path, body, jsonld: [ld({ kind: "echo", name: h, when: isoDate(r.action_date), desc: summary.replace(/<[^>]+>/g, ""), url: path, place: { name: [fac, where].filter(Boolean).join(", "), town: town(r.city), parish: r.parish },
    vars: ["Enforcement action type, statute, lead agency, date and penalty as listed in EPA ECHO"], keywords: [fac, statuteName(r.statute), town(r.city), r.parish ? PARISH_LABEL(r.parish) : null, "EPA ECHO"] }),
    ...(facHref ? [crumbLd(softCase(facs[0].n), facHref, recordTitle(fr), path)] : r.parish ? [parishCrumbLd(r.parish, recordTitle(fr), path, [fac, siteHref])] : [])] });
}

export function nrcPage(d: any, path: string) {
  const r = d.r; const mats = d.materials as any[];
  const fr: FeedRow = { kind: "nrc", rid: r.seqnos, d: r.incident_at, parish: r.parish, subject: r.nearest_city, a: r.incident_type, b: mats.map(m => m.material).filter(Boolean).join("; ") || null, c: r.incident_cause, e: null, waterbody: r.waterbody };
  const h = headline(fr);
  const place = [softCase(r.nearest_city), r.parish ? PARISH_LABEL(r.parish) : null].filter(Boolean).join(", ");
  const summary = `The National Response Center received report ${esc(r.seqnos)} of a possible incident on ${fmtDate(r.incident_at)}${place ? `, reported near ${esc(place)}` : ""}. `
    + `The NRC lists the incident type as "${esc(r.incident_type || "not listed")}" and the cause given by the caller as "${esc(r.incident_cause || "not listed")}". `
    + `NRC entries are initial reports and may not have been verified or investigated when published. Louisiana River Watch has not independently verified this report.`;
  const body = `${r.parish ? parishCrumb(r.parish) : ""}${badges("nrc", r.parish, r.waterbody ? [softCase(r.waterbody)] : [])}<h1>${esc(h)}</h1>${whatIs("nrc")}<p class="summary">${summary}</p>
  <h2>Key facts</h2>${facts([
    ["NRC report number", esc(r.seqnos)], ["Incident date (as reported)", fmtDate(r.incident_at)], ["Status", "Initial report. This site has no record of agency verification or follow-up."], ["Nearest city (as reported)", esc(softCase(r.nearest_city) || "not listed")],
    ["Parish", esc(r.parish ? PARISH_LABEL(r.parish) : `not identified (reported as "${r.raw_county || ""}")`)], ["Body of water (as reported)", esc(r.waterbody ? softCase(r.waterbody) : "not listed")],
    ["Incident type (NRC category)", esc(r.incident_type || "not listed")], ["Cause (as reported)", esc(r.incident_cause || "not listed")],
  ])}
  <h2>Materials reported</h2>${mats.length ? `<table><thead><tr><th>Material (as reported)</th><th class="n">Amount (as reported)</th><th>Reached water? (as reported)</th><th class="n">Amount in water (as reported)</th></tr></thead><tbody>${mats.map(m =>
    `<tr><td>${esc(softCase(m.material))}</td><td class="n">${m.amount === null ? "not reported" : `${fmtNum(m.amount)} ${esc((m.unit || "").toLowerCase())}`}</td><td>${esc(m.reached_water || "not reported")}</td><td class="n">${m.amount_in_water === null ? "not reported" : `${fmtNum(m.amount_in_water)} ${esc((m.unit_in_water || "").toLowerCase())}`}</td></tr>`).join("")}</tbody></table>
    <p class="note">Amounts are the caller's initial figures. An amount of 0 or "unknown" is how the report lists it.</p>` : `<p>No material is listed on this report.</p>`}
  <h2>Source documents</h2>${sources([
    { href: `https://nrc.uscg.mil/FOIAFiles/CY${String(r.report_year).slice(2)}.xlsx`, label: `National Response Center, ${r.report_year} incident data (spreadsheet)`, note: `(report number ${r.seqnos}, sheets INCIDENT_COMMONS and MATERIAL_INVOLVED)` },
    { href: "https://nrc.uscg.mil/", label: "National Response Center" },
  ])}
  <h2>What this record does not show</h2><div class="box"><p><strong>Initial NRC report, not independently verified by Louisiana River Watch.</strong> This is the report as first received. It does not show whether a release was confirmed, its final size, or any agency follow-up. The caller's free-text description is not shown on this site because it can include personal information; it is in the NRC spreadsheet linked above.</p>${NRC_CONTEXT}</div>
  ${provenance("nrc", `Report year ${r.report_year}`, d.loaded)}`;
  return page({ title: h, shortTitle: recordTitle(fr), description: summary.replace(/<[^>]+>/g, "").slice(0, 300), path, body, jsonld: [ld({ kind: "nrc", name: h, when: isoDate(r.incident_at), desc: summary.replace(/<[^>]+>/g, ""), url: path, ...(place ? { place: { name: `Near ${place}`, town: softCase(r.nearest_city), parish: r.parish, lat: r.lat, lon: r.lon } } : {}),
    vars: ["Incident type, cause and materials as given in the initial report to the National Response Center (not verified)"], keywords: [r.parish ? PARISH_LABEL(r.parish) : null, r.waterbody ? softCase(r.waterbody) : null, "National Response Center"] }),
    ...(r.parish ? [parishCrumbLd(r.parish, recordTitle(fr), path)] : [])] });
}
