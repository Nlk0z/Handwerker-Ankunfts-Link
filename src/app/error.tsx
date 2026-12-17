"use client";

import { Icon } from "@/components/Icon";

/** Allgemeine Fehlerseite: zeigt nie technische Details (die stehen nur im Server-Log). */
export default function Fehler({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-5 py-10 text-center">
      <Icon name="warnung" className="mx-auto h-10 w-10 text-stone-500" />
      <h1 className="text-xl font-bold">Da ist etwas schiefgelaufen</h1>
      <p className="text-stone-600">Bitte versuchen Sie es gleich nochmal.</p>
      <button className="knopf-haupt" onClick={reset}>Nochmal versuchen</button>
    </main>
  );
}
