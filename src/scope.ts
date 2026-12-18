// Which parishes this site covers, grouped into areas. One list for the collector (ECHO, LDEQ EDMS, scope_parishes)
// and the site (copy, maps, area totals). Add a parish here, deploy, then run the backfill described in the README.
// Parish keys are the normalized names normParish() returns (upper case, "ST" without a period).

// place: how the area is named in a running list of places ("along the Mississippi River", "around Lake Charles").
export type Area = { key: string; name: string; short: string; parishes: string[]; reach: string; place: string };

export const AREAS: Area[] = [
  { key: "river", name: "Mississippi River parishes", short: "River parishes", place: "along the Mississippi River",
    reach: "along the Mississippi River from Pointe Coupee and West Feliciana parishes to the Gulf",
    parishes: ["POINTE COUPEE", "WEST FELICIANA", "EAST BATON ROUGE", "WEST BATON ROUGE", "IBERVILLE", "ASCENSION", "ST JAMES", "ST JOHN THE BAPTIST", "ST CHARLES", "JEFFERSON", "ORLEANS", "ST BERNARD", "PLAQUEMINES"] },
  { key: "lake-charles", name: "Lake Charles area", short: "Lake Charles area", place: "around Lake Charles",
    reach: "around Lake Charles and the Calcasieu River, in Calcasieu, Jefferson Davis and Cameron parishes",
    parishes: ["CALCASIEU", "JEFFERSON DAVIS", "CAMERON"] },
  { key: "houma", name: "Houma-Thibodaux area", short: "Houma-Thibodaux area", place: "Houma-Thibodaux",
    reach: "around Houma and Thibodaux, in Lafourche and Terrebonne parishes",
    parishes: ["LAFOURCHE", "TERREBONNE"] },
  { key: "alexandria", name: "Alexandria area", short: "Alexandria area", place: "Alexandria",
    reach: "around Alexandria, in Rapides Parish",
    parishes: ["RAPIDES"] },
  { key: "monroe", name: "Monroe area", short: "Monroe area", place: "Monroe",
    reach: "around Monroe, in Ouachita Parish",
    parishes: ["OUACHITA"] },
  { key: "shreveport", name: "Shreveport-Bossier City area", short: "Shreveport area", place: "Shreveport",
    reach: "around Shreveport and Bossier City, in Caddo and Bossier parishes",
    parishes: ["CADDO", "BOSSIER"] },
  { key: "delta", name: "Northeast delta parishes", short: "Northeast delta", place: "the northeast delta",
    reach: "in the northeast Louisiana delta, in Concordia, Tensas, Madison and East Carroll parishes",
    parishes: ["CONCORDIA", "TENSAS", "MADISON", "EAST CARROLL"] },
  // Added Dec 2026 to cover the whole state. Internal grouping only (see the note in the coverage memory: no visible areas).
  { key: "statewide", name: "Other Louisiana parishes", short: "Rest of Louisiana", place: "across the rest of Louisiana",
    reach: "across the rest of Louisiana",
    parishes: ["ACADIA", "ALLEN", "ASSUMPTION", "AVOYELLES", "BEAUREGARD", "BIENVILLE", "CALDWELL", "CATAHOULA", "CLAIBORNE", "DE SOTO", "EAST FELICIANA", "EVANGELINE", "FRANKLIN", "GRANT", "IBERIA", "JACKSON", "LAFAYETTE", "LASALLE", "LINCOLN", "LIVINGSTON", "MOREHOUSE", "NATCHITOCHES", "RED RIVER", "RICHLAND", "SABINE", "ST HELENA", "ST LANDRY", "ST MARTIN", "ST MARY", "ST TAMMANY", "TANGIPAHOA", "UNION", "VERMILION", "VERNON", "WASHINGTON", "WEBSTER", "WEST CARROLL", "WINN"] },
];

export const SCOPE_PARISHES: string[] = AREAS.flatMap(a => a.parishes);
export const areaOf = (parish: string | null | undefined): Area | undefined => AREAS.find(a => !!parish && a.parishes.includes(parish));
export const RIVER = AREAS[0];
// True once every one of Louisiana's 64 parishes is listed; site wording then says "Louisiana" instead of naming areas.
export const STATEWIDE = new Set(SCOPE_PARISHES).size === 64;

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty", ...["one", "two", "three", "four", "five", "six", "seven", "eight", "nine"].map(w => `twenty-${w}`), "thirty"];
export const N_WORD = (n: number) => WORDS[n] ?? String(n);
const word = N_WORD;
// "the 15 parishes this site covers", spelled out for reading: "the fifteen parishes this site covers".
export const COVERED = STATEWIDE ? "Louisiana's 64 parishes" : `the ${word(SCOPE_PARISHES.length)} parishes this site covers`;
export const COVERED_SHORT = STATEWIDE ? "all 64 parishes" : `the ${word(SCOPE_PARISHES.length)} covered parishes`;
export const N_PARISHES = SCOPE_PARISHES.length;
export const N_PARISHES_WORD = word(SCOPE_PARISHES.length);
export const listAnd = (xs: string[]) => xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`;
// One phrase naming every area in full: "along the Mississippi River from ...; around Lake Charles ...; and around Shreveport ...".
export const WHERE = STATEWIDE ? "in all 64 Louisiana parishes" : AREAS.length < 3 ? AREAS.map(a => a.reach).join(", and ") : `${AREAS.slice(0, -1).map(a => a.reach).join("; ")}; and ${AREAS.at(-1)!.reach}`;
// Short form for titles and descriptions: "along the Mississippi River and around Lake Charles, Houma-Thibodaux, Alexandria, Monroe and Shreveport".
export const PLACES = STATEWIDE ? "across Louisiana" : `${AREAS[0].place} and around ${listAnd(AREAS.slice(1).map(a => a.place.replace(/^around /, "")))}`;
// Area names as a list: "Mississippi River parishes, Lake Charles area, ... and Shreveport-Bossier City area".
// "in Louisiana along the Mississippi River and around ..." or, statewide, "across Louisiana".
export const IN_LA = STATEWIDE ? "across Louisiana" : `in Louisiana ${PLACES}`;
export const AREA_NAMES = listAnd(AREAS.map(a => a.name));

// EDMS spells parishes "St. James"; ECHO wants "ST. JAMES".
export const titleParish = (p: string) => p.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()).replace(/^St /, "St. ").replace(/ The /, " the ");
