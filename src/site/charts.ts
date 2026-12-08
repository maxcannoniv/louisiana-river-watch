// Server-rendered SVG charts. One series per chart (slot-1 blue), thin columns with 4px rounded tops,
// hairline grid, hover/focus tooltip via data-tip, and a table view under every chart.
import { esc } from "./format.ts";

export type Pt = { x: string; v: number | null; note?: string };
const compact = (n: number) => (Math.abs(n) >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1).replace(/\.0$/, "") + "M" : Math.abs(n) >= 1e4 ? Math.round(n / 1e3) + "K" : Math.round(n).toLocaleString("en-US"));
export const fmtVal = (n: number | null, unit = "") => (n === null ? "no data" : `${n.toLocaleString("en-US", { maximumFractionDigits: 0 })}${unit ? " " + unit : ""}`);

function niceMax(m: number) { if (m <= 4) return 4; const p = Math.pow(10, Math.floor(Math.log10(m))); for (const k of [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]) if (k * p >= m) return k * p; return 10 * p; }

// Column chart. `highlight` marks one x (e.g. latest year) for the direct label; other bars carry values in tooltip + table.
export function columns(pts: Pt[], o: { title: string; unit?: string; height?: number; caption?: string; labelAll?: boolean; small?: boolean; tableLabel?: string } ) {
  const H = o.height ?? (o.small ? 90 : 230), W = o.small ? 260 : 600, padL = o.small ? 4 : 46, padR = 8, padT = 18, padB = 24;
  const max = niceMax(Math.max(0, ...pts.map(p => p.v ?? 0)));
  const iw = W - padL - padR, ih = H - padT - padB, band = iw / Math.max(1, pts.length), bw = Math.min(o.small ? 18 : 28, band * 0.5);
  const y = (v: number) => padT + ih - (v / max) * ih;
  const ticks = o.small ? [] : [0, max / 2, max];
  const grid = ticks.map(t => `<line x1="${padL}" x2="${W - padR}" y1="${y(t)}" y2="${y(t)}" class="g"/><text x="${padL - 6}" y="${y(t) + 4}" class="ax" text-anchor="end">${compact(t)}</text>`).join("");
  const lastWithVal = [...pts].reverse().find(p => p.v !== null);
  const bars = pts.map((p, i) => {
    const cx = padL + band * i + band / 2, x0 = cx - bw / 2;
    const tip = `${p.x}: ${fmtVal(p.v, o.unit)}${p.note ? " (" + p.note + ")" : ""}`;
    let mark = "";
    if (p.v === null) mark = `<text x="${cx}" y="${y(0) - 4}" class="ax" text-anchor="middle">–</text>`;
    else if (p.v > 0) { const h = Math.max(1, (p.v / max) * ih), r = Math.min(4, h, bw / 2), top = y(p.v);
      mark = `<path class="bar${p.note ? " part" : ""}" d="M${x0},${y(0)} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x0 + bw - r} Q${x0 + bw},${top} ${x0 + bw},${top + r} V${y(0)} Z"/>`; }
    const label = p.v !== null && (o.labelAll || p === lastWithVal) && !(o.small && !o.labelAll && p !== lastWithVal) ? `<text x="${cx}" y="${y(p.v) - 5}" class="vl" text-anchor="middle">${compact(p.v)}</text>` : "";
    return `<g class="hit" tabindex="0" data-tip="${esc(tip)}"><rect x="${padL + band * i}" y="${padT}" width="${band}" height="${ih + padB}" fill="transparent"/>${mark}${label}<text x="${cx}" y="${H - 6}" class="ax" text-anchor="middle">${esc(p.x)}</text></g>`;
  }).join("");
  const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.title)}" class="chart${o.small ? " small" : ""}">${grid}<line x1="${padL}" x2="${W - padR}" y1="${y(0)}" y2="${y(0)}" class="base"/>${bars}</svg>`;
  const table = `<details class="tv"><summary>Show as table</summary><table><thead><tr><th>${esc(o.tableLabel || "Year")}</th><th class="n">${esc(o.unit ? o.unit[0].toUpperCase() + o.unit.slice(1) : "Value")}</th></tr></thead><tbody>${pts.map(p => `<tr><td>${esc(p.x)}${p.note ? ` <span class="note">(${esc(p.note)})</span>` : ""}</td><td class="n">${fmtVal(p.v)}</td></tr>`).join("")}</tbody></table></details>`;
  return `<figure class="fig">${o.small || !o.caption ? "" : `<figcaption class="note">${esc(o.caption)}</figcaption>`}${svg}${o.small ? "" : table}</figure>`;
}

// Inline horizontal bar for ranked lists (share of the top value).
export const meter = (v: number, max: number) => `<span class="meter" aria-hidden="true"><span style="width:${max > 0 ? Math.max(1, (v / max) * 100).toFixed(1) : 0}%"></span></span>`;

// Sparkline: tiny columns, earlier years light, latest year in the accent. A gap (no bar) means no data.
export function spark(pts: Pt[], label: string) {
  const W = 112, H = 34, n = pts.length, band = W / Math.max(1, n), bw = Math.min(12, band * 0.62), max = Math.max(1, ...pts.map(p => p.v ?? 0));
  const bars = pts.map((p, i) => { if (p.v === null || p.v <= 0) return `<rect x="${band * i + (band - bw) / 2}" y="${H - 1.5}" width="${bw}" height="1.5" fill="#d5dde5"/>`;
    const h = Math.max(2, (p.v / max) * (H - 2)), x = band * i + (band - bw) / 2, r = Math.min(2, h / 2);
    return `<path d="M${x},${H} V${H - h + r} Q${x},${H - h} ${x + r},${H - h} H${x + bw - r} Q${x + bw},${H - h} ${x + bw},${H - h + r} V${H} Z" fill="${i === n - 1 ? "#257de0" : "#b6d5f8"}"/>`; }).join("");
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(label)}: ${esc(pts.map(p => `${p.x} ${fmtVal(p.v)}`).join(", "))}">${bars}</svg>`;
}

export const CHART_CSS = `
.fig{margin:6px 0 0}.fig figcaption{margin:0 0 10px}svg.chart{width:100%;height:auto;display:block;overflow:visible}.chart.small{max-width:280px}
.chart .g{stroke:#edf1f5;stroke-width:1}.chart .base{stroke:#c9d3dd;stroke-width:1}.chart .bar{fill:#257de0}.chart .ax{font-size:12px;fill:#6b7c8d;font-variant-numeric:tabular-nums}.chart .vl{font-size:13px;fill:#191919;font-weight:600}.chart .bar.part{fill:#9dc8f7}
.chart .hit:hover .bar,.chart .hit:focus .bar{fill:#1b64be}.chart .hit:focus{outline:none}.chart .hit:focus rect{stroke:#1b64be;stroke-width:1}
details.tv{font-size:.85rem;margin-top:8px}details.tv summary{cursor:pointer;color:#5f7184;font-weight:600}details.tv table{max-width:420px}
.meter{display:inline-block;width:120px;height:8px;background:#e6eef9;border-radius:4px;vertical-align:middle;margin-right:8px}.meter span{display:block;height:8px;background:#257de0;border-radius:4px}
@media (max-width:860px){.chart .ax{font-size:19px}.chart .vl{font-size:20px}.chart.small .ax{font-size:12px}.chart.small .vl{font-size:13px}}
#tip{position:fixed;pointer-events:none;background:#191919;color:#fff;font-size:13px;padding:5px 8px;border-radius:4px;display:none;z-index:9;max-width:280px}
`;
export const CHART_JS = `<div id="tip" role="status"></div><script>(()=>{const t=document.getElementById('tip');const show=(e,el)=>{t.textContent=el.dataset.tip;t.style.display='block';const r=el.getBoundingClientRect();const x=e&&e.clientX?e.clientX:r.left+r.width/2,y=e&&e.clientY?e.clientY:r.top;t.style.left=Math.min(innerWidth-290,x+12)+'px';t.style.top=(y-36)+'px'};document.querySelectorAll('[data-tip]').forEach(el=>{el.addEventListener('pointermove',e=>show(e,el));el.addEventListener('focus',()=>show(null,el));el.addEventListener('pointerleave',()=>t.style.display='none');el.addEventListener('blur',()=>t.style.display='none')})})()</script>`;
