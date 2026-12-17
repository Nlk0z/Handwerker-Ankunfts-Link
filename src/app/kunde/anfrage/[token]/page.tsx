import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { anfragePerToken, WUNSCHZEIT } from "@/lib/anfragen";
import { datumKurz } from "@/lib/format";
import { AutoAktualisieren } from "@/components/AutoAktualisieren";
import { Icon } from "@/components/Icon";

export const metadata: Metadata = { title: "Ihre Anfrage", robots: { index: false, follow: false } };

export default async function AnfrageSeite({ params }: { params: Promise<{ token: string }> }) {
  const a = await anfragePerToken((await params).token);
  if (!a) notFound();

  return (
    <>
      <AutoAktualisieren />
      <section className="karte space-y-2 text-center">
        <Icon name={a.status === "angenommen" ? "haken-kreis" : "uhr"} className={`mx-auto h-12 w-12 ${a.status === "angenommen" ? "text-green-600" : "text-stone-500"}`} />
        <h1 className="text-xl font-bold">
          {a.status === "neu" ? "Anfrage gesendet" : a.status === "angenommen" ? "Termin bestätigt" : "Leider keine Zeit"}
        </h1>
        <p className="text-stone-600">
          {a.status === "neu" && `${a.betrieb_name} meldet sich. Lassen Sie diese Seite offen oder speichern Sie den Link.`}
          {a.status === "angenommen" && `${a.betrieb_name} kommt zu Ihnen. Am Termin sehen Sie hier live, wann.`}
          {a.status === "abgelehnt" && `${a.betrieb_name} kann den Termin nicht übernehmen.`}
        </p>
        {a.status === "angenommen" && a.link_token && <Link className="knopf-haupt" href={`/t/${a.link_token}`}>Zum Termin</Link>}
        {a.status === "abgelehnt" && <Link className="knopf-haupt" href="/kunde">Anderen Betrieb suchen</Link>}
      </section>
      <section className="karte space-y-1 text-sm">
        <p className="font-semibold">Ihr Wunsch: {datumKurz(a.wunsch_datum)}, {WUNSCHZEIT[a.wunsch_zeit]}</p>
        <p className="break-words text-stone-600">{a.beschreibung}</p>
      </section>
    </>
  );
}
