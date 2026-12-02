// Zusatz für den Cloudflare-Worker "lukas-technology":
// 1. Karte "Kommt gleich" auf der Startseite  2. Klick-Demo unter /kommt-gleich
// Die Demo-Dateien kommen aus diesem (öffentlichen) Repo, fest auf einen Commit gesetzt, und landen beim
// ersten Abruf im KV-Speicher MEDIA. Neue Fassung: pushen und mit neuem Commit wieder einspielen.

const KARTE = `<article class="kg" aria-labelledby="h-kg">
      <div class="kg-kopf"><svg width="44" height="44" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#e8590c"/><path d="M32 12c-8.3 0-15 6.5-15 14.6C17 37.5 32 52 32 52s15-14.5 15-25.4C47 18.5 40.3 12 32 12z" fill="#fff"/><path d="M32 19v8.5l5.5 3.3" stroke="#e8590c" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg><h3 id="h-kg">Kommt gleich</h3><span class="kg-chip"><span lang="de">Prototyp</span><span lang="en">Prototype</span></span></div>
      <p><span lang="de"><strong>Kunden wissen, wann der Handwerker da ist.</strong> Der Betrieb tippt auf „Losgefahren“, der Kunde bekommt per SMS einen Link mit der Ankunftszeit. Gedacht für kleine Betriebe mit 1 bis 10 Leuten, ohne App für den Kunden.</span><span lang="en"><strong>Customers know when the tradesperson arrives.</strong> The business taps “On my way” and the customer gets a text message with a link showing the arrival time. Made for small businesses with 1 to 10 people, no app needed for the customer.</span></p>
      <div class="kg-knoepfe"><a class="btn btn-primary" href="/kommt-gleich"><span lang="de">Klick-Demo öffnen</span><span lang="en">Open click demo (German)</span></a><a class="btn btn-ghost" href="mailto:support@lukas-technology.com?subject=Kommt%20gleich"><span lang="de">Als Betrieb testen</span><span lang="en">Test it as a business</span></a></div>
    </article>

    `;

const STIL = `<style id="kg-stil">.kg{margin-top:16px;padding:clamp(24px,4vw,44px);border:1px solid var(--line-2);border-radius:var(--radius-lg);background:var(--bg-2);display:grid;gap:18px}.kg-kopf{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.kg h3{font-size:24px}.kg p{color:var(--ink-2);max-width:62ch}.kg strong{color:var(--ink);font-weight:600}.kg-chip{border:1px solid var(--line-2);border-radius:999px;padding:3px 12px;font-size:13px;font-weight:600}.kg-knoepfe{display:flex;flex-wrap:wrap;gap:10px}@media(max-width:520px){.kg-knoepfe .btn{width:100%}}</style>`;

const DEMO = `
// 02.12.2026: Klick-Demo "Kommt gleich"
const KG = __QUELLE__;
async function kgDatei(env, name) {
  const key = "kg:" + KG + name;
  let t = env.MEDIA ? await env.MEDIA.get(key, "arrayBuffer") : null;
  if (!t) {
    const r = await fetch(KG + name);
    if (!r.ok) return null;
    t = await r.arrayBuffer();
    if (env.MEDIA) await env.MEDIA.put(key, t);
  }
  return t;
}
async function kommtGleich(p, env, method) {
  const bild = p === "/media/kg-karte.jpg";
  const t = await kgDatei(env, bild ? "karte.jpg" : "kommt-gleich-demo.html");
  if (!t) return new Response("Die Demo wird gerade aktualisiert.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8", "retry-after": "60", ...SEC } });
  if (bild) return new Response(method === "HEAD" ? null : t, { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=86400", ...SEC } });
  const seite = new TextDecoder().decode(t).split('"karte.jpg"').join('"/media/kg-karte.jpg"');
  const html = '<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="description" content="Klick-Demo: Der Handwerker fährt los, der Kunde sieht live, wann er ankommt."><meta property="og:title" content="Kommt gleich – Klick-Demo"><meta property="og:description" content="Der Handwerker fährt los, der Kunde sieht live, wann er ankommt."><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px)}body{margin:0}[hidden]{display:none!important}</style></head><body>' + seite + "</body></html>";
  return new Response(method === "HEAD" ? null : html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=0, must-revalidate", "x-robots-tag": "noindex", "content-security-policy": CSP, ...SEC } });
}
`;

/** Nimmt den aktuellen Worker-Code und gibt ihn mit Zusatz zurück. Bricht ab, wenn eine Stelle nicht genau einmal passt. */
export function einbauen(code, commit) {
  const quelle = `https://raw.githubusercontent.com/Nlk0z/Handwerker-Ankunfts-Link/${commit}/demo/`;
  const ersetze = (alt, neu) => {
    if (code.split(alt).length !== 2) throw new Error("Stelle nicht eindeutig: " + alt.slice(0, 60));
    code = code.split(alt).join(neu);
  };
  if (code.includes("kommtGleich")) throw new Error("Zusatz ist schon eingebaut.");
  ersetze("export default {", DEMO.replace("__QUELLE__", JSON.stringify(quelle)) + "export default {");
  ersetze("    if (MEDIA_SRC[p])", '    if (p === "/kommt-gleich" || p === "/media/kg-karte.jpg") return kommtGleich(p, env, request.method);\n    if (MEDIA_SRC[p])');
  ersetze('html = html.replace("</head>", OVERRIDE + "</head>");',
    `html = html.replace("</head>", () => OVERRIDE + ${JSON.stringify(STIL)} + "</head>");\n    html = html.replace('<div class="more">', () => ${JSON.stringify(KARTE)} + '<div class="more">');`);
  return code;
}
