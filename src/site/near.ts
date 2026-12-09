// "Near me": records with a location within 5 miles of a ZIP code's center point. Uses a static table of Census ZIP
// (ZCTA) points, so the ZIP is never sent to any outside service and is not stored by this site.
// Lists are ordered by distance only. Distance is a plain fact; it does not show exposure.
import { BASELINE_DATE, ECHO_YEARS } from "../baseline.ts";
import * as db from "./db.ts";
import { page, recordPath } from "./render.ts";
import { zipPoint, miles } from "./map.ts";
import { whatIs, term } from "./explain.ts";
import { esc, softCase, PARISH_LABEL, fmtDate, isoDate, slugify } from "./format.ts";
import { facilityPath } from "./bigpicture.ts";

const RADIUS = 5;
const band = (d: number) => (d < 1 ? "Under 1 mile" : d < 3 ? "1 to 3 miles" : "3 to 5 miles");
const mi = (d: number) => `${d.toFixed(1)} mi`;

export async function nearPage(u: URL) {
  const zip = (u.searchParams.get("zip") || "").trim().slice(0, 5);
  const form = `<form class="near" method="get" action="/near"><label>Louisiana ZIP code<input name="zip" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" value="${esc(zip)}" placeholder="70057" required></label><button type="submit">Show records nearby</button></form>`;
  const intro = `<h1>Records near a ZIP code</h1><p class="lead">Enter a Louisiana ZIP code to list the facilities, enforcement listings and incident reports whose recorded location is within ${RADIUS} miles of that ZIP code's center.</p>${form}
  <p class="note">Distance is measured in a straight line from the ZIP code's center point (U.S. Census Bureau) to the location listed in each record. Distance from a facility or report does not show exposure, and NRC locations are as given by callers. This site does not store the ZIP code you enter and sends it to no outside service.</p>`;
  if (!zip) return page({ title: "Records near a ZIP code", path: "/near", body: intro, description: "Find chemical release reports, enforcement listings and incident reports near a Louisiana ZIP code." });
  const pt = /^\d{5}$/.test(zip) ? zipPoint(zip) : undefined;
  if (!pt) return page({ title: "Records near a ZIP code", path: "/near", body: intro + `<p><strong>${esc(zip)}</strong> is not in the list of Louisiana ZIP code areas this site uses (2010 Census). Try a nearby ZIP code.</p>` });
  const since = BASELINE_DATE, echoSince = `${new Date().getUTCFullYear() - ECHO_YEARS}-01-01`;
  const near = await db.nearby(pt[0], pt[1], RADIUS, since, echoSince);
  const dist = (r: any) => miles(pt, [Number(r.lat), Number(r.lon)]);
  const fac = near.fac.map((r: any) => ({ ...r, d: dist(r) })).filter((r: any) => r.d <= RADIUS).sort((a: any, b: any) => a.d - b.d);
  const echo = near.echo.map((r: any) => ({ ...r, d: dist(r) })).filter((r: any) => r.d <= RADIUS).sort((a: any, b: any) => a.d - b.d);
  const nrc = near.nrc.map((r: any) => ({ ...r, d: dist(r) })).filter((r: any) => r.d <= RADIUS);
  const banded = (rows: any[], cell: (r: any) => string, cols: string) => {
    if (!rows.length) return `<p class="note">None within ${RADIUS} miles.</p>`;
    let cur = ""; return `<table><thead><tr><th class="n">Distance</th>${cols}</tr></thead><tbody>${rows.map(r => { const b = band(r.d); const head = b !== cur ? `<tr class="grp"><th colspan="9">${b}</th></tr>` : ""; cur = b; return head + `<tr><td class="n">${mi(r.d)}</td>${cell(r)}</tr>`; }).join("")}</tbody></table>`; };
  const body = `${intro}
  <h2>Facilities that filed TRI forms (${fac.length})</h2>${whatIs("tri")}
  ${banded(fac, r => `<td><a href="${facilityPath(r.trifd, r.facility_name)}">${esc(softCase(r.facility_name))}</a></td><td>${esc(PARISH_LABEL(r.parish).replace(" Parish", ""))}</td><td class="n">${r.chems}</td><td class="n">${r.last_year}</td>`, `<th>Facility</th><th>Parish</th><th class="n">Chemicals reported</th><th class="n">Latest TRI year</th>`)}
  <h2>Facilities with ${term("formal-action", "enforcement listings")} in EPA ECHO since ${echoSince.slice(0, 4)} (${echo.length})</h2>${whatIs("echo")}
  ${banded(echo, r => `<td><a href="/records?source=echo&amp;q=${encodeURIComponent(softCase(r.name))}">${esc(softCase(r.name))}</a></td><td class="n">${r.formal}</td><td class="n">${r.notices}</td>`, `<th>Facility (as named in ECHO)</th><th class="n">Formal actions</th><th class="n">Notices</th>`)}
  <h2>Reports to the National Response Center since ${since.slice(0, 4)} (${nrc.length})</h2>${whatIs("nrc")}
  ${nrc.length ? `<table><thead><tr><th>Date</th><th class="n">Distance</th><th>Near (as reported)</th><th>Material (as reported)</th></tr></thead><tbody>${nrc.slice(0, 200).map((r: any) => `<tr><td><a href="${esc(recordPath("nrc", r.seqnos, [r.incident_type, r.nearest_city, isoDate(r.incident_at)]))}">${fmtDate(r.incident_at)}</a></td><td class="n">${mi(r.d)}</td><td>${esc(softCase(r.nearest_city) || "")}</td><td>${esc(r.materials ? softCase(String(r.materials)) : "not listed")}</td></tr>`).join("")}</tbody></table>${nrc.length > 200 ? `<p class="note">Showing the 200 most recent.</p>` : ""}` : `<p class="note">None within ${RADIUS} miles with a location in the report.</p>`}
  <p class="note">Records without a location are not included: some NRC reports and ECHO facilities have none. Newest first for NRC reports; facilities by distance.</p>`;
  return page({ title: `Records near ZIP ${zip}`, path: "/near", body, description: `Facilities, enforcement listings and incident reports recorded within ${RADIUS} miles of ZIP code ${zip}, Louisiana.` });
}
