import { NextResponse } from "next/server";
import { bewertungSpeichern } from "@/lib/bewertungen";
import { gueltigerAuftrag, kundenDaten } from "@/lib/kundensicht";

export const dynamic = "force-dynamic";

/** Kunde bewertet den erledigten Auftrag (kein Login, der Link-Token reicht). */
export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const a = await gueltigerAuftrag(token);
  if (!a) return NextResponse.json({ fehler: "Dieser Link ist nicht mehr gültig." }, { status: 404 });
  if (a.status !== "erledigt") {
    return NextResponse.json({ fehler: "Bewerten geht erst, wenn der Auftrag erledigt ist." }, { status: 409 });
  }
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ fehler: "Ungültige Anfrage." }, { status: 400 });
  const fehler = await bewertungSpeichern(a, body);
  if (fehler) return NextResponse.json({ fehler }, { status: 400 });
  return NextResponse.json(await kundenDaten(token), { headers: { "Cache-Control": "no-store" } });
}
