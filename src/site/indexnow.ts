// Tell Bing (and other IndexNow engines; DuckDuckGo and Yahoo use Bing's index) that pages are new or changed.
// Usage: INDEXNOW_KEY=... SITE_URL=https://louisianariverwatch.com bun src/site/indexnow.ts [/path ...]
// The site serves the key at /<key>.txt when INDEXNOW_KEY is set on the site service too. Only run once the pages are indexable.
import { TOPIC_PATHS } from "./render.ts";
const key = Bun.env.INDEXNOW_KEY, base = (Bun.env.SITE_URL || "https://louisianariverwatch.com").replace(/\/$/, "");
if (!key) throw new Error("Set INDEXNOW_KEY");
const paths = Bun.argv.slice(2).length ? Bun.argv.slice(2) : TOPIC_PATHS;
const res = await fetch("https://api.indexnow.org/indexnow", { method: "POST", headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(base).host, key, keyLocation: `${base}/${key}.txt`, urlList: paths.map(p => base + p) }) });
console.log(res.status, await res.text());
