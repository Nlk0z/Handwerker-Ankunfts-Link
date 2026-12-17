import { Skelett } from "@/components/Skelett";

/** Wird gezeigt, während die Tagesliste oder ein Auftrag lädt. */
export default function Laden() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Lädt">
      <div className="flex items-center justify-between gap-3">
        <Skelett className="h-10 w-10 rounded-full" />
        <Skelett className="h-7 w-40" />
        <Skelett className="h-10 w-10 rounded-full" />
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="karte space-y-3">
          <Skelett className="h-5 w-2/3" />
          <Skelett className="h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}
