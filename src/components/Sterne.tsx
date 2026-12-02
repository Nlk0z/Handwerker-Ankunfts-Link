import { Icon } from "./Icon";

/** Sterne-Anzeige, z. B. 4 von 5 */
export function Sterne({ wert, className = "h-4 w-4" }: { wert: number; className?: string }) {
  return (
    <span className="inline-flex gap-0.5" role="img" aria-label={`${wert.toLocaleString("de-DE")} von 5 Sternen`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Icon key={i} name="stern" className={`${className} ${i <= Math.round(wert) ? "fill-amber-400 text-amber-400" : "text-stone-300"}`} />
      ))}
    </span>
  );
}
