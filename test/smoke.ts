import { normParish, mdy, excelDate, parseCSV, mapTri, readXlsx, mapNrc, ensureSchema } from "../src/collector.ts";
import { sql } from "bun";
const cases = ["ST. CHARLES PARISH","E. BATON ROUGE","W. BATON ROUGE","ST JOHN","St. John the Baptist","BRETON SOUND AREA","Saint James","JEFFERSON","Jefferson Davis","DESOTO","Orleans Parish",""];
console.log(cases.map(c=>`${c} -> ${normParish(c)}`).join("\n"));
console.log(mdy("07/17/2025"), excelDate("45678.5"), excelDate("2024-11-19 05:00:00"));
const csv = `1. YEAR,2. TRIFD,3. FRS ID,4. FACILITY NAME,6. CITY,7. COUNTY,12. LATITUDE,13. LONGITUDE,36. DOC_CTRL_NUM,37. CHEMICAL,40. CAS#,46. CARCINOGEN,50. UNIT OF MEASURE,51. 5.1 - FUGITIVE AIR,52. 5.2 - STACK AIR,53. 5.3 - WATER,ON-SITE RELEASE TOTAL
2023,70057NNCRBHWY31,110018861793,"ST CHARLES OPERATIONS (TAFT/STAR) UNION CARBIDE CORP",HAHNVILLE,ST. CHARLES PARISH,29.97,-90.45,1323000000001,"Ammonia",7664-41-7,NO,Pounds,100,200,12534,12834
2024,70057NNCRBHWY31,110018861793,"ST CHARLES OPERATIONS (TAFT/STAR) UNION CARBIDE CORP",HAHNVILLE,ST. CHARLES PARISH,29.97,-90.45,1324222834780,"1,4-Dioxane",123-91-1,YES,Pounds,55557,6367,25651,87575
2024,70057NNCRBHWY31,110018861793,"ST CHARLES OPERATIONS (TAFT/STAR) UNION CARBIDE CORP",HAHNVILLE,ST. CHARLES PARISH,29.97,-90.45,1324000000002,"Ammonia",7664-41-7,NO,Pounds,100,200,31592,31892
`;
const tri = mapTri(parseCSV(csv)); console.log(tri.length, tri[1].chemical, tri[1].parish, tri[1].water, tri[1].carcinogen);
const x = readXlsx(new Uint8Array(await Bun.file(new URL("./fixtures/nrc.xlsx", import.meta.url)).arrayBuffer())); console.log(x.names);
const n = mapNrc(x, 2024); console.log(n.incidents.length, n.incidents.map(i=>[i.seqnos,i.parish,i.incident_at,i.lat,i.lon].join("|")), n.materials.length, n.materials[0], [...n.unmatched]);
await ensureSchema();
const up = async (t:string, rows:any[], k:string) => { const cols=Object.keys(rows[0]); await sql`INSERT INTO ${sql(t)} ${sql(rows,...cols)} ON CONFLICT (${sql(k)}) DO UPDATE SET ${sql.unsafe(cols.filter(c=>c!==k).map(c=>`${c}=EXCLUDED.${c}`).join(","))}`; };
await up("tri_releases", tri, "doc_ctrl_num"); await up("tri_releases", tri, "doc_ctrl_num");
await up("nrc_incidents", n.incidents, "seqnos"); await up("nrc_materials", n.materials, "id");
console.log(await sql`SELECT * FROM flags_tri_yoy`);
console.log(await sql`SELECT * FROM ts_nrc_parish_month`);
console.log(await sql`SELECT source, record_date, parish, subject, detail FROM feed ORDER BY record_date`);
await sql.close();
