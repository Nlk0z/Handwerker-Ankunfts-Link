import "server-only";
import { eins, query } from "./db";
import { entfernung, ORTE } from "./orte";

export type BetriebInfo = {
  id: string;
  name: string;
  gewerk: string | null;
  ort: string | null;
  beschreibung: string | null;
  website: string | null;
  schnitt: number | null;
  anzahl: number;
};

const BETRIEB = `
  SELECT b.id, b.name, b.gewerk, b.ort, b.beschreibung, b.website,
         avg(w.sterne)::float AS schnitt, count(w.id)::int AS anzahl
    FROM betrieb b LEFT JOIN bewertung w ON w.betrieb_id = b.id
   WHERE b.oeffentlich`;

/** Öffentliche Betriebe, nächste zuerst (Luftlinie zwischen den Ortsmitten). */
export async function betriebeSuchen(ort: string, gewerk?: string) {
  const alle = await query<BetriebInfo>(`${BETRIEB} AND ($1::text IS NULL OR b.gewerk = $1) GROUP BY b.id`, [gewerk ?? null]);
  return alle
    .map((b) => ({ ...b, km: b.ort && ORTE[b.ort] ? entfernung(ORTE[ort]!, ORTE[b.ort]!) : 999 }))
    .sort((a, b) => a.km - b.km || (b.schnitt ?? 0) - (a.schnitt ?? 0));
}

export async function betriebOeffentlich(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return undefined;
  return eins<BetriebInfo>(`${BETRIEB} AND b.id = $1 GROUP BY b.id`, [id]);
}

export type Anfrage = {
  id: string;
  betrieb_id: string;
  token: string;
  kunde_name: string;
  kunde_telefon: string;
  adresse: string;
  wunsch_datum: string;
  wunsch_zeit: "egal" | "vormittag" | "nachmittag";
  beschreibung: string;
  status: "neu" | "angenommen" | "abgelehnt";
  auftrag_id: string | null;
};

export const WUNSCHZEIT = { egal: "Uhrzeit egal", vormittag: "vormittags", nachmittag: "nachmittags" } as const;

const SPALTEN = `id, betrieb_id, token, kunde_name, kunde_telefon, adresse, wunsch_datum::text AS wunsch_datum,
  wunsch_zeit, beschreibung, status, auftrag_id`;

export async function neueAnfragen(betriebId: string) {
  return query<Anfrage>(`SELECT ${SPALTEN} FROM anfrage WHERE betrieb_id = $1 AND status = 'neu' ORDER BY erstellt_am`, [betriebId]);
}

export async function anfrageLaden(betriebId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return undefined;
  return eins<Anfrage>(`SELECT ${SPALTEN} FROM anfrage WHERE betrieb_id = $1 AND id = $2`, [betriebId, id]);
}

/** Sicht des Kunden über seinen geheimen Link. */
export async function anfragePerToken(token: string) {
  return eins<Anfrage & { betrieb_name: string; link_token: string | null }>(
    `SELECT a.*, a.wunsch_datum::text AS wunsch_datum, b.name AS betrieb_name, t.link_token
       FROM anfrage a JOIN betrieb b ON b.id = a.betrieb_id LEFT JOIN auftrag t ON t.id = a.auftrag_id
      WHERE a.token = $1`,
    [token],
  );
}

/** Schutz gegen Spam: 3 Anfragen pro Handynummer und 30 pro Betrieb in 24 Stunden. */
export async function zuVieleAnfragen(betriebId: string, telefon: string) {
  const z = await eins<{ nummer: number; betrieb: number }>(
    `SELECT count(*) FILTER (WHERE kunde_telefon = $2)::int AS nummer, count(*) FILTER (WHERE betrieb_id = $1)::int AS betrieb
       FROM anfrage WHERE erstellt_am > now() - interval '24 hours'`,
    [betriebId, telefon],
  );
  return (z?.nummer ?? 0) >= 3 || (z?.betrieb ?? 0) >= 30;
}
