// Server-rendered SVG charts, drawn on Tufte's rules (The Visual Display of Quantitative Information; Envisioning
// Information; Beautiful Evidence): maximize data-ink, erase non-data-ink (no gridlines, no y-axis, no rounded
// tops, no legend), label the data directly, start every bar at zero, and state the source under every chart.
// Labels name values and years only. They never characterize the data (no "spike", "record", arrows or callouts).
import { esc } from "./format.ts";

export type Pt = { x: string; v: number | null; note?: string };
const compact = (n: number) => (Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M" : Math.abs(n) >= 1e4 ? Math.round(n / 1e3) + "K" : Math.round(n).toLocaleString("en-US"));
export const fmtVal = (n: number | null, unit = "") => (n === null ? "no data" : `${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}${unit ? " " + unit : ""}`);
// "through Jan 15, 2026" -> "to Jan 15": a short data label under a partial-year bar.
const shortNote = (s: string) => s.replace(/^through\s+/i, "to ").replace(/,\s*\d{4}$/, "");

const unitPhrase = (u: string) => (u === "lb" ? "pounds" : u ? `number of ${u}` : "value");
// One plain sentence under each chart: what a bar is, what the number on it is, and what the marks mean.
export const howLine = (pts: Pt[], unit = "") => `Each bar is one ${/^\d{4}$/.test(pts[0]?.x ?? "") ? "year" : "group"}. The number above it is the ${unitPhrase(unit)} for that ${/^\d{4}$/.test(pts[0]?.x ?? "") ? "year" : "group"}, and taller means more.`
  + (pts.some(p => p.v === null) ? " A dash means no data for that year." : "") + (pts.some(p => p.note) ? " A lighter bar is a year still in progress." : "");

// Column chart. Every bar carries its value, so no value axis or gridlines are needed. A bar with a note
// (a year still in progress) is drawn lighter and labeled with the date it runs to. A dash marks no data.
export function columns(pts: Pt[], o: { title: string; unit?: string; height?: number; caption?: string; source?: string; how?: string; small?: boolean; compact?: boolean; tableLabel?: string }) {
  const H = o.height ?? (o.small ? 80 : o.compact ? 190 : 200), W = o.small ? 260 : o.compact ? 340 : 600, padX = 6, padT = 20, padB = pts.some(p => p.note) ? 38 : 24;
  const max = Math.max(1, ...pts.map(p => p.v ?? 0));
  const iw = W - padX * 2, ih = H - padT - padB, band = iw / Math.max(1, pts.length), bw = Math.min(o.small ? 14 : 30, band * 0.46);
  const y = (v: number) => padT + ih - (v / max) * ih;
  const bars = pts.map((p, i) => {
    const cx = padX + band * i + band / 2, x0 = cx - bw / 2;
    const tip = `${p.x}: ${fmtVal(p.v, o.unit)}${p.note ? " (" + p.note + ")" : ""}`;
    let mark = "", label = "";
    if (p.v === null) mark = `<text x="${cx}" y="${y(0) - 5}" class="ax" text-anchor="middle">–</text>`;
    else {
      if (p.v > 0) { const h = Math.max(1, (p.v / max) * ih); mark = `<rect class="bar${p.note ? " part" : ""}" x="${x0.toFixed(1)}" y="${(y(0) - h).toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}"/>`; }
      if (!o.small) label = `<text x="${cx}" y="${y(p.v) - 6}" class="vl" text-anchor="middle">${compact(p.v)}</text>`;
    }
    const xl = `<text x="${cx}" y="${H - padB + 16}" class="ax" text-anchor="middle">${esc(p.x)}</text>${p.note ? `<text x="${cx}" y="${H - padB + 31}" class="ax nt" text-anchor="middle">${esc(shortNote(p.note))}</text>` : ""}`;
    return `<g class="hit" tabindex="0" data-tip="${esc(tip)}"><rect x="${(padX + band * i).toFixed(1)}" y="${padT}" width="${band.toFixed(1)}" height="${ih + padB}" fill="transparent"/>${mark}${label}${xl}</g>`;
  }).join("");
  const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title)}: ${esc(pts.map(p => `${p.x} ${fmtVal(p.v, o.unit)}`).join(", "))}" class="chart${o.small ? " small" : ""}${o.compact ? " compact" : ""}"><line x1="${padX}" x2="${W - padX}" y1="${y(0)}" y2="${y(0)}" class="base"/>${bars}</svg>`;
  const table = `<details class="tv"><summary>Show as table</summary><table><thead><tr><th>${esc(o.tableLabel || "Year")}</th><th class="n">${esc(o.unit ? o.unit[0].toUpperCase() + o.unit.slice(1) : "Value")}</th></tr></thead><tbody>${pts.map(p => `<tr><td>${esc(p.x)}${p.note ? ` <span class="note">(${esc(p.note)})</span>` : ""}</td><td class="n">${fmtVal(p.v)}</td></tr>`).join("")}</tbody></table></details>`;
  return `<figure class="fig">${o.small || !o.caption ? "" : `<figcaption class="note">${esc(o.caption)}</figcaption>`}${svg}${o.small || o.how === "" ? "" : `<p class="how">How to read this: ${esc(o.how ?? howLine(pts, o.unit))}</p>`}${o.source && !o.small ? `<p class="src">Source: ${o.source}</p>` : ""}${o.small ? "" : table}</figure>`;
}

// Inline horizontal bar (share of the top value). Flat hairline, no rounded ends.
export const meter = (v: number, max: number) => `<span class="meter" aria-hidden="true"><span style="width:${max > 0 ? Math.max(1, (v / max) * 100).toFixed(1) : 0}%"></span></span>`;

// Sparkline (Beautiful Evidence, ch. 2): a word-sized graphic set in line with the number it belongs to.
// One thin bar per year on its own zero baseline; earlier years gray, the latest year in ink. A short
// baseline tick with no bar means no form or no data that year. Scale is per sparkline, so read the shape,
// and the number beside it for the size.
export function spark(pts: Pt[], label: string) {
  const n = pts.length, step = 7, bw = 4, H = 16, W = Math.max(step, n * step - (step - bw)), max = Math.max(1, ...pts.map(p => p.v ?? 0));
  const bars = pts.map((p, i) => { const x = i * step;
    if (p.v === null || p.v <= 0) return `<rect x="${x}" y="${H - 1}" width="${bw}" height="1" style="fill:var(--bar-none)"/>`;
    const h = Math.max(1.5, (p.v / max) * H);
    return `<rect x="${x}" y="${(H - h).toFixed(1)}" width="${bw}" height="${h.toFixed(1)}" style="fill:${i === n - 1 ? "var(--dark)" : "var(--bar-quiet)"}"/>`; }).join("");
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label)}: ${esc(pts.map(p => `${p.x} ${fmtVal(p.v)}`).join(", "))}">${bars}</svg>`;
}

export const CHART_CSS = `
.fig{margin:4px 0 0}.fig figcaption{margin:0 0 10px}svg.chart{width:100%;max-width:680px;height:auto;display:block;overflow:visible}.chart.small{max-width:280px}
.chart .base{stroke:var(--axis);stroke-width:1}.chart .bar{fill:var(--data)}.chart .bar.part{fill:var(--data-light)}
.chart .ax{font:12px var(--sans);fill:var(--muted);font-variant-numeric:tabular-nums}.chart .ax.nt{font-size:11px}.chart .vl{font:12px var(--sans);fill:var(--ink);font-variant-numeric:tabular-nums}
.chart .hit:hover .bar,.chart .hit:focus .bar{fill:var(--ink)}.chart .hit:focus{outline:none}
.fig .src{font:12px/1.5 var(--sans);color:var(--muted);margin:6px 0 0}
details.tv{font:13px var(--sans);margin-top:6px}details.tv summary{cursor:pointer;color:var(--muted)}details.tv table{max-width:420px}
svg.spark{display:inline-block;vertical-align:-2px}
.meter{display:inline-block;width:120px;height:6px;background:var(--track);vertical-align:middle;margin-right:8px}.meter span{display:block;height:6px;background:var(--data)}
@media (max-width:860px){.chart .ax{font-size:19px}.chart .ax.nt{font-size:17px}.chart .vl{font-size:19px}.chart.small .ax,.chart.compact .ax{font-size:12px}.chart.compact .ax.nt{font-size:11px}.chart.compact .vl{font-size:12px}}
#tip{position:fixed;pointer-events:none;background:var(--dark);color:var(--bg);font:13px var(--sans);padding:4px 7px;display:none;z-index:9;max-width:280px}
`;
export const CHART_JS = `<div id="tip" role="status"></div><script>(()=>{const t=document.getElementById('tip');const show=(e,el)=>{t.textContent=el.dataset.tip;t.style.display='block';const r=el.getBoundingClientRect();const x=e&&e.clientX?e.clientX:r.left+r.width/2,y=e&&e.clientY?e.clientY:r.top;t.style.left=Math.min(innerWidth-290,x+12)+'px';t.style.top=(y-36)+'px'};document.querySelectorAll('[data-tip]').forEach(el=>{el.addEventListener('pointermove',e=>show(e,el));el.addEventListener('focus',()=>show(null,el));el.addEventListener('pointerleave',()=>t.style.display='none');el.addEventListener('blur',()=>t.style.display='none')})})()</script>`;
