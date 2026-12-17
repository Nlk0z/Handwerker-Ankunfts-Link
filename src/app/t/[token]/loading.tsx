import { Skelett } from "@/components/Skelett";

export default function Laden() {
  return (
    <main className="mx-auto max-w-md space-y-4 px-4 pt-[max(1.25rem,env(safe-area-inset-top))]" aria-busy="true" aria-label="Lädt">
      <div className="flex items-center gap-3">
        <Skelett className="h-12 w-12 rounded-full" />
        <Skelett className="h-6 w-40" />
      </div>
      <div className="karte space-y-3">
        <Skelett className="mx-auto h-4 w-24" />
        <Skelett className="mx-auto h-12 w-40" />
        <Skelett className="mx-auto h-4 w-32" />
      </div>
      <Skelett className="h-1.5 w-full" />
    </main>
  );
}
