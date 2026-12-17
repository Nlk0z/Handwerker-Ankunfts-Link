import "server-only";
import { headers } from "next/headers";
import { eins, query } from "./db";

/**
 * Schutz gegen Durchprobieren und Spam (Login, Registrierung, Kunden-Formulare).
 * Die Zählung liegt in der Datenbank, damit sie auch auf Vercel mit mehreren
 * Server-Instanzen gilt.
 */

/** IP-Adresse des Aufrufers. Auf Vercel setzt die Plattform x-forwarded-for selbst. */
export async function aufruferIp() {
  const h = await headers();
  const weitergeleitet = h.get("x-forwarded-for")?.split(",")[0]?.trim();
  return (weitergeleitet || h.get("x-real-ip") || "unbekannt").slice(0, 64);
}

/** Wie oft wurde dieser Schlüssel in den letzten `minuten` gezählt? */
async function anzahl(schluessel: string, minuten: number) {
  const z = await eins<{ n: number }>(
    `SELECT count(*)::int AS n FROM zugriff_limit WHERE schluessel = $1 AND zeit > now() - make_interval(mins => $2)`,
    [schluessel, minuten],
  );
  return z?.n ?? 0;
}

/** Einen Versuch zählen. Räumt ab und zu alte Einträge weg. */
export async function versuchMerken(schluessel: string) {
  await query(`INSERT INTO zugriff_limit (schluessel) VALUES ($1)`, [schluessel]);
  if (Math.random() < 0.02) await query(`DELETE FROM zugriff_limit WHERE zeit < now() - interval '2 days'`);
}

/** true, wenn das Limit schon erreicht ist (zählt selbst nichts). */
export async function limitErreicht(schluessel: string, max: number, minuten: number) {
  return (await anzahl(schluessel, minuten)) >= max;
}

/** Prüfen und gleich zählen: true = gesperrt. */
export async function zuOft(schluessel: string, max: number, minuten: number) {
  if (await limitErreicht(schluessel, max, minuten)) return true;
  await versuchMerken(schluessel);
  return false;
}

// ---- Eingaben prüfen (serverseitig, unabhängig vom Formular im Browser) ----

export const istUuid = (s: unknown): s is string =>
  typeof s === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

/** "08:30" oder "08:30:00" – sonst null */
export function uhrzeitOderNull(s: string) {
  return /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(s) ? s : null;
}

/** Echtes Kalenderdatum JJJJ-MM-TT (kein 2026-02-31) */
export function istDatum(s: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T12:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

export const istEmail = (s: string) => s.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);

/** Text kürzen und Steuerzeichen entfernen (Zeilenumbrüche bleiben). */
export function sauber(s: string, max: number) {
  // eslint-disable-next-line no-control-regex
  return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max);
}
