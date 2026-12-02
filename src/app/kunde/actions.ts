"use server";

import { redirect } from "next/navigation";
import { betriebOeffentlich, zuVieleAnfragen } from "@/lib/anfragen";
import { neuerToken } from "@/lib/auftraege";
import { query } from "@/lib/db";
import { heute, normalisiereTelefon } from "@/lib/format";

/** Kunde fragt einen Termin an (ohne Konto). Verbindlich wird er erst, wenn der Betrieb annimmt. */
export async function anfrageSenden(betriebId: string, fd: FormData) {
  const f = (k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);
  const b = await betriebOeffentlich(betriebId);
  if (!b) redirect("/kunde");
  const zurueck = (fehler: string) => redirect(`/kunde/${b.id}?fehler=${fehler}#anfrage`);

  const telefon = normalisiereTelefon(f("telefon", 30));
  if (!telefon) return zurueck("telefon");
  const [name, adresse, beschreibung, datum, zeit] = [f("name", 80), f("adresse", 160), f("beschreibung", 500), f("datum", 10), f("zeit", 12)];
  if (!name || !adresse || !beschreibung || !["egal", "vormittag", "nachmittag"].includes(zeit)) return zurueck("felder");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datum) || Number.isNaN(Date.parse(datum)) || datum < heute()) return zurueck("datum");
  if (await zuVieleAnfragen(b.id, telefon)) return zurueck("viele");

  const token = neuerToken();
  await query(
    `INSERT INTO anfrage (betrieb_id, token, kunde_name, kunde_telefon, adresse, wunsch_datum, wunsch_zeit, beschreibung)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [b.id, token, name, telefon, adresse, datum, zeit, beschreibung],
  );
  redirect(`/kunde/anfrage/${token}`);
}
