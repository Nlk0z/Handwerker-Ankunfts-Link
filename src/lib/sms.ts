import "server-only";
import { eins, query } from "./db";

/**
 * Kosten-Bremse: SMS kosten echtes Geld. Höchstens so viele SMS pro Auftrag (alle Typen)
 * und pro Betrieb am Tag. Darüber wird nichts verschickt, nur als Fehler protokolliert.
 */
export const SMS_MAX_PRO_AUFTRAG = 10;
export const SMS_MAX_PRO_BETRIEB_TAG = 200;

async function smsLimitErreicht(auftragId: string) {
  const z = await eins<{ auftrag: number; betrieb: number }>(
    `SELECT
       (SELECT count(*)::int FROM benachrichtigung WHERE auftrag_id = $1 AND status <> 'fehler') AS auftrag,
       (SELECT count(*)::int FROM benachrichtigung n JOIN auftrag a ON a.id = n.auftrag_id
         WHERE a.betrieb_id = (SELECT betrieb_id FROM auftrag WHERE id = $1)
           AND n.status <> 'fehler' AND n.gesendet_am > now() - interval '24 hours') AS betrieb`,
    [auftragId],
  );
  return (z?.auftrag ?? 0) >= SMS_MAX_PRO_AUFTRAG || (z?.betrieb ?? 0) >= SMS_MAX_PRO_BETRIEB_TAG;
}

/** SMS an den Kunden */
export type KundenSmsTyp = "losgefahren" | "bald_da" | "verspaetung";
/** Alle SMS-Typen; "anruf_wunsch" geht an den eigenen Monteur. */
export type SmsTyp = KundenSmsTyp | "anruf_wunsch";

/**
 * Schickt eine SMS über seven.io und protokolliert sie.
 * Ohne SEVEN_API_KEY wird nichts verschickt (Demo): die SMS erscheint nur in der App.
 */
export async function sendeSms(opts: {
  auftragId: string;
  typ: SmsTyp;
  an: string;
  text: string;
  absender?: string | null;
}) {
  const key = process.env.SEVEN_API_KEY;
  let status: "demo" | "gesendet" | "fehler" = "demo";
  let anbieterId: string | null = null;
  let fehler: string | null = null;

  if (await smsLimitErreicht(opts.auftragId)) {
    status = "fehler";
    fehler = "SMS-Limit erreicht – nicht verschickt";
  } else if (key) {
    try {
      const res = await fetch("https://gateway.seven.io/api/sms", {
        method: "POST",
        headers: { "X-Api-Key": key, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          to: opts.an,
          text: opts.text,
          // Absender: max. 11 Zeichen, nur Buchstaben/Ziffern
          from: (opts.absender || "Handwerker").replace(/[^A-Za-z0-9]/g, "").slice(0, 11) || "Handwerker",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { success?: string; messages?: { id?: string }[] };
      if (res.ok && (data.success === "100" || data.success === "101")) {
        status = "gesendet";
        anbieterId = data.messages?.[0]?.id ?? null;
      } else {
        status = "fehler";
        fehler = `seven.io Antwort ${res.status}: ${JSON.stringify(data).slice(0, 300)}`;
      }
    } catch (e) {
      status = "fehler";
      fehler = String(e).slice(0, 300);
    }
  } else {
    console.log(`[Demo-SMS an ${opts.an}] ${opts.text}`);
  }

  await query(
    `INSERT INTO benachrichtigung (auftrag_id, typ, text, status, anbieter_id, fehler)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [opts.auftragId, opts.typ, opts.text, status, anbieterId, fehler],
  );
  return status;
}
