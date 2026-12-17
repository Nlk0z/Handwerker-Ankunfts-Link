import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { anfrageLaden, WUNSCHZEIT } from "@/lib/anfragen";
import { nutzerOderLogin } from "@/lib/auth";
import { query } from "@/lib/db";
import { datumKurz, telefonAnzeige } from "@/lib/format";
import { Icon } from "@/components/Icon";
import { anfrageAblehnen, anfrageAnnehmen } from "../../actions";

export const dynamic = "force-dynamic";

export default async function AnfrageBetrieb({ params }: { params: Promise<{ id: string }> }) {
  const n = await nutzerOderLogin();
  const a = await anfrageLaden(n.betrieb_id, (await params).id);
  if (!a) notFound();
  if (a.status !== "neu") redirect(a.auftrag_id ? `/app/auftrag/${a.auftrag_id}` : "/app");
  const team = await query<{ id: string; name: string }>(`SELECT id, name FROM mitarbeiter WHERE betrieb_id = $1 ORDER BY name`, [n.betrieb_id]);
  const [von, bis] = a.wunsch_zeit === "nachmittag" ? ["13:00", "16:00"] : ["08:00", "11:00"];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link href="/app" className="flex rounded-full p-2 text-stone-500 active:bg-stone-200" aria-label="Zurück"><Icon name="pfeil-links" className="h-6 w-6" /></Link>
        <h1 className="min-w-0 truncate text-xl font-bold">Anfrage: {a.kunde_name}</h1>
      </div>
      <section className="karte space-y-2">
        <p className="break-words font-medium">{a.beschreibung}</p>
        <p className="text-sm text-stone-600">{a.adresse}</p>
        <p className="text-sm text-stone-600">Wunsch: {datumKurz(a.wunsch_datum)}, {WUNSCHZEIT[a.wunsch_zeit]}</p>
        <a className="knopf-zweit" href={`tel:${a.kunde_telefon}`}><Icon name="telefon" />{telefonAnzeige(a.kunde_telefon)} anrufen</a>
      </section>
      <form action={anfrageAnnehmen.bind(null, a.id)} className="karte space-y-3">
        <div>
          <label className="beschriftung" htmlFor="datum">Termin</label>
          <input className="eingabe" id="datum" name="datum" type="date" required defaultValue={a.wunsch_datum} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="beschriftung" htmlFor="von">Von</label>
            <input className="eingabe" id="von" name="von" type="time" required defaultValue={von} />
          </div>
          <div>
            <label className="beschriftung" htmlFor="bis">Bis</label>
            <input className="eingabe" id="bis" name="bis" type="time" required defaultValue={bis} />
          </div>
        </div>
        <div>
          <label className="beschriftung" htmlFor="mitarbeiter">Wer fährt hin?</label>
          <select className="eingabe" id="mitarbeiter" name="mitarbeiter" defaultValue={n.id}>
            {team.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
        <button className="knopf-haupt">Annehmen</button>
      </form>
      <form action={anfrageAblehnen.bind(null, a.id)}>
        <button className="w-full py-2 text-sm font-medium text-red-600">Anfrage ablehnen</button>
      </form>
    </div>
  );
}
