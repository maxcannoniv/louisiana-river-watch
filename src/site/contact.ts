// Corrections / contact form. Submissions are stored privately in Postgres (table contact_messages)
// and never shown on the site. No email address is published.
// Each message opens its own short connection and closes it, so Postgres can sleep between messages (it wakes on connect).
import { esc } from "./format.ts";
import { connectPg } from "./snapshot.ts";

async function save(row: { topic: string; name: string | null; email: string | null; page_url: string | null; message: string; ip: string; user_agent: string }) {
  const sql = await connectPg(Bun.env.DATABASE_URL!, 4);
  try {
    await sql`CREATE TABLE IF NOT EXISTS contact_messages (
      id bigserial PRIMARY KEY, received_at timestamptz NOT NULL DEFAULT now(), topic text, name text, email text,
      page_url text, message text NOT NULL, ip text, user_agent text, handled boolean NOT NULL DEFAULT false)`;
    await sql`INSERT INTO contact_messages (topic, name, email, page_url, message, ip, user_agent)
      VALUES (${row.topic}, ${row.name}, ${row.email}, ${row.page_url}, ${row.message}, ${row.ip}, ${row.user_agent})`;
  } finally { await sql.close().catch(() => {}); }
}

const hits = new Map<string, number[]>();
function limited(ip: string) {
  const now = Date.now(), recent = (hits.get(ip) || []).filter(t => now - t < 3600_000);
  recent.push(now); hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 5;
}

// Spam protection: a hidden honeypot field and a minimum fill time drop simple bots silently.
// Cloudflare Turnstile is added when TURNSTILE_SITE_KEY and TURNSTILE_SECRET are set on the site service;
// without them the form works as before.
const TS_SITE = () => Bun.env.TURNSTILE_SITE_KEY || "";
const TS_SECRET = () => Bun.env.TURNSTILE_SECRET || "";
export const turnstileOn = () => !!(TS_SITE() && TS_SECRET());
const MIN_FILL_MS = 3000;

async function turnstileOk(token: string, ip: string): Promise<boolean> {
  if (!token || token.length > 2048) return false;
  const body = new URLSearchParams({ secret: TS_SECRET(), response: token });
  if (ip !== "unknown") body.set("remoteip", ip);
  try {
    const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body, signal: AbortSignal.timeout(8000) });
    const j: any = await r.json();
    if (!j.success) console.log(new Date().toISOString(), "contact turnstile rejected", (j["error-codes"] || []).join(","));
    return !!j.success;
  } catch (e) {
    // If Cloudflare cannot be reached, let the message through (honeypot and rate limit still apply) rather than block real people.
    console.error(new Date().toISOString(), "contact turnstile unreachable", e);
    return true;
  }
}

const TOPICS: [string, string][] = [["correction", "Report an error or correction"], ["question", "Question about the data"], ["other", "Other"]];

export function contactBody(state: "form" | "sent" | "error" = "form", msg = "", prefill: Record<string, string> = {}) {
  if (state === "sent") return `<div class="sent" role="status"><div><h1>Message sent</h1><p>Thank you. Your message was received${prefill.email ? `. Any reply will go to ${esc(prefill.email)}` : ""}. We review specific, verifiable claims against the source records and make corrections when warranted.</p></div></div><p class="cta"><a href="/">Back to the overview</a><a href="/contact">Send another message</a></p>`;
  const v = (k: string) => esc(prefill[k] || "");
  return `<h1>Contact and corrections</h1>
<p class="lead">To report a possible error, send the page URL, the relevant record or data field, and (if available) a link to the original agency source. We review specific, verifiable claims and make corrections when warranted; material corrections may be noted on the affected page with the date. See the <a href="/about#corrections">corrections policy</a>. You can also email <a href="mailto:contact@louisianariverwatch.com">contact@louisianariverwatch.com</a>.</p>
${state === "error" ? `<p class="err" role="alert"><strong>Not sent.</strong> ${esc(msg)}</p>` : ""}
<form method="post" action="/contact" class="contact">
<label>Topic<select name="topic">${TOPICS.map(([k, l]) => `<option value="${k}"${prefill.topic === k ? " selected" : ""}>${l}</option>`).join("")}</select></label>
<label>Page on this site (optional)<input name="page_url" maxlength="300" value="${v("page_url")}" placeholder="https://louisianariverwatch.com/records/..."></label>
<label>Message<textarea name="message" rows="8" maxlength="5000" required>${v("message")}</textarea></label>
<label>Your name (optional)<input name="name" maxlength="120" value="${v("name")}"></label>
<label>Your email, if you want a reply (optional)<input name="email" type="email" maxlength="200" value="${v("email")}"></label>
<label class="hp" aria-hidden="true">Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label>
<input type="hidden" name="t" value="${Date.now()}">
${turnstileOn() ? `<div class="cf-turnstile" data-sitekey="${esc(TS_SITE())}" data-action="contact"></div>` : ""}
<button type="submit">Send message</button>
<p class="note">What you send is stored privately and used only to review and answer your message. It is not published. See <a href="/about#privacy">Privacy</a>.</p>
</form>
<script>document.querySelector("form.contact").addEventListener("submit",function(){var b=this.querySelector("button");b.disabled=true;b.textContent="Sending…"});</script>${turnstileOn() ? `<script src="https://challenges.cloudflare.com/turnstile/v0/api.js" async defer></script>` : ""}`;
}

export const CONTACT_CSS = `form.contact{display:grid;gap:14px;max-width:640px}form.contact label{display:grid;gap:4px;font:.88rem var(--sans);color:var(--muted)}form.contact input,form.contact select,form.contact textarea{font:1rem var(--serif);color:var(--ink);padding:8px 10px;border:1px solid var(--field-line);border-radius:2px;background:var(--field)}form.contact input:hover,form.contact select:hover,form.contact textarea:hover{border-color:var(--ink2)}form.contact input:focus,form.contact select:focus,form.contact textarea:focus{border-color:var(--ink)}form.contact button:hover{background:var(--ink2)}form.contact button:active{transform:translateY(1px)}form.contact button{justify-self:start;padding:10px 22px;background:var(--ink);color:var(--bg);border:1px solid var(--ink);border-radius:2px;font:.95rem var(--sans);cursor:pointer}form.contact .hp{position:absolute;left:-9999px}form.contact button:disabled{opacity:.6;cursor:wait}.sent{border-left:3px solid var(--nrc);padding:6px 0 6px 20px;margin-bottom:22px}.sent h1{margin:0 0 6px;font-size:1.6rem}.sent p{margin:0}.err{border-left:3px solid var(--ink);padding:6px 0 6px 16px}`;

export async function handleContact(req: Request): Promise<{ state: "sent" | "error"; msg?: string; prefill?: Record<string, string> }> {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > 20000) return { state: "error", msg: "That message is too long." };
  const f = await req.formData().catch(() => null);
  if (!f) return { state: "error", msg: "The form could not be read. Please try again." };
  const g = (k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
  const d = { topic: g("topic", 20), name: g("name", 120), email: g("email", 200), page_url: g("page_url", 300), message: g("message", 5000) };
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  const t = Number(g("t", 20));
  if (g("website", 200) || (t > 0 && Date.now() - t < MIN_FILL_MS)) { // honeypot / too fast: quietly drop bots
    console.log(new Date().toISOString(), "contact dropped as bot");
    return { state: "sent" };
  }
  if (!d.message) return { state: "error", msg: "Please write a message.", prefill: d };
  if (limited(ip)) return { state: "error", msg: "Too many messages from this connection. Please try again later.", prefill: d };
  if (turnstileOn() && !(await turnstileOk(g("cf-turnstile-response", 4096), ip)))
    return { state: "error", msg: "The spam check did not go through. Please complete the check above the Send button and try again.", prefill: d };
  const topic = TOPICS.some(([k]) => k === d.topic) ? d.topic : "other";
  await save({ topic, name: d.name || null, email: d.email || null, page_url: d.page_url || null, message: d.message, ip, user_agent: (req.headers.get("user-agent") || "").slice(0, 300) });
  console.log(new Date().toISOString(), "contact message received", topic);
  await notify(topic, d).catch(e => console.error("contact notify failed", e));
  return { state: "sent", prefill: { email: okAddr(d.email) ? d.email : "" } };
}

const okAddr = (e: string) => /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(e);

// Optional: email a copy to contact@ through Resend when RESEND_API_KEY is set on the site service.
async function notify(topic: string, d: Record<string, string>) {
  const key = Bun.env.RESEND_API_KEY; if (!key) return;
  const to = Bun.env.CONTACT_TO || "contact@louisianariverwatch.com";
  const okEmail = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(d.email);
  const text = [`Topic: ${topic}`, `Page: ${d.page_url || "-"}`, `Name: ${d.name || "-"}`, `Email: ${d.email || "-"}`, "", d.message].join("\n");
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from: "River Watch site form <form@louisianariverwatch.com>", to: [to], subject: `Site form (${topic}): ${d.message.slice(0, 60).replace(/\s+/g, " ")}`, text, ...(okEmail ? { reply_to: d.email } : {}) }) });
  if (!r.ok) console.error("contact notify status", r.status, (await r.text()).slice(0, 200));
}
