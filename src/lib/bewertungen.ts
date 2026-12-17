import "server-only";
import { eins, query } from "./db";
import { sauber } from "./schutz";

export const BEWERTUNG_MAX = 500;

export type Bewertung = { id: string; sterne: number; text: string | null; name: string | null; erstellt_am: Date };

export async function bewertungenZumBetrieb(betriebId: string) {
  return query<Bewertung>(
    `SELECT id, sterne, text, name, erstellt_am FROM bewertung WHERE betrieb_id = $1 ORDER BY erstellt_am DESC LIMIT 50`,
    [betriebId],
  );
}

export async function bewertungZumAuftrag(auftragId: string) {
  return eins<Bewertung>(`SELECT id, sterne, text, name, erstellt_am FROM bewertung WHERE auftrag_id = $1`, [auftragId]);
}

/** Pro erledigtem Auftrag genau eine Bewertung. Gibt einen Fehlertext zurück oder null. */
export async function bewertungSpeichern(
  auftrag: { id: string; betrieb_id: string },
  b: { sterne?: unknown; text?: unknown; name?: unknown },
) {
  const sterne = Number(b.sterne);
  if (!Number.isInteger(sterne) || sterne < 1 || sterne > 5) return "Bitte 1 bis 5 Sterne auswählen.";
  const text = sauber(String(b.text ?? ""), 10_000);
  const name = sauber(String(b.name ?? ""), 40);
  if (text.length > BEWERTUNG_MAX) return `Höchstens ${BEWERTUNG_MAX} Zeichen.`;
  const neu = await eins(
    `INSERT INTO bewertung (betrieb_id, auftrag_id, sterne, text, name) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (auftrag_id) DO NOTHING RETURNING id`,
    [auftrag.betrieb_id, auftrag.id, sterne, text || null, name || null],
  );
  return neu ? null : "Dieser Auftrag wurde schon bewertet.";
}
