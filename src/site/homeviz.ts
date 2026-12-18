// Home-page building blocks (Max's UX spec, 2026-12-16): source badges that carry each source's caveat once, CSS-only
// tabs and toggles, a stacked yearly bar chart with direct labels, and a water-permit ratio bar. No outside libraries;
// the tabs and toggles work without JavaScript (radio inputs + :has), the badges open on click or tap (details/summary)
// and also on hover where a mouse is used.
import { esc, fmtNum } from "./format.ts";

// ---------- source badges ----------
// One pill per source, placed next to the number it qualifies. The caveat lives here instead of in repeated prose.
export const BADGES = {
  tri: ["Facility-reported", "Plants report these figures to EPA themselves, each year, for the Toxics Release Inventory. Reporting a release is required by law; it is not by itself a violation. Pounds measure weight, not exposure or risk."],
  nrc: ["Unverified calls", "First reports to the National Response Center (run by the U.S. Coast Guard), published before any agency checks them. Some turn out to involve no release at all."],
  echo: ["Not a court ruling", "Orders, agreements and penalties by EPA or the Louisiana Department of Environmental Quality, as listed in EPA's ECHO database. An agency step, not a court finding that a law was broken."],
  dmr: ["Facility-reported", "Values plants report on their own water-permit monitoring reports. EPA's ECHO database marks the ones above a permit limit."],
  insp: ["Agency-listed", "Inspections and evaluations EPA or LDEQ recorded in ECHO. A listing shows an inspection took place, not what it found."],
} as const;
export type BadgeKind = keyof typeof BADGES;
export const badge = (k: BadgeKind) => { const [label, text] = BADGES[k];
  return `<details class="srcb"><summary>${esc(label)} <span aria-hidden="true">ⓘ</span></summary><span class="pop" role="note">${esc(text)} <a href="/about#interpret">More on reading records</a></span></details>`; };

// ---------- tabs and toggles (radio inputs, no JavaScript) ----------
export type Tab = { id: string; label: string; body: string };
export function tabs(name: string, items: Tab[], o: { checked?: number; pills?: boolean; aria: string }): string {
  const ck = o.checked ?? 0, id = (t: Tab) => `${name}-${t.id}`;
  const css = items.map(t => `#${name}:has(#${id(t)}:checked) .tp-${t.id}{display:block}#${name}:has(#${id(t)}:checked) label[for=${id(t)}]{color:var(--ink);border-color:var(--ink)}#${name}:has(#${id(t)}:focus-visible) label[for=${id(t)}]{outline:2px solid var(--link);outline-offset:2px}`).join("");
  return `<div class="tabs${o.pills ? " pills" : ""}" id="${name}"><style>${css}</style>${items.map((t, i) => `<input type="radio" class="tr" name="${name}" id="${id(t)}"${i === ck ? " checked" : ""}>`).join("")}
  <div class="tl" role="group" aria-label="${esc(o.aria)}">${items.map(t => `<label for="${id(t)}">${t.label}</label>`).join("")}</div>
  ${items.map(t => `<div class="tp tp-${t.id}">${t.body}</div>`).join("")}</div>`;
}

// ---------- stacked yearly bars ----------
export const compact = (n: number, money = false) => { const a = Math.abs(n), p = money ? "$" : "";
  return a >= 1e6 ? `${p}${(n / 1e6).toFixed(a >= 1e7 ? 0 : 1).replace(/\.0$/, "")}M` : a >= 1e4 ? `${p}${Math.round(n / 1e3)}k` : a >= 1e3 ? `${p}${(n / 1e3).toFixed(1).replace(/\.0$/, "")}k` : `${p}${Math.round(n)}`; };
export type Series = { label: string; cls: string; vals: (number | null)[] };
// One bar per year on a zero baseline, segments stacked bottom-up in the order given. Each bar is labeled with its
// total; with more than one segment, the segments are named directly to the right of the last bar (no legend).
// A year still in progress is lighter and starred. `sub` adds a row of text under the years (e.g. penalties).
export function stackChart(o: { years: string[]; series: Series[]; partial?: (string | undefined)[]; label: string; money?: boolean; sub?: string[]; unit?: string }): string {
  const n = o.years.length; if (!n) return "";
  const multi = o.series.length > 1, W = 640, top = 18, H = 230 + (o.sub ? 16 : 0), bot = 22 + (o.sub ? 16 : 0), right = multi ? 150 : 0;
  const gap = 10, bw = Math.min(48, (W - right - gap * (n - 1)) / n), yb = H - bot;
  const tot = o.years.map((_, i) => o.series.reduce((s, x) => s + (x.vals[i] ?? 0), 0));
  const has = o.years.map((_, i) => o.series.some(x => x.vals[i] !== null));
  const max = Math.max(1, ...tot), sc = (v: number) => (v / max) * (yb - top);
  let out = `<line class="base" x1="0" x2="${(n * (bw + gap) - gap).toFixed(1)}" y1="${yb}" y2="${yb}"/>`;
  o.years.forEach((yr, i) => { const x = i * (bw + gap), cx = x + bw / 2, pt = o.partial?.[i] ? " pt" : ""; let y = yb;
    const tip = `${yr}${o.partial?.[i] ? ` (${o.partial[i]})` : ""}: ${has[i] ? o.series.map(s => `${multi ? `${s.label} ` : ""}${s.vals[i] === null ? "no data" : `${fmtNum(s.vals[i]!)}${o.unit ? ` ${o.unit}` : ""}`}`).join(", ") : "no data"}`;
    out += `<g class="hit" tabindex="0" data-tip="${esc(tip)}"><rect x="${(x - gap / 2).toFixed(1)}" y="0" width="${(bw + gap).toFixed(1)}" height="${H}" fill="transparent"/>`;
    for (const s of o.series) { const v = s.vals[i] ?? 0; if (v <= 0) continue; const h = Math.max(1, sc(v)); y -= h;
      out += `<rect class="s ${s.cls}${pt}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}"/>`; }
    out += `<text class="v${pt}" x="${cx.toFixed(1)}" y="${(y - 5).toFixed(1)}">${has[i] ? compact(tot[i], o.money) : "–"}</text>`
      + `<text class="y" x="${cx.toFixed(1)}" y="${yb + 15}">${o.partial?.[i] ? `${yr}*` : yr}</text>`
      + (o.sub ? `<text class="sb" x="${cx.toFixed(1)}" y="${yb + 31}">${esc(o.sub[i] ?? "")}</text>` : "") + `</g>`; });
  if (multi) { // direct labels beside the last bar, nudged apart so they never overlap
    const i = n - 1, x = i * (bw + gap) + bw + 8; let y = yb; const ls: { y: number; t: string; cls: string }[] = [];
    for (const s of o.series) { const v = s.vals[i] ?? 0, h = v > 0 ? sc(v) : 0; ls.push({ y: y - h / 2, t: `${s.label}${o.partial?.[i] || !v ? "" : ` ${compact(v, o.money)}`}`, cls: s.cls }); y -= h; }
    ls.sort((a, b) => b.y - a.y); for (let k = 1; k < ls.length; k++) if (ls[k - 1].y - ls[k].y < 14) ls[k].y = ls[k - 1].y - 14;
    out += ls.map(l => `<text class="dl" x="${x.toFixed(1)}" y="${(l.y + 4).toFixed(1)}"><tspan class="sw ${l.cls}">■</tspan> ${esc(l.t)}</text>`).join(""); }
  const aria = `${o.label}: ${o.years.map((y, i) => `${y}${o.partial?.[i] ? ` (${o.partial[i]})` : ""} ${has[i] ? fmtNum(tot[i]) : "no data"}`).join(", ")}`;
  const vw = Math.ceil(n * (bw + gap) - gap + right);
  const key = multi ? `<div class="sckey" aria-hidden="true">${o.series.map(x => `<span><i class="${x.cls}k"></i>${esc(x.label)}</span>`).join("")}</div>` : "";
  return `<svg class="sc" viewBox="0 0 ${vw} ${H}" style="max-width:${vw}px" role="img" aria-label="${esc(aria)}">${out}</svg>${key}`;
}

// ---------- water-permit ratio bar ----------
// One horizontal bar per year: the whole bar is every reported value that has a permit limit, the dark part the
// values ECHO marks above a limit. A year selector shows one year at a time.
export function ratioBars(name: string, rows: { year: string; ex: number; vals: number; partial?: string }[], checked: number): string {
  return tabs(name, rows.map(r => { const p = r.vals ? (r.ex / r.vals) * 100 : 0;
    return { id: r.year, label: r.partial ? `${r.year}*` : r.year,
      body: `<div class="rb"><div class="rbar" role="img" aria-label="${esc(`${r.year}: ${fmtNum(r.ex)} of ${fmtNum(r.vals)} reported values above a permit limit`)}"><i style="width:${Math.max(p, 0.4).toFixed(2)}%"></i></div>
      <p class="rbt"><b>${p.toFixed(1)}% above a limit</b>: ${fmtNum(r.ex)} of ${fmtNum(r.vals)} values reported against a limit in ${r.year}${r.partial ? ` (${esc(r.partial)})` : ""}</p></div>` }; }),
    { checked, pills: true, aria: "Year" });
}

export const HOMEVIZ_CSS = `
details.srcb{display:inline-block;position:relative;font:.78rem/1.4 var(--sans);vertical-align:middle;margin:2px 0}
details.srcb>summary{list-style:none;cursor:pointer;display:inline-block;padding:2px 10px;border:1px solid var(--field-line);border-radius:999px;color:var(--ink2);white-space:nowrap;background:var(--bg)}
details.srcb>summary::-webkit-details-marker{display:none}details.srcb>summary:hover,details.srcb[open]>summary{border-color:var(--ink2);color:var(--ink)}
details.srcb>summary:focus-visible{outline:2px solid var(--link);outline-offset:2px}
details.srcb .pop{position:absolute;z-index:5;left:0;top:calc(100% + 6px);width:min(19rem,78vw);padding:10px 12px;background:var(--bg);border:1px solid var(--field-line);box-shadow:0 2px 8px var(--shadow);color:var(--ink2);font-size:.82rem;line-height:1.5;white-space:normal}
details.srcb .pop a{display:block;margin-top:4px}
.tabs>.tr{position:absolute;opacity:0;pointer-events:none}.tabs .tp{display:none}
.tabs>.tl{display:flex;flex-wrap:wrap;gap:4px 26px;border-bottom:1px solid var(--line);margin:0 0 16px;font:1.05rem var(--sans)}
.tabs>.tl label{cursor:pointer;color:var(--muted);padding:6px 0;border-bottom:2px solid transparent;margin-bottom:-1px}.tabs>.tl label:hover{color:var(--ink)}
.tabs.pills>.tl{border-bottom:0;gap:6px;font-size:.82rem;margin:0 0 10px}
.tabs.pills>.tl label{padding:2px 10px;border:1px solid var(--field-line);border-radius:999px;margin:0}
.tabs .tabs{margin-top:2px}
svg.sc{width:100%;max-width:700px;height:auto;display:block;overflow:visible}
.sc .s{fill:var(--axis)}.sc .s.pt{opacity:.4}.sc .v{font:11px var(--sans);fill:var(--ink2);text-anchor:middle;font-variant-numeric:tabular-nums}.sc .v.pt{fill:var(--muted)}
.sc .y,.sc .sb{font:11px var(--sans);fill:var(--muted);text-anchor:middle}.sc .base{stroke:var(--axis);stroke-width:1}.sc .dl{font:12px var(--sans);fill:var(--ink2)}
.sc .hit:hover .s,.sc .hit:focus .s{filter:brightness(.85)}.sc .hit:focus{outline:none}
.s-air{fill:var(--data)!important}.s-water{fill:var(--water)!important}.s-land{fill:var(--land)!important}.s-nrcw{fill:var(--nrc)!important}.s-nrco{fill:var(--nrc-light)!important}.s-echo{fill:var(--echo-bar)!important}.s-insp{fill:var(--insp)!important}.s-airk{background:var(--data)}.s-waterk{background:var(--water)}.s-landk{background:var(--land)}.s-nrcwk{background:var(--nrc)}.s-nrcok{background:var(--nrc-light)}
tspan.sw{font-size:13px}.sckey{display:none;font:.8rem var(--sans);color:var(--ink2);gap:4px 14px;flex-wrap:wrap;margin:6px 0 0}.sckey i{display:inline-block;width:9px;height:9px;margin-right:5px}
@media (max-width:600px){.tabs>.tl{gap:4px 16px;font-size:.95rem}.sc .dl{display:none}.sckey{display:flex}.sc .v,.sc .y,.sc .sb{font-size:17px}svg.sc{max-width:100%!important}}
.news .nb{margin:0 0 10px}
.rb{max-width:700px}.rbar{height:22px;background:var(--track);position:relative}.rbar i{position:absolute;left:0;top:0;bottom:0;background:var(--ink2)}
.rbt{font:.92rem/1.5 var(--sans);margin:8px 0 0;color:var(--ink2)}.rbt b{color:var(--ink);font-weight:600}
.vizcap{font:.85rem/1.5 var(--sans);color:var(--muted);margin:10px 0 0;max-width:46em}.vizcap .srcb{margin-right:8px}
.vizgrid{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:22px 40px;align-items:start}
.vizgrid h3{font:600 .95rem var(--sans);margin:0 0 8px}
@media (max-width:860px){.vizgrid{grid-template-columns:minmax(0,1fr)}}`;

// Opens a badge on hover where a mouse is used; tap and click work without this.
export const BADGE_JS = `<script>(()=>{if(!matchMedia('(hover:hover)').matches)return;document.querySelectorAll('details.srcb').forEach(d=>{let t;d.addEventListener('mouseenter',()=>{clearTimeout(t);d.open=true});d.addEventListener('mouseleave',()=>{t=setTimeout(()=>d.open=false,150)})})})();</script>`;
