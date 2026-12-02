"use client";

import { useState } from "react";
import type { KundenDaten } from "@/lib/kundensicht";
import { Icon } from "@/components/Icon";
import { Sterne } from "@/components/Sterne";

/** Nach dem Auftrag: auf "Kommt gleich" bewerten. Der Google-Knopf ist immer da, egal wie viele Sterne. */
export function Bewertung({ token, daten, onNeu }: { token: string; daten: KundenDaten; onNeu: (d: KundenDaten) => void }) {
  const [sterne, setSterne] = useState(0);
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [sendet, setSendet] = useState(false);
  const [fehler, setFehler] = useState("");
  const [googleInfo, setGoogleInfo] = useState(false);

  async function senden(e: React.FormEvent) {
    e.preventDefault();
    setSendet(true);
    setFehler("");
    try {
      const r = await fetch(`/api/t/${token}/bewertung`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sterne, text, name }),
      });
      const j = await r.json();
      if (r.ok) onNeu(j);
      else setFehler(j.fehler ?? "Senden hat nicht geklappt.");
    } catch {
      setFehler("Keine Verbindung. Bitte nochmal versuchen.");
    } finally {
      setSendet(false);
    }
  }

  return (
    <section className="karte space-y-3">
      {daten.bewertung ? (
        <div className="space-y-1 text-center">
          <p className="font-semibold">Danke für Ihre Bewertung!</p>
          <Sterne wert={daten.bewertung.sterne} className="h-6 w-6" />
          {daten.bewertung.text && <p className="break-words text-sm text-stone-600">{daten.bewertung.text}</p>}
        </div>
      ) : (
        <form className="space-y-3" onSubmit={senden}>
          <p className="text-center font-semibold">Wie zufrieden waren Sie mit {daten.betrieb}?</p>
          <div className="flex justify-center gap-1">
            {[1, 2, 3, 4, 5].map((i) => (
              <button key={i} type="button" className="p-1" aria-label={`${i} ${i === 1 ? "Stern" : "Sterne"}`} aria-pressed={i === sterne} onClick={() => setSterne(i)}>
                <Icon name="stern" className={`h-9 w-9 ${i <= sterne ? "fill-amber-400 text-amber-400" : "text-stone-300"}`} />
              </button>
            ))}
          </div>
          {sterne > 0 && (
            <>
              <textarea className="eingabe min-h-20 py-2" maxLength={500} placeholder="Was war gut, was nicht? (optional)" aria-label="Bewertungstext" value={text} onChange={(e) => setText(e.target.value)} />
              <input className="eingabe" maxLength={40} placeholder="Name, öffentlich sichtbar (optional)" aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} />
              <button className="knopf-haupt" disabled={sendet}>Auf Kommt gleich bewerten</button>
            </>
          )}
          {fehler && <p className="text-sm font-medium text-red-600">{fehler}</p>}
        </form>
      )}

      {daten.googleLink ? (
        <a className="knopf-zweit" href={daten.googleLink} target="_blank" rel="noopener noreferrer"><Icon name="globus" />Bei Google bewerten</a>
      ) : daten.googleDemo ? (
        <>
          <button type="button" className="knopf-zweit" onClick={() => setGoogleInfo(true)}><Icon name="globus" />Bei Google bewerten</button>
          {googleInfo && <p className="text-center text-sm text-stone-500">Demo: Hier öffnet sich das Google-Profil des Betriebs.</p>}
        </>
      ) : null}
    </section>
  );
}
