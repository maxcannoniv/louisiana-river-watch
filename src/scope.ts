// Which parishes this site covers, grouped into areas. One list for the collector (ECHO, LDEQ EDMS, scope_parishes)
// and the site (copy, maps, area totals). Add a parish here, deploy, then run the backfill described in the README.
// Parish keys are the normalized names normParish() returns (upper case, "ST" without a period).

export type Area = { key: string; name: string; short: string; parishes: string[]; reach: string };

export const AREAS: Area[] = [
  { key: "river", name: "Mississippi River parishes", short: "River parishes",
    reach: "along the Mississippi River from Pointe Coupee and West Feliciana parishes to the Gulf",
    parishes: ["POINTE COUPEE", "WEST FELICIANA", "EAST BATON ROUGE", "WEST BATON ROUGE", "IBERVILLE", "ASCENSION", "ST JAMES", "ST JOHN THE BAPTIST", "ST CHARLES", "JEFFERSON", "ORLEANS", "ST BERNARD", "PLAQUEMINES"] },
  { key: "lake-charles", name: "Lake Charles area", short: "Lake Charles area",
    reach: "around Lake Charles and the Calcasieu River, in Calcasieu and Cameron parishes",
    parishes: ["CALCASIEU", "CAMERON"] },
];

export const SCOPE_PARISHES: string[] = AREAS.flatMap(a => a.parishes);
export const areaOf = (parish: string | null | undefined): Area | undefined => AREAS.find(a => !!parish && a.parishes.includes(parish));
export const RIVER = AREAS[0];

const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen", "twenty"];
export const N_WORD = (n: number) => WORDS[n] ?? String(n);
const word = N_WORD;
// "the 15 parishes this site covers", spelled out for reading: "the fifteen parishes this site covers".
export const COVERED = `the ${word(SCOPE_PARISHES.length)} parishes this site covers`;
export const COVERED_SHORT = `the ${word(SCOPE_PARISHES.length)} covered parishes`;
export const N_PARISHES = SCOPE_PARISHES.length;
export const N_PARISHES_WORD = word(SCOPE_PARISHES.length);
// One sentence naming the areas: "the Mississippi River parishes from ... and the Lake Charles area".
export const WHERE = `${AREAS.map(a => `${a.reach}`).join(", and ")}`;

// EDMS spells parishes "St. James"; ECHO wants "ST. JAMES".
export const titleParish = (p: string) => p.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()).replace(/^St /, "St. ").replace(/ The /, " the ");
