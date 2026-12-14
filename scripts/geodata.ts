// Regenerates src/site/geodata.ts: one map per area in src/scope.ts (parish outlines, label points, water lines).
// Usage: bun scripts/geodata.ts <geojson-counties-fips.json> <ne_10m_rivers_lake_centerlines.geojson> <ne_10m_rivers_north_america.geojson>
//   counties: https://raw.githubusercontent.com/plotly/datasets/master/geojson-counties-fips.json (U.S. Census Bureau, 2010 cartographic)
//   rivers:   https://github.com/nvkelso/natural-earth-vector/tree/master/geojson (Natural Earth, public domain)
// ZIP points (LA_ZIPS) are carried over from the current file unchanged. Label points already in the file are kept
// (stored as lon/lat), and new parishes get the centroid of their largest polygon.
import { AREAS } from "../src/scope.ts";
import * as old from "../src/site/geodata.ts";

const [cf, rf, naf] = Bun.argv.slice(2);
if (!cf || !rf || !naf) { console.error("usage: bun scripts/geodata.ts counties.json rivers.json rivers_na.json"); process.exit(1); }
const counties = await Bun.file(cf).json(), rivers = await Bun.file(rf).json(), riversNa = await Bun.file(naf).json();

const key = (name: string) => name.toUpperCase().replace(/\./g, "").replace(/\s+/g, " ").trim();
type Ring = [number, number][];
const parishRings = new Map<string, Ring[]>();
for (const f of counties.features) {
  if (f.properties.STATE !== "22") continue;
  const g = f.geometry; const polys: Ring[][] = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
  parishRings.set(key(f.properties.NAME), polys.map(p => p[0])); // outer rings only (no holes in these parishes)
}

// Water lines per area, from Natural Earth (the 10m rivers file, or the North America supplement for smaller rivers).
const WATER: Record<string, { file: any; names: string[] }[]> = {
  river: [{ file: rivers, names: ["Mississippi"] }],
  "lake-charles": [{ file: riversNa, names: ["Calcasieu", "Mermentau"] }],
  houma: [{ file: rivers, names: ["Bayou Lafourche"] }],
  alexandria: [{ file: rivers, names: ["Red"] }],
  monroe: [{ file: riversNa, names: ["Ouachita"] }],
  shreveport: [{ file: rivers, names: ["Red"] }],
};
function lines(file: any, names: string[]): Ring[] {
  const out: Ring[] = [];
  for (const f of file.features) { if (!f.geometry || !names.includes(f.properties.name)) continue;
    const g = f.geometry; for (const c of g.type === "LineString" ? [g.coordinates] : g.coordinates) out.push(c); }
  return out;
}

// Douglas-Peucker in projected units.
function simplify(pts: [number, number][], tol: number): [number, number][] {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) { const [a, b] = stack.pop()!; let md = 0, mi = -1;
    const [x1, y1] = pts[a], [x2, y2] = pts[b]; const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy);
    for (let i = a + 1; i < b; i++) { // distance to the segment's line, or to the point when the ends meet (closed rings)
      const d = L ? Math.abs(dy * pts[i][0] - dx * pts[i][1] + x2 * y1 - y2 * x1) / L : Math.hypot(pts[i][0] - x1, pts[i][1] - y1); if (d > md) { md = d; mi = i; } }
    if (md > tol && mi > 0) { keep[mi] = 1; stack.push([a, mi], [mi, b]); } }
  return pts.filter((_, i) => keep[i]);
}
const area = (r: Ring) => Math.abs(r.reduce((s, [x, y], i) => { const [x2, y2] = r[(i + 1) % r.length]; return s + x * y2 - x2 * y; }, 0) / 2);
function centroid(r: Ring): [number, number] { let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < r.length; i++) { const [x, y] = r[i], [x2, y2] = r[(i + 1) % r.length]; const c = x * y2 - x2 * y; a += c; cx += (x + x2) * c; cy += (y + y2) * c; }
  return [cx / (3 * a), cy / (3 * a)]; }

// Label points from the current file (as lon/lat), so hand placements survive a new box.
const oldLabelLonLat = new Map<string, [number, number]>();
for (const m of Object.values(old.MAPS)) for (const [p, ll] of Object.entries(m.labelLonLat)) oldLabelLonLat.set(p, ll);

const r1 = (n: number) => Math.round(n * 10) / 10;
const maps: Record<string, any> = {};
for (const a of AREAS) {
  const rings = a.parishes.flatMap(p => { const r = parishRings.get(p); if (!r) throw new Error(`no outline for ${p}`); return r; });
  const all = rings.flat(); let lon0 = Math.min(...all.map(p => p[0])), lon1 = Math.max(...all.map(p => p[0])), lat0 = Math.min(...all.map(p => p[1])), lat1 = Math.max(...all.map(p => p[1]));
  const padX = (lon1 - lon0) * 0.012, padY = (lat1 - lat0) * 0.012; lon0 -= padX; lon1 += padX; lat0 -= padY; lat1 += padY;
  const k = Math.cos(((lat0 + lat1) / 2) * Math.PI / 180), W = 1000, H = Math.round(W * (lat1 - lat0) / ((lon1 - lon0) * k));
  const box = { lon0: +lon0.toFixed(4), lon1: +lon1.toFixed(4), lat0: +lat0.toFixed(4), lat1: +lat1.toFixed(4), W, H };
  const proj = ([lon, lat]: [number, number]): [number, number] => [(lon - box.lon0) / (box.lon1 - box.lon0) * W, (box.lat1 - lat) / (box.lat1 - box.lat0) * H];
  const path = (r: Ring, closed: boolean) => { const s = simplify(r.map(proj), 0.9); return "M" + s.map(([x, y]) => `${r1(x)},${r1(y)}`).join("L") + (closed ? "Z" : ""); };
  const paths: Record<string, string> = {}, labels: Record<string, [number, number]> = {}, labelLonLat: Record<string, [number, number]> = {};
  for (const p of a.parishes) {
    const rs = parishRings.get(p)!.filter(r => r.length > 3);
    paths[p] = rs.filter(r => area(r.map(proj)) > 2).map(r => path(r, true)).join("");
    const ll = oldLabelLonLat.get(p) ?? centroid(rs.slice().sort((x, y) => area(y) - area(x))[0]);
    labelLonLat[p] = [+ll[0].toFixed(4), +ll[1].toFixed(4)];
    const [x, y] = proj(ll); labels[p] = [Math.round(x), Math.round(y)];
  }
  // Keep only the stretches of water inside the box (plus a margin), so the path stays small.
  const mx = (box.lon1 - box.lon0) * 0.08, my = (box.lat1 - box.lat0) * 0.08;
  const inside = ([lon, lat]: [number, number]) => lon >= box.lon0 - mx && lon <= box.lon1 + mx && lat >= box.lat0 - my && lat <= box.lat1 + my;
  const runs: Ring[] = [];
  for (const l of (WATER[a.key] ?? []).flatMap(w => lines(w.file, w.names))) { let cur: Ring = [];
    for (const pt of l) { if (inside(pt)) cur.push(pt); else { if (cur.length > 1) runs.push(cur); cur = []; } }
    if (cur.length > 1) runs.push(cur); }
  const water = runs.map(l => path(l, false)).join("");
  maps[a.key] = { box, paths, labels, labelLonLat, water };
  console.log(`${a.key}: box ${JSON.stringify(box)}, ${Object.keys(paths).length} parishes, water ${water.length} chars`);
}

const out = `// Generated by scripts/geodata.ts (do not edit by hand). Sources:
// - Parish outlines: U.S. Census Bureau county boundaries (2010 cartographic), via plotly/datasets geojson-counties-fips.json, simplified.
// - Water lines: Natural Earth 1:10m rivers and lake centerlines, and the 1:10m North America rivers supplement (public domain), simplified.
// - ZIP locations: U.S. Census Bureau 2010 ZCTA internal points (INTPTLAT10/INTPTLON10) for Louisiana, via OpenDataDE/State-zip-code-GeoJSON.
// Projection: equirectangular, longitude scaled by cos(mid-latitude); each map's box maps lon/lat to its SVG viewBox. One map per area in scope.ts.
export type Box = { lon0: number; lon1: number; lat0: number; lat1: number; W: number; H: number };
export type AreaMap = { box: Box; paths: Record<string, string>; labels: Record<string, [number, number]>; labelLonLat: Record<string, [number, number]>; water: string };
export const MAPS: Record<string, AreaMap> = ${JSON.stringify(maps)};
export const LA_ZIPS: Record<string, [number, number]> = ${JSON.stringify(old.LA_ZIPS)};
`;
await Bun.write(new URL("../src/site/geodata.ts", import.meta.url), out);
console.log(`wrote src/site/geodata.ts (${out.length} bytes)`);
