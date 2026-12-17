import "server-only";
import { passwortHash } from "./auth";
import { heute, ZONE } from "./format";
import { gueltigBis, neuerToken } from "./auftraege";

type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

export const DEMO_LOGIN = { email: "demo@lukas-technology.de", passwort: "demo1234" };

/**
 * Beim ersten Start der Demo-Datenbank: Beispielbetrieb anlegen.
 * Bei jedem Start: Hat der Beispielbetrieb heute noch keine Aufträge, kommen frische dazu
 * (so ist die Vorführung nie leer). Andere Tage bleiben unverändert.
 */
export async function seedDemo(query: Query) {
  const vorhanden = await query(`SELECT 1 FROM mitarbeiter LIMIT 1`);
  if (!vorhanden.length) await betriebAnlegen(query);
  await auftraegeFuerHeute(query);
  await suchbetriebeAnlegen(query);
}

/** Erfundene Betriebe und Bewertungen, damit die Kundensuche in der Demo etwas zeigt. Nur einmal. */
async function suchbetriebeAnlegen(query: Query) {
  const [chef] = await query<{ betrieb_id: string }>(`SELECT betrieb_id FROM mitarbeiter WHERE email = $1`, [DEMO_LOGIN.email]);
  if (!chef) return;
  // Gibt es schon Beispiel-Bewertungen (ohne Auftrag), ist alles angelegt
  if ((await query(`SELECT 1 FROM bewertung WHERE auftrag_id IS NULL LIMIT 1`)).length) return;

  await query(
    `UPDATE betrieb SET oeffentlich = true, gewerk = 'Elektro', ort = 'Roth',
            beschreibung = 'Steckdosen, Licht, Sicherungskasten und Wallbox. Kleine Aufträge willkommen.' WHERE id = $1`,
    [chef.betrieb_id],
  );
  const bewerten = async (id: string, liste: [number, string, string][]) => {
    for (const [sterne, name, text] of liste) {
      await query(`INSERT INTO bewertung (betrieb_id, sterne, name, text) VALUES ($1,$2,$3,$4)`, [id, sterne, name, text]);
    }
  };
  await bewerten(chef.betrieb_id, [
    [5, "Sandra K.", "Kam genau zur angezeigten Zeit. Sehr praktisch!"],
    [4, "Familie B.", "Saubere Arbeit, kleine Verspätung wurde gemeldet."],
    [5, "Uwe M.", "Freundlich und schnell."],
  ]);
  const weitere: [string, string, string, string, [number, string, string][]][] = [
    ["Musterbad Heizung & Sanitär", "Heizung & Sanitär", "Büchenbach", "Heizungswartung, Bäder und Rohrbruch.", [[5, "Karin L.", "Heizung läuft wieder, top."], [4, "Jens P.", "Gute Beratung."]]],
    ["Farbwerk Muster", "Maler", "Schwabach", "Innenräume, Fassaden und Tapeten.", [[5, "Petra S.", "Sehr ordentlich gearbeitet."], [3, "Timo R.", "Ergebnis gut, Termin wurde einmal verschoben."]]],
    ["Schreinerei Beispiel", "Schreiner", "Hilpoltstein", "Möbel nach Maß, Türen und Reparaturen.", [[5, "Anna W.", "Wunderschöner Tisch."]]],
    ["Gartenbau Muster", "Garten", "Rednitzhembach", "Hecken, Rasen und Pflaster.", []],
  ];
  for (const [name, gewerk, ort, beschreibung, liste] of weitere) {
    const [b] = await query<{ id: string }>(
      `INSERT INTO betrieb (name, gewerk, ort, beschreibung, oeffentlich) VALUES ($1,$2,$3,$4,true) RETURNING id`,
      [name, gewerk, ort, beschreibung],
    );
    await bewerten(b!.id, liste);
  }
}

async function betriebAnlegen(query: Query) {
  const [b] = await query<{ id: string }>(
    `INSERT INTO betrieb (name, telefon) VALUES ($1, $2) RETURNING id`,
    ["Elektro Maier", "+499171123456"],
  );
  const hash = await passwortHash(DEMO_LOGIN.passwort);
  await query(
    `INSERT INTO mitarbeiter (betrieb_id, name, email, passwort_hash, rolle, handy)
     VALUES ($1, 'Thomas Maier', $2, $3, 'inhaber', '+491761234567')`,
    [b!.id, DEMO_LOGIN.email, hash],
  );
  await query(
    `INSERT INTO mitarbeiter (betrieb_id, name, email, passwort_hash, rolle)
     VALUES ($1, 'Jonas Weber', 'jonas@lukas-technology.de', $2, 'monteur')`,
    [b!.id, hash],
  );
}

async function auftraegeFuerHeute(query: Query) {
  const [chef] = await query<{ id: string; betrieb_id: string }>(
    `SELECT id, betrieb_id FROM mitarbeiter WHERE email = $1`,
    [DEMO_LOGIN.email],
  );
  if (!chef) return;
  const tag = heute();
  const schon = await query(`SELECT 1 FROM auftrag WHERE betrieb_id = $1 AND termin_datum = $2 LIMIT 1`, [chef.betrieb_id, tag]);
  if (schon.length) return;
  const [monteur] = await query<{ id: string }>(
    `SELECT id FROM mitarbeiter WHERE betrieb_id = $1 AND rolle = 'monteur' ORDER BY erstellt_am LIMIT 1`,
    [chef.betrieb_id],
  );

  // Zeitfenster rund um die aktuelle Uhrzeit, damit die Ankunftszeit beim Vorführen dazu passt
  const jetzt = Number(new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  const start = Math.min(Math.max(jetzt, 8), 17);
  const um = (plus: number) => `${String(start + plus).padStart(2, "0")}:00`;

  const auftraege: [string, string, string, string, string, string][] = [
    ["Familie Schneider", "+491701234567", "Hauptstraße 12, 91186 Büchenbach", um(0), um(2), chef.id],
    ["Petra Hofmann", "+491519876543", "Bahnhofstraße 3, 91154 Roth", um(1), um(3), chef.id],
    ["Bäckerei Krug", "+491605551234", "Königsplatz 8, 91126 Schwabach", um(2), um(4), monteur?.id ?? chef.id],
  ];
  for (const [name, tel, adr, von, bis, mid] of auftraege) {
    await query(
      `INSERT INTO auftrag (betrieb_id, mitarbeiter_id, kunde_name, kunde_telefon, adresse,
                            termin_datum, fenster_von, fenster_bis, link_token, link_gueltig_bis)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [chef.betrieb_id, mid, name, tel, adr, tag, von, bis, neuerToken(), gueltigBis(tag)],
    );
  }
}
