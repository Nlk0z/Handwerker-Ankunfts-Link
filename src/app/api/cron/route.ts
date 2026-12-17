import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { baldDaPruefen, basisUrl } from "@/lib/auftraege";

// Regelmäßig aufrufen (z. B. jede Minute per Vercel Cron oder cron-job.org),
// damit die "In 15 Minuten da"-SMS auch kommt, wenn keine Seite offen ist.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const erwartet = Buffer.from(`Bearer ${secret ?? ""}`);
  const gesendet = Buffer.from(req.headers.get("authorization") ?? "");
  if (!secret || gesendet.length !== erwartet.length || !timingSafeEqual(gesendet, erwartet)) {
    return NextResponse.json({ fehler: "nicht erlaubt" }, { status: 401 });
  }
  const basis = await basisUrl();
  const anzahl = await baldDaPruefen((t) => `${basis}/t/${t}`);
  return NextResponse.json({ gesendet: anzahl });
}
