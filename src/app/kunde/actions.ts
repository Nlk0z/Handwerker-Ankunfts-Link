"use server";

import { redirect } from "next/navigation";
import { betriebOeffentlich, zuVieleAnfragen } from "@/lib/anfragen";
import { neuerToken } from "@/lib/auftraege";
import { query } from "@/lib/db";
import { heute, normalisiereTelefon } from "@/lib/format";
import { aufruferIp, istDatum, sauber, zuOft } from "@/lib/schutz";

/** Kunde fragt einen Termin an (ohne Konto). Verbindlich wird er erst, wenn der Betrieb annimmt. */
export async function anfrageSenden(betriebId: string, fd: FormData) {
  const f = (k: string, max: number) => sauber(String(fd.get(k) ?? ""), max);
  const b = await betriebOeffentlich(betriebId);
  if (!b) redirect("/kunde");
  const zurueck = (fehler: string) => redirect(`/kunde/${b.id}?fehler=${fehler}#anfrage`);

  const telefon = normalisiereTelefon(f("telefon", 30));
  if (!telefon) return zurueck("telefon");
  const [name, adresse, beschreibung, datum, zeit] = [f("name", 80), f("adresse", 160), f("beschreibung", 500), f("datum", 10), f("zeit", 12)];
  if (!name || !adresse || !beschreibung || !["egal", "vormittag", "nachmittag"].includes(zeit)) return zurueck("felder");
  if (!istDatum(datum) || datum < heute()) return zurueck("datum");
  if (await zuVieleAnfragen(b.id, telefon)) return zurueck("viele");
  // Zusätzlich pro IP: höchstens 5 Anfragen in der Stunde (auch mit wechselnden Nummern)
  if (await zuOft(`anfrage:ip:${await aufruferIp()}`, 5, 60)) return zurueck("viele");

  const token = neuerToken();
  await query(
    `INSERT INTO anfrage (betrieb_id, token, kunde_name, kunde_telefon, adresse, wunsch_datum, wunsch_zeit, beschreibung)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    [b.id, token, name, telefon, adresse, datum, zeit, beschreibung],
  );
  redirect(`/kunde/anfrage/${token}`);
}
