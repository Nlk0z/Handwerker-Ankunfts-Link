import Link from "next/link";
import { redirect } from "next/navigation";
import { aktuellerNutzer } from "@/lib/auth";
import { Icon } from "@/components/Icon";
import { Logo } from "@/components/Logo";

export const dynamic = "force-dynamic";

export default async function Start() {
  if (await aktuellerNutzer()) redirect("/app");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-6 px-5 py-10">
      <div className="text-center">
        <Logo className="mx-auto h-16 w-16" />
        <h1 className="mt-4 text-2xl font-bold">Kommt gleich</h1>
        <p className="mt-1 text-stone-600">Wie möchten Sie die App nutzen?</p>
      </div>
      <Auswahl href="/kunde" icon="haus" titel="Ich bin Kunde" text="Betriebe in der Nähe finden und Termin anfragen" />
      <Auswahl href="/login" icon="werkzeug" titel="Ich bin ein Betrieb" text="Aufträge verwalten und Kunden Bescheid geben" />
    </main>
  );
}

function Auswahl({ href, icon, titel, text }: { href: string; icon: "haus" | "werkzeug"; titel: string; text: string }) {
  return (
    <Link href={href} className="karte flex items-center gap-4 transition-transform active:scale-[0.99]">
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rund-innen bg-stone-100 text-tinte"><Icon name={icon} className="h-6 w-6" /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-semibold">{titel}</span>
        <span className="block text-sm text-stone-600">{text}</span>
      </span>
      <Icon name="pfeil-rechts" className="h-5 w-5 text-stone-400" />
    </Link>
  );
}
