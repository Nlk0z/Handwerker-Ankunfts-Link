// Orte (ungefähre Ortsmitte) und Gewerke für die Kundensuche. Fest hinterlegt, damit kein Standort
// und keine Adresse an einen fremden Dienst geschickt werden muss.

export const ORTE: Record<string, [number, number]> = {
  Abenberg: [49.243, 10.962],
  Allersberg: [49.251, 11.236],
  Büchenbach: [49.266, 11.054],
  Georgensgmünd: [49.19, 11.013],
  Heideck: [49.133, 11.127],
  Hilpoltstein: [49.19, 11.191],
  Nürnberg: [49.454, 11.077],
  Rednitzhembach: [49.301, 11.08],
  Roth: [49.246, 11.091],
  Schwabach: [49.329, 11.021],
  Schwanstetten: [49.328, 11.124],
  Spalt: [49.175, 10.927],
  Wendelstein: [49.353, 11.149],
};

export const GEWERKE = ["Elektro", "Heizung & Sanitär", "Maler", "Schreiner", "Dach", "Garten", "Sonstiges"] as const;

/** Luftlinie in km */
export function entfernung(a: [number, number], b: [number, number]) {
  const r = Math.PI / 180;
  const x = (b[1] - a[1]) * r * Math.cos(((a[0] + b[0]) / 2) * r);
  const y = (b[0] - a[0]) * r;
  return Math.sqrt(x * x + y * y) * 6371;
}

export function naechsterOrt(punkt: [number, number]) {
  return Object.entries(ORTE).sort((a, b) => entfernung(punkt, a[1]) - entfernung(punkt, b[1]))[0]![0];
}
