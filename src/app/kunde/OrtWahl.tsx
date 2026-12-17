"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icon";
import { naechsterOrt, ORTE } from "@/lib/orte";

/** Ort wählen oder vom Handy bestimmen lassen. Der genaue Standort verlässt das Gerät nicht, nur der Ortsname. */
export function OrtWahl({ ort, gewerk }: { ort: string; gewerk?: string }) {
  const router = useRouter();
  const [info, setInfo] = useState("");
  const gehe = (o: string) => router.push(`/kunde?${new URLSearchParams({ ort: o, ...(gewerk ? { gewerk } : {}) })}`);

  return (
    <div className="space-y-1">
      <div className="flex gap-2">
        <select className="eingabe min-w-0 flex-1" aria-label="Ort" value={ort} onChange={(e) => gehe(e.target.value)}>
          {Object.keys(ORTE).map((o) => <option key={o}>{o}</option>)}
        </select>
        <button type="button" className="knopf-zweit w-auto shrink-0" onClick={() => {
          if (!navigator.geolocation) { setInfo("Standort wird nicht unterstützt. Bitte Ort auswählen."); return; }
          setInfo("Standort wird gesucht …");
          navigator.geolocation.getCurrentPosition(
            (p) => { setInfo(""); gehe(naechsterOrt([p.coords.latitude, p.coords.longitude])); },
            () => setInfo("Standort nicht freigegeben. Bitte Ort auswählen."),
            { timeout: 10_000 },
          );
        }}><Icon name="standort" />Standort</button>
      </div>
      {info && <p className="px-1 text-xs text-stone-500">{info}</p>}
    </div>
  );
}
