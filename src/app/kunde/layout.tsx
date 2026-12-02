import Link from "next/link";
import { istDemo } from "@/lib/db";
import { Logo } from "@/components/Logo";

export const dynamic = "force-dynamic";

export default function KundeLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto min-h-dvh max-w-lg">
      <header className="sticky top-0 z-20 flex items-center border-b border-stone-200 bg-white/90 px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] backdrop-blur">
        <Link href="/kunde" className="flex items-center gap-2 font-bold"><Logo className="h-8 w-8" />Kommt gleich</Link>
      </header>
      {istDemo() && (
        <div className="bg-amber-100 px-4 py-1.5 text-center text-xs font-medium text-amber-900">
          Demo-Modus – erfundene Betriebe und Bewertungen
        </div>
      )}
      <main className="space-y-4 px-4 py-4 pb-10">{children}</main>
    </div>
  );
}
