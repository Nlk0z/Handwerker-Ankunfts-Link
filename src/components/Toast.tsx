"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./Icon";

/**
 * Kurze Bestätigung unten am Bildschirm ("Link kopiert", "SMS geschickt").
 * const [toast, zeigen] = useToast(); ... zeigen("Gespeichert"); ... {toast}
 */
export function useToast() {
  const [meldung, setMeldung] = useState<{ text: string; icon: IconName; nr: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const zeigen = useCallback((text: string, icon: IconName = "haken") => {
    clearTimeout(timer.current);
    setMeldung({ text, icon, nr: Date.now() });
    timer.current = setTimeout(() => setMeldung(null), 2600);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const toast = meldung ? (
    <div
      key={meldung.nr}
      role="status"
      aria-live="polite"
      className="toast fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-tinte px-4 py-2.5 text-sm font-medium text-seite shadow-lg"
    >
      <Icon name={meldung.icon} className="h-4 w-4" />
      {meldung.text}
    </div>
  ) : null;

  return [toast, zeigen] as const;
}
