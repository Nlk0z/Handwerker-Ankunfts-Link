import type { Metadata } from "next";
import Link from "next/link";
import { betriebeSuchen } from "@/lib/anfragen";
import { GEWERKE, ORTE } from "@/lib/orte";
import { Sterne } from "@/components/Sterne";
import { OrtWahl } from "./OrtWahl";

export const metadata: Metadata = { title: "Handwerker in der Nähe – Kommt gleich" };

export default async function Suche({ searchParams }: { searchParams: Promise<{ ort?: string; gewerk?: string }> }) {
  const p = await searchParams;
  const ort = p.ort && Object.hasOwn(ORTE, p.ort) ? p.ort : "Roth";
  const gewerk = GEWERKE.find((g) => g === p.gewerk);
  const betriebe = await betriebeSuchen(ort, gewerk);
  const link = (g?: string) => `/kunde?${new URLSearchParams({ ort, ...(g ? { gewerk: g } : {}) })}`;

  return (
    <>
      <h1 className="text-xl font-bold">Handwerker in der Nähe</h1>
      <OrtWahl ort={ort} gewerk={gewerk} />
      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none]" aria-label="Gewerk">
        {[undefined, ...GEWERKE].map((g) => (
          <Link key={g ?? "alle"} href={link(g)} aria-current={g === gewerk ? "true" : undefined}
            className={`shrink-0 rounded-full px-3.5 py-2 text-sm font-medium ${g === gewerk ? "bg-tinte text-seite" : "bg-flaeche ring-1 ring-rand-stark"}`}>
            {g ?? "Alle"}
          </Link>
        ))}
      </nav>
      {betriebe.length === 0 && <div className="karte py-10 text-center text-stone-500">Hier gibt es noch keinen Betrieb.</div>}
      <ul className="space-y-3">
        {betriebe.map((b) => (
          <li key={b.id}>
            <Link href={`/kunde/${b.id}`} className="karte block active:bg-stone-50">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0 truncate text-lg font-semibold">{b.name}</span>
                <span className="shrink-0 pt-1 text-sm text-stone-500">{b.km < 1 ? "im Ort" : b.km < 900 ? `ca. ${Math.round(b.km)} km` : ""}</span>
              </div>
              <p className="text-sm text-stone-500">{[b.gewerk, b.ort].filter(Boolean).join(" · ")}</p>
              <Schnitt schnitt={b.schnitt} anzahl={b.anzahl} />
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

function Schnitt({ schnitt, anzahl }: { schnitt: number | null; anzahl: number }) {
  if (schnitt === null) return <p className="mt-2 text-sm text-stone-500">Noch keine Bewertungen</p>;
  return (
    <p className="mt-2 flex items-center gap-1.5 text-sm">
      <Sterne wert={Math.round(schnitt * 10) / 10} />
      <strong>{schnitt.toLocaleString("de-DE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</strong>
      <span className="text-stone-500">({anzahl})</span>
    </p>
  );
}
