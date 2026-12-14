// Maps of the parishes this site covers, one per area (scope.ts), drawn by the site itself from public boundary data (no outside map service,
// so no third-party requests or cookies). Every dot is the same size: sizing by pounds would make the map a ranking.
// Facilities are TRI facilities at the location their TRI forms list; NRC reports sit where the caller placed them.
import { MAPS, LA_ZIPS, type Box } from "./geodata.ts";
import { esc, PARISH_LABEL, parishSlug } from "./format.ts";
import { AREAS, areaOf } from "../scope.ts";

export type MapPt = { lat: number; lon: number; kind: "fac" | "nrc"; label: string; href: string };
export const project = (box: Box, lat: number, lon: number): [number, number] =>
  [(lon - box.lon0) / (box.lon1 - box.lon0) * box.W, (box.lat1 - lat) / (box.lat1 - box.lat0) * box.H];
const inBox = (box: Box) => (p: MapPt) => p.lat >= box.lat0 && p.lat <= box.lat1 && p.lon >= box.lon0 && p.lon <= box.lon1;

function bbox(d: string) { const n = [...d.matchAll(/(-?[\d.]+),(-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
  const xs = n.map(p => p[0]), ys = n.map(p => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }

export function riverMap(o: { parish?: string; area?: string; points: MapPt[]; nrcYear?: string; id?: string }) {
  const areaKey = areaOf(o.parish)?.key ?? o.area ?? AREAS[0].key; const M = MAPS[areaKey]; const BOX = M.box, PARISH_PATHS = M.paths;
  const areaName = AREAS.find(a => a.key === areaKey)?.name ?? "";
  let vb = [0, 0, BOX.W, BOX.H];
  if (o.parish && PARISH_PATHS[o.parish]) { const [x0, y0, x1, y1] = bbox(PARISH_PATHS[o.parish]); const pad = Math.max(x1 - x0, y1 - y0) * 0.12;
    let w = x1 - x0 + 2 * pad, h = y1 - y0 + 2 * pad; const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (w < h * 1.35) w = h * 1.35; else if (h < w / 1.35) h = w / 1.35; // keep a landscape frame so tall parishes don't make a tall map
    vb = [cx - w / 2, cy - h / 2, w, h]; }
  const s = (vb[2] / BOX.W) * (o.parish ? 820 / 680 : 1); // keep strokes, dots and labels the same on-screen size when zoomed (zoomed map is drawn 680px wide)
  const pts = o.points.filter(inBox(BOX));
  const shapes = Object.entries(PARISH_PATHS).map(([p, d]) => `<a href="/parishes/${parishSlug(p)}"><path d="${d}" class="pa${o.parish === p ? " on" : ""}" style="stroke-width:${(0.8 * s).toFixed(2)}"><title>${esc(PARISH_LABEL(p))}</title></path></a>`).join("");
  const labels = Object.entries(M.labels).map(([p, [x, y]]) => `<text x="${x}" y="${y}" class="pl" style="font-size:${(13 * s * (!o.parish && areaKey !== AREAS[0].key ? 1.7 * Math.max(1, BOX.H / BOX.W) : 1)).toFixed(1)}px">${esc(PARISH_LABEL(p).replace(" Parish", ""))}</text>`).join("");
  const dot = (p: MapPt) => { const [x, y] = project(BOX, p.lat, p.lon);
    return `<a href="${esc(p.href)}" class="${p.kind}"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${((p.kind === "fac" ? 3.2 : 2.4) * s).toFixed(2)}" style="stroke-width:${(0.9 * s).toFixed(2)}"><title>${esc(p.label)}</title></circle></a>`; };
  const id = o.id || "m";
  const nFac = pts.filter(p => p.kind === "fac").length, nNrc = pts.filter(p => p.kind === "nrc").length;
  return `<figure class="map${o.parish ? " zoom" : ""}${!o.parish && areaKey !== AREAS[0].key ? " small" : ""}">
  <div class="mapkey"><span><i class="kfac"></i>TRI facilities (${nFac})</span>
  <label><input type="checkbox" id="${id}-nrc" class="nrct"> <i class="knrc"></i>NRC reports${o.nrcYear ? `, ${esc(o.nrcYear)}` : ""} (${nNrc})</label></div>
  <svg viewBox="${vb.map(v => v.toFixed(1)).join(" ")}"${!o.parish && BOX.H > BOX.W ? ` style="max-width:${Math.round(540 * BOX.W / BOX.H)}px"` : ""} role="img" aria-label="Map of the ${esc(areaName)}${o.parish ? `, ${esc(PARISH_LABEL(o.parish))}` : ""}, with ${nFac} TRI facilities${nNrc ? ` and ${nNrc} NRC report locations` : ""}">
  ${shapes}<path d="${M.water}" class="rv" style="stroke-width:${(2.2 * s).toFixed(2)}"/>${labels}
  <g class="L-nrc">${pts.filter(p => p.kind === "nrc").map(dot).join("")}</g><g class="L-fac">${pts.filter(p => p.kind === "fac").map(dot).join("")}</g></svg>
  <p class="how">How to read this: each dark dot is a facility that filed EPA TRI forms, at the location on its forms. Every dot is the same size; open a dot for its name. Tick "NRC reports" to show the places callers gave for incident reports. A location on this map does not show where any chemical traveled or who was exposed.</p>
  <p class="src">Sources: EPA TRI facility locations; National Response Center report locations as given by callers. Parish outlines: U.S. Census Bureau. Rivers: Natural Earth.</p></figure>`;
}

// ---------- Near me ----------
export const zipPoint = (zip: string) => LA_ZIPS[zip] as [number, number] | undefined;
export function miles(a: [number, number], b: [number, number]) {
  const R = 3958.8, r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLon = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const MAP_CSS = `.mapgrid h3.maparea{margin-top:22px}.mapgrid .how,.mapgrid .src{display:none}.mapgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 28px}@media (max-width:860px){.mapgrid{grid-template-columns:minmax(0,1fr)}}h3.maparea{font:600 .95rem var(--sans);margin:22px 0 4px}h3.maparea:first-child{margin-top:4px}figure.map{margin:8px 0 0}.map .src{font:12px/1.5 var(--sans);color:var(--muted);margin:6px 0 0}figure.map svg{width:100%;max-width:820px;height:auto;display:block;overflow:hidden}figure.map.zoom svg{max-width:680px}figure.map.small svg{max-width:540px}
.map .pa{fill:#f4f2e8;stroke:#8a877d}.map .pa.on{fill:#e6e2d2}.map a:hover .pa{fill:#ebe8da}.map .rv{fill:none;stroke:#9fb3c6;stroke-linejoin:round;stroke-linecap:round}
.map .pl{font-family:var(--sans);fill:var(--muted);text-anchor:middle;pointer-events:none;letter-spacing:.02em}
.map .fac circle{fill:#2b2b2b;stroke:#fffff8}.map .nrc circle{fill:#fffff8;stroke:var(--nrc)}.map a:hover circle{fill:var(--link)}
.map .L-nrc{display:none}.map:has(.nrct:checked) .L-nrc{display:inline}
.mapkey{display:flex;gap:6px 22px;flex-wrap:wrap;font:.85rem var(--sans);color:var(--muted);margin-bottom:6px}.mapkey i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;vertical-align:1px}
.mapkey .kfac{background:#2b2b2b}.mapkey .knrc{border:1.5px solid var(--nrc);width:7px;height:7px}.mapkey label{cursor:pointer}
form.near{display:flex;gap:10px;align-items:end;flex-wrap:wrap;font-family:var(--sans);margin:10px 0 6px}form.near label{display:flex;flex-direction:column;gap:3px;font-size:.8rem;color:var(--muted)}
form.near input{font:1rem var(--sans);padding:7px 9px;border:1px solid #c9c6ba;border-radius:2px;width:8em;background:#fff}form.near button{font:.92rem var(--sans);padding:8px 16px;border:1px solid var(--ink);background:var(--ink);color:var(--bg);border-radius:2px;cursor:pointer}`;
