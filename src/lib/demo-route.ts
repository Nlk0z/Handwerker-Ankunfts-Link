import "server-only";
import routen from "./demo-routen.json";

/**
 * Nur für den Demo-Modus: fest gespeicherte Straßenverläufe (OpenStreetMap/OSRM) zwischen Ortsmitten.
 * Der Transporter fährt darauf zwischen "Losgefahren" und der Ankunftszeit. Keine echte Position.
 */
export function demoRoute(adresse: string | null) {
  const a = adresse ?? "";
  const ziel = /\bSchwabach\b/.test(a) ? "schwabach" : /\bRoth\b/.test(a) ? "roth" : "buechenbach";
  return routen[ziel] as [number, number][];
}
