// One map of Louisiana (every parish; those not in scope.ts are shaded), drawn by the site itself from public boundary data (no outside map service,
// so no third-party requests or cookies). Every dot is the same size: sizing by pounds would make the map a ranking.
// Facilities are TRI facilities at the location their TRI forms list; NRC reports sit where the caller placed them.
import { MAPS, LA_ZIPS, type Box } from "./geodata.ts";
import { esc, PARISH_LABEL, parishSlug } from "./format.ts";
import { SCOPE_PARISHES, STATEWIDE } from "../scope.ts";

export type MapPt = { lat: number; lon: number; kind: "fac" | "nrc"; label: string; href: string };
export const project = (box: Box, lat: number, lon: number): [number, number] =>
  [(lon - box.lon0) / (box.lon1 - box.lon0) * box.W, (box.lat1 - lat) / (box.lat1 - box.lat0) * box.H];
const inBox = (box: Box) => (p: MapPt) => p.lat >= box.lat0 && p.lat <= box.lat1 && p.lon >= box.lon0 && p.lon <= box.lon1;

function bbox(d: string) { const n = [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
  const xs = n.map(p => p[0]), ys = n.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }

// brief: home-page form (Max's spec, 2026-12-16): both layers toggle, NRC shown by default, and one caption line instead of the paragraph.
export function riverMap(o: { parish?: string; points: MapPt[]; nrcYear?: string; id?: string; brief?: boolean }) {
  const M = MAPS.la, BOX = M.box;
  // Census spells it "La Salle"; the collector's parish key (normParish) is "LASALLE".
  const PARISH_PATHS: Record<string, string> = Object.fromEntries(Object.entries(M.paths).map(([p, d]) => [p === "LA SALLE" ? "LASALLE" : p, d]));
  let vb = [0, 0, BOX.W, BOX.H];
  if (o.parish && PARISH_PATHS[o.parish]) { const [x0, y0, x1, y1] = bbox(PARISH_PATHS[o.parish]); const pad = Math.max(x1 - x0, y1 - y0) * 0.12;
    let w = x1 - x0 + 2 * pad, h = y1 - y0 + 2 * pad; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (w < h * 1.35) w = h * 1.35; else if (h < w / 1.35) h = w / 1.35; // keep a landscape frame so tall parishes don't make a tall map
    vb = [cx - w / 2, cy - h / 2, w, h]; }
  const s = (vb[2] / BOX.W) * (o.parish ? 820 / 680 : 1); // keep strokes, dots and labels the same on-screen size when zoomed (zoomed map is drawn 680px wide)
  const pts = o.points.filter(inBox(BOX));
  // Every Louisiana parish is drawn; parishes this site does not cover yet are shaded darker and not linked.
  const covered = new Set(SCOPE_PARISHES);
  const shapes = Object.entries(PARISH_PATHS).map(([p, d]) => covered.has(p)
    ? `<a href="/parishes/${parishSlug(p)}"><path d="${d}" class="pa${o.parish === p ? " on" : ""}" style="stroke-width:${(0.8 * s).toFixed(2)}"><title>${esc(PARISH_LABEL(p))}</title></path></a>`
    : `<path d="${d}" class="pa off" style="stroke-width:${(0.8 * s).toFixed(2)}"><title>${esc(PARISH_LABEL(p))}: not covered yet</title></path>`).join("");
  const labels = Object.entries(M.labels).map(([p, xy]) => [p === "LA SALLE" ? "LASALLE" : p, xy] as [string, number[]]).filter(([p]) => covered.has(p))
    .map(([p, [x, y]]) => `<text x="${x}" y="${y}" class="pl" style="font-size:${((o.parish ? 13 : 9.5) * s).toFixed(1)}px">${esc(PARISH_LABEL(p).replace(" Parish", ""))}</text>`).join("");
  const dot = (p: MapPt) => { const [x, y] = project(BOX, p.lat, p.lon); const r = (p.kind === "fac" ? 3.2 : 2.4) * s * (o.parish ? 1 : 0.8);
    return `<a href="${esc(p.href)}" class="${p.kind}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" style="stroke-width:${(0.9 * s).toFixed(2)}"><title>${esc(p.label)}</title></circle></a>`; };
  const id = o.id || "m";
  const nFac = pts.filter(p => p.kind === "fac").length, nNrc = pts.filter(p => p.kind === "nrc").length;
  return `<figure class="map${o.parish ? " zoom" : ""}">
  <div class="mapkey">${o.brief ? `<label><input type="checkbox" id="${id}-fac" class="fact" checked> <i class="kfac"></i>TRI plants (${nFac})</label>` : `<span><i class="kfac"></i>TRI facilities (${nFac})</span>`}
  <label><input type="checkbox" id="${id}-nrc" class="nrct"${o.brief ? " checked" : ""}> <i class="knrc"></i>${o.brief ? "Incident calls" : "NRC reports"}${o.nrcYear ? `, ${esc(o.nrcYear)}` : ""} (${nNrc})</label>${STATEWIDE ? "" : `<span><i class="koff"></i>Parish not covered yet</span>`}</div>
  <svg viewBox="${vb.map(v => v.toFixed(1)).join(" ")}" role="img" aria-label="Map of Louisiana${o.parish ? `, zoomed to ${esc(PARISH_LABEL(o.parish))}` : ""}, with ${nFac} TRI facilities${nNrc ? ` and ${nNrc} NRC report locations` : ""}${STATEWIDE ? "" : "; parishes not covered yet are shaded"}">
  ${shapes}<path d="${M.water}" class="rv" style="stroke-width:${((o.parish ? 2.2 : 1.6) * s).toFixed(2)}"/>${labels}
  <g class="L-nrc">${pts.filter(p => p.kind === "nrc").map(dot).join("")}</g><g class="L-fac">${pts.filter(p => p.kind === "fac").map(dot).join("")}</g></svg>
  ${o.brief ? `<p class="src">Locations show where reports were filed, not chemical spread or exposure. Every dot is the same size. Sources: EPA TRI; National Response Center (locations as given by callers); U.S. Census Bureau; Natural Earth.</p>` : `<p class="how">How to read this: each dark dot is a facility that filed EPA TRI forms, at the location on its forms. Every dot is the same size; open a dot for its name. Tick "NRC reports" to show the places callers gave for incident reports.${STATEWIDE ? "" : " Shaded parishes are not covered by this site yet."} A location on this map does not show where any chemical traveled or who was exposed.</p>
  <p class="src">Sources: EPA TRI facility locations; National Response Center report locations as given by callers. Parish outlines: U.S. Census Bureau. Rivers: Natural Earth.</p>`}</figure>`;
}
// ---------- Near me ----------
export const zipPoint = (zip: string) => LA_ZIPS[zip] as [number, number] | undefined;
export function miles(a: [number, number], b: [number, number]) {
  const R = 3958.8, r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const MAP_CSS = `h3.maparea{margin-top:22px}.mapgrid .how,.mapgrid .src{display:none}.mapgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 28px}@media (max-width:860px){.mapgrid{grid-template-columns:minmax(0,1fr)}}h3.maparea{font:600 .95rem var(--sans);margin:22px 0 4px}h3.maparea:first-child{margin-top:4px}figure.map{margin:8px 0 0}.map .src{font:12px/1.5 var(--sans);color:var(--muted);margin:6px 0 0}figure.map svg{width:100%;max-width:820px;height:auto;display:block;overflow:hidden}figure.map.zoom svg{max-width:680px}
.map .pa{fill:var(--parish);stroke:var(--axis)}.map .pa.on{fill:var(--parish-on)}.map a:hover .pa{fill:var(--parish-hover)}.pa.off{fill:var(--parish-off)}.map .rv{fill:none;stroke:var(--river);stroke-linejoin:round;stroke-linecap:round}
.map .pl{font-family:var(--sans);fill:var(--muted);text-anchor:middle;pointer-events:none}
.map .fac circle{fill:var(--dark);stroke:var(--bg)}.map .nrc circle{fill:var(--bg);stroke:var(--nrc)}.map a:hover circle{fill:var(--link)}
.map .L-nrc{display:none}.map:has(.nrct:checked) .L-nrc{display:inline}.map:has(.fact:not(:checked)) .L-fac{display:none}
.mapkey{display:flex;gap:6px 22px;flex-wrap:wrap;font:.85rem var(--sans);color:var(--muted);margin-bottom:6px}.mapkey i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;vertical-align:1px}
.mapkey .kfac{background:var(--dark)}.mapkey .knrc{border:1.5px solid var(--nrc);width:7px;height:7px}.mapkey .koff{background:var(--parish-off);border-radius:1px;width:10px;height:10px;vertical-align:-1px}.mapkey label{cursor:pointer}
form.near{display:flex;gap:10px;align-items:end;flex-wrap:wrap;font-family:var(--sans);margin:10px 0 6px}form.near label{display:flex;flex-direction:column;gap:3px;font-size:.8rem;color:var(--muted)}
form.near input{font:1rem var(--sans);padding:7px 9px;border:1px solid var(--field-line);border-radius:2px;width:8em;background:var(--field)}form.near button{font:.92rem var(--sans);padding:8px 16px;border:1px solid var(--ink);background:var(--ink);color:var(--bg);border-radius:2px;cursor:pointer}`;
