"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { abmelden, nutzerOderLogin, passwortHash } from "@/lib/auth";
import { eins, query } from "@/lib/db";
import { anfrageLaden } from "@/lib/anfragen";
import { GEWERKE, ORTE } from "@/lib/orte";
import { absenderAusName, normalisiereTelefon, normalisiereWebsite } from "@/lib/format";
import {
  auftragLaden,
  basisUrl,
  gueltigBis,
  losfahren,
  neuerToken,
  statusSetzen,
  verspaetung,
} from "@/lib/auftraege";
import { istDatum, istEmail, istUuid, sauber, uhrzeitOderNull } from "@/lib/schutz";

/**
 * Server-Aktionen sind von außen direkt aufrufbar – jedes Argument kann manipuliert sein.
 * Deshalb hier alles nochmal prüfen (Länge, Format, eigener Betrieb), egal was das Formular erlaubt.
 */
const text = (fd: FormData, k: string, max = 200) => sauber(String(fd.get(k) ?? ""), max);

/** Fahrzeit/Verspätung: ganze Minuten 1–240, sonst null */
function minutenPruefen(m: unknown) {
  const z = Number(m);
  return Number.isFinite(z) ? Math.max(1, Math.min(240, Math.round(z))) : null;
}

const STATUS_ERLAUBT = ["angekommen", "erledigt", "storniert"] as const;

export async function auftragAnlegen(fd: FormData) {
  const n = await nutzerOderLogin();
  const telefon = normalisiereTelefon(text(fd, "telefon", 30));
  const datum = text(fd, "datum", 10);
  const von = text(fd, "von", 8) ? uhrzeitOderNull(text(fd, "von", 8)) : null;
  const bis = text(fd, "bis", 8) ? uhrzeitOderNull(text(fd, "bis", 8)) : null;
  if (!text(fd, "name") || !telefon || !istDatum(datum) || (text(fd, "von") && !von) || (text(fd, "bis") && !bis)) {
    redirect(`/app/neu?fehler=${telefon ? "felder" : "telefon"}`);
  }
  // Mitarbeiter muss zum eigenen Betrieb gehören
  let mitarbeiterId = text(fd, "mitarbeiter", 40);
  const passt = istUuid(mitarbeiterId) && (await eins(`SELECT 1 FROM mitarbeiter WHERE id = $1 AND betrieb_id = $2`, [mitarbeiterId, n.betrieb_id]));
  if (!passt) mitarbeiterId = n.id;

  const a = await eins<{ id: string }>(
    `INSERT INTO auftrag (betrieb_id, mitarbeiter_id, kunde_name, kunde_telefon, adresse, termin_datum,
                          fenster_von, fenster_bis, notiz, link_token, link_gueltig_bis)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
    [
      n.betrieb_id,
      mitarbeiterId,
      text(fd, "name", 100),
      telefon,
      text(fd, "adresse") || null,
      datum,
      von,
      bis,
      text(fd, "notiz", 1000) || null,
      neuerToken(),
      gueltigBis(datum),
    ],
  );
  redirect(`/app/auftrag/${a!.id}`);
}

/** Anfrage aus der Kundensuche annehmen: daraus wird ein normaler Auftrag. */
export async function anfrageAnnehmen(id: string, fd: FormData) {
  const n = await nutzerOderLogin();
  const a = await anfrageLaden(n.betrieb_id, id);
  const datum = text(fd, "datum", 10);
  const von = uhrzeitOderNull(text(fd, "von", 8));
  const bis = uhrzeitOderNull(text(fd, "bis", 8));
  if (!a || !istDatum(datum)) redirect("/app");
  // Erst den Status setzen: so entsteht auch bei doppeltem Tippen nur ein Auftrag
  const frei = await eins(`UPDATE anfrage SET status = 'angenommen' WHERE id = $1 AND status = 'neu' RETURNING id`, [a.id]);
  if (!frei) redirect("/app");
  const m = text(fd, "mitarbeiter", 40);
  const passt = istUuid(m) && (await eins(`SELECT 1 FROM mitarbeiter WHERE id = $1 AND betrieb_id = $2`, [m, n.betrieb_id]));
  const neu = await eins<{ id: string }>(
    `INSERT INTO auftrag (betrieb_id, mitarbeiter_id, kunde_name, kunde_telefon, adresse, termin_datum,
                          fenster_von, fenster_bis, notiz, link_token, link_gueltig_bis)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
    [n.betrieb_id, passt ? m : n.id, a.kunde_name, a.kunde_telefon, a.adresse, datum, von, bis, a.beschreibung, neuerToken(), gueltigBis(datum)],
  );
  await query(`UPDATE anfrage SET auftrag_id = $2 WHERE id = $1`, [a.id, neu!.id]);
  redirect(`/app/auftrag/${neu!.id}`);
}

export async function anfrageAblehnen(id: string) {
  const n = await nutzerOderLogin();
  await query(`UPDATE anfrage SET status = 'abgelehnt' WHERE id::text = $1 AND betrieb_id = $2 AND status = 'neu'`, [id, n.betrieb_id]);
  redirect("/app");
}

/** Auftritt in der Kundensuche und Google-Link. */
export async function profilSpeichern(fd: FormData) {
  const n = await nutzerOderLogin();
  if (n.rolle !== "inhaber") redirect("/app/einstellungen");
  const google = text(fd, "google_link") ? normalisiereWebsite(text(fd, "google_link")) : null;
  if (text(fd, "google_link") && !google) redirect("/app/einstellungen?fehler=google");
  const gewerk = GEWERKE.find((g) => g === text(fd, "gewerk")) ?? null;
  const ort = Object.hasOwn(ORTE, text(fd, "ort")) ? text(fd, "ort") : null;
  const oeffentlich = fd.get("oeffentlich") === "on";
  if (oeffentlich && (!gewerk || !ort)) redirect("/app/einstellungen?fehler=profil");
  await query(
    `UPDATE betrieb SET oeffentlich = $2, gewerk = $3, ort = $4, beschreibung = $5, google_link = $6 WHERE id = $1`,
    [n.betrieb_id, oeffentlich, gewerk, ort, text(fd, "beschreibung").slice(0, 300) || null, google],
  );
  redirect("/app/einstellungen?ok=1");
}

async function kundenLink(betriebId: string, id: string) {
  const a = istUuid(id) ? await auftragLaden(betriebId, id) : undefined;
  if (!a) redirect("/app");
  return `${await basisUrl()}/t/${a.link_token}`;
}

export async function losfahrenAktion(id: string, minuten: number) {
  const n = await nutzerOderLogin();
  const m = minutenPruefen(minuten);
  if (m === null) return;
  await losfahren(n.betrieb_id, id, m, await kundenLink(n.betrieb_id, id));
  revalidatePath(`/app/auftrag/${id}`);
}

export async function verspaetungAktion(id: string, minuten: number) {
  const n = await nutzerOderLogin();
  const m = minutenPruefen(minuten);
  if (m === null) return;
  await verspaetung(n.betrieb_id, id, m, await kundenLink(n.betrieb_id, id));
  revalidatePath(`/app/auftrag/${id}`);
}

export async function statusAktion(id: string, status: "angekommen" | "erledigt" | "storniert") {
  const n = await nutzerOderLogin();
  if (!istUuid(id) || !STATUS_ERLAUBT.includes(status)) return;
  await statusSetzen(n.betrieb_id, id, status);
  revalidatePath(`/app/auftrag/${id}`);
  revalidatePath("/app");
}

export async function einstellungenSpeichern(fd: FormData) {
  const n = await nutzerOderLogin();
  if (n.rolle !== "inhaber") redirect("/app/einstellungen");
  const telefon = text(fd, "telefon", 30) ? normalisiereTelefon(text(fd, "telefon", 30)) : null;
  const website = text(fd, "website") ? normalisiereWebsite(text(fd, "website")) : null;
  if (text(fd, "website") && !website) redirect("/app/einstellungen?fehler=website");
  const name = text(fd, "name", 100) || n.betrieb_name;
  // Eigener Absender nur, wenn er vom automatischen abweicht – sonst zieht er bei Namensänderungen mit
  const eigener = text(fd, "sms_absender").replace(/[^A-Za-z0-9]/g, "").slice(0, 11);
  await query(
    `UPDATE betrieb SET name = $2, telefon = $3, sms_absender = $4, karte_aktiv = $5, website = $6 WHERE id = $1`,
    [
      n.betrieb_id,
      name,
      telefon,
      eigener && eigener !== absenderAusName(name) ? eigener : null,
      fd.get("karte_aktiv") === "on",
      website,
    ],
  );
  revalidatePath("/app", "layout");
  redirect("/app/einstellungen?ok=1");
}

/** Eigene Handynummer für Meldungen (z. B. Rückruf-Wunsch eines Kunden). Darf jeder für sich selbst. */
export async function meinHandySpeichern(fd: FormData) {
  const n = await nutzerOderLogin();
  const roh = text(fd, "handy", 30);
  const handy = roh ? normalisiereTelefon(roh) : null;
  if (roh && !handy) redirect("/app/einstellungen?fehler=handy");
  await query(`UPDATE mitarbeiter SET handy = $2 WHERE id = $1`, [n.id, handy]);
  redirect("/app/einstellungen?ok=handy");
}

export async function mitarbeiterAnlegen(fd: FormData) {
  const n = await nutzerOderLogin();
  if (n.rolle !== "inhaber") redirect("/app/einstellungen");
  const email = text(fd, "email").toLowerCase();
  const passwort = String(fd.get("passwort") ?? "");
  // Neue Mitarbeiter sind immer "monteur" – eine Rolle aus dem Formular wird nie übernommen
  if (!text(fd, "name", 100) || !istEmail(email) || passwort.length < 8 || passwort.length > 200) {
    redirect("/app/einstellungen?fehler=mitarbeiter");
  }
  if (await eins(`SELECT 1 FROM mitarbeiter WHERE lower(email) = $1`, [email])) redirect("/app/einstellungen?fehler=email");
  const handy = text(fd, "handy", 30) ? normalisiereTelefon(text(fd, "handy", 30)) : null;
  if (text(fd, "handy", 30) && !handy) redirect("/app/einstellungen?fehler=handy");
  await query(
    `INSERT INTO mitarbeiter (betrieb_id, name, email, passwort_hash, rolle, handy) VALUES ($1,$2,$3,$4,'monteur',$5)`,
    [n.betrieb_id, text(fd, "name", 100), email, await passwortHash(passwort), handy],
  );
  redirect("/app/einstellungen?ok=mitarbeiter");
}

export async function abmeldenAktion() {
  await abmelden();
  redirect("/login");
}
