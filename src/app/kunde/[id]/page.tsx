import Link from "next/link";
import { notFound } from "next/navigation";
import { betriebOeffentlich } from "@/lib/anfragen";
import { bewertungenZumBetrieb } from "@/lib/bewertungen";
import { heute, websiteAnzeige } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { Sterne } from "@/components/Sterne";
import { anfrageSenden } from "../actions";

const FEHLER: Record<string, string> = {
  telefon: "Die Handynummer sieht nicht richtig aus (z. B. 0171 1234567).",
  felder: "Bitte alle Felder ausfüllen.",
  datum: "Bitte ein Datum ab heute wählen.",
  viele: "Zu viele Anfragen in kurzer Zeit. Bitte morgen nochmal versuchen.",
};

export default async function BetriebSeite({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ fehler?: string }> }) {
  const b = await betriebOeffentlich((await params).id);
  if (!b) notFound();
  const { fehler } = await searchParams;
  const bewertungen = await bewertungenZumBetrieb(b.id);

  return (
    <>
      <div className="flex items-center gap-2">
        <Link href={`/kunde${b.ort ? `?ort=${encodeURIComponent(b.ort)}` : ""}`} className="flex rounded-full p-2 text-stone-500 active:bg-stone-200" aria-label="Zurück"><Icon name="pfeil-links" className="h-6 w-6" /></Link>
        <h1 className="min-w-0 truncate text-xl font-bold">{b.name}</h1>
      </div>

      <section className="karte space-y-2">
        <p className="text-sm text-stone-500">{[b.gewerk, b.ort].filter(Boolean).join(" · ")}</p>
        {b.schnitt !== null && (
          <p className="flex items-center gap-1.5">
            <Sterne wert={Math.round(b.schnitt * 10) / 10} className="h-5 w-5" />
            <strong>{b.schnitt.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong>
            <span className="text-sm text-stone-500">{b.anzahl} {b.anzahl === 1 ? "Bewertung" : "Bewertungen"}</span>
          </p>
        )}
        {b.beschreibung && <p>{b.beschreibung}</p>}
        {b.website && (
          <a href={b.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-sm font-medium text-marke"><Icon name="globus" className="h-4 w-4" />{websiteAnzeige(b.website)}</a>
        )}
      </section>

      <form id="anfrage" action={anfrageSenden.bind(null, b.id)} className="karte scroll-mt-20 space-y-3">
        <h2 className="font-semibold">Termin anfragen</h2>
        {fehler && FEHLER[fehler] && <p className="text-sm font-medium text-red-600">{FEHLER[fehler]}</p>}
        <div>
          <label className="beschriftung" htmlFor="beschreibung">Was ist zu tun?</label>
          <textarea className="eingabe min-h-20 py-2" id="beschreibung" name="beschreibung" required maxLength={500} placeholder="z. B. Steckdose in der Küche ohne Strom" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="beschriftung" htmlFor="datum">Wunschtag</label>
            <input className="eingabe" id="datum" name="datum" type="date" required min={heute()} defaultValue={heute()} />
          </div>
          <div>
            <label className="beschriftung" htmlFor="zeit">Uhrzeit</label>
            <select className="eingabe" id="zeit" name="zeit" defaultValue="egal">
              <option value="egal">Egal</option>
              <option value="vormittag">Vormittag</option>
              <option value="nachmittag">Nachmittag</option>
            </select>
          </div>
        </div>
        <div>
          <label className="beschriftung" htmlFor="name">Name</label>
          <input className="eingabe" id="name" name="name" required maxLength={80} autoComplete="name" />
        </div>
        <div>
          <label className="beschriftung" htmlFor="telefon">Handynummer</label>
          <input className="eingabe" id="telefon" name="telefon" type="tel" required autoComplete="tel" placeholder="0171 1234567" />
        </div>
        <div>
          <label className="beschriftung" htmlFor="adresse">Adresse</label>
          <input className="eingabe" id="adresse" name="adresse" required maxLength={160} autoComplete="street-address" placeholder="Straße, PLZ Ort" />
        </div>
        <button className="knopf-haupt">Unverbindlich anfragen</button>
        <p className="text-xs text-stone-500">Ihre Angaben sieht nur dieser Betrieb. Der Termin steht erst, wenn er ihn bestätigt.</p>
      </form>

      <section className="space-y-2">
        <h2 className="px-1 text-sm font-semibold uppercase tracking-wide text-stone-500">Bewertungen</h2>
        {bewertungen.length === 0 && <p className="karte text-sm text-stone-500">Noch keine Bewertungen.</p>}
        {bewertungen.map((w) => (
          <div key={w.id} className="karte space-y-1">
            <div className="flex items-center justify-between gap-3">
              <span className="min-w-0 truncate font-medium">{w.name ?? "Kunde"}</span>
              <Sterne wert={w.sterne} />
            </div>
            {w.text && <p className="break-words text-sm text-stone-700">{w.text}</p>}
          </div>
        ))}
        <p className="px-1 text-xs text-stone-500">Bewerten kann nur, wer über Kommt gleich einen erledigten Auftrag hatte.</p>
      </section>
    </>
  );
}
