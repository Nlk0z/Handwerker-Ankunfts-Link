"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

type Punkt = [number, number];
export type Route = { punkte: Punkt[]; start: string; ende: string };

/** Stelle auf der Strecke, die zum Zeitanteil (0 bis 1) passt, plus der schon gefahrene Teil. */
function aufStrecke(punkte: Punkt[], anteil: number): { ort: Punkt; gefahren: Punkt[] } {
  const laengen = punkte.slice(1).map((p, i) => L.latLng(punkte[i]!).distanceTo(p));
  let rest = laengen.reduce((a, b) => a + b, 0) * Math.min(1, Math.max(0, anteil));
  for (let i = 0; i < laengen.length; i++) {
    const l = laengen[i]!;
    if (l > 0 && rest <= l) {
      const [a, b] = [punkte[i]!, punkte[i + 1]!];
      const ort: Punkt = [a[0] + ((b[0] - a[0]) * rest) / l, a[1] + ((b[1] - a[1]) * rest) / l];
      return { ort, gefahren: [...punkte.slice(0, i + 1), ort] };
    }
    rest -= l;
  }
  return { ort: punkte[punkte.length - 1]!, gefahren: punkte };
}

const WAGEN = L.divIcon({
  className: "",
  html: `<div style="width:38px;height:38px;border-radius:9999px;background:#2563eb;border:3px solid white;box-shadow:0 2px 8px #0006;display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="white" stroke-width="2" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg></div>`,
  iconSize: [38, 38],
  iconAnchor: [19, 19],
});
const ZIEL = L.divIcon({
  className: "",
  html: `<div style="width:20px;height:20px;border-radius:9999px;background:#1c1917;border:5px solid white;box-shadow:0 2px 6px #0006"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
});

/** Karte (OpenStreetMap): echter Standort des Monteurs oder im Demo-Modus eine Beispielroute. */
export default function Karte({ position, route }: { position?: { lat: number; lng: number } | null; route?: Route | null }) {
  const element = useRef<HTMLDivElement>(null);
  const karte = useRef<L.Map | null>(null);
  const wagen = useRef<L.Marker | null>(null);

  useEffect(() => {
    const m = L.map(element.current!, { zoomControl: false }).setView([49.2655, 11.0535], 13);
    karte.current = m;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(m);
    return () => { m.remove(); karte.current = null; wagen.current = null; };
  }, []);

  const lat = position?.lat;
  const lng = position?.lng;
  const start = route?.start;
  const ende = route?.ende;

  useEffect(() => {
    const m = karte.current;
    if (!m) return;
    const setzen = (p: Punkt) => {
      if (wagen.current) wagen.current.setLatLng(p);
      else wagen.current = L.marker(p, { icon: WAGEN, zIndexOffset: 1000 }).addTo(m);
    };

    if (!route) {
      if (lat == null || lng == null) return;
      setzen([lat, lng]);
      m.setView([lat, lng], Math.max(m.getZoom(), 14));
      return;
    }

    const von = new Date(route.start).getTime();
    const bis = new Date(route.ende).getTime();
    const ganz = L.polyline(route.punkte, { color: "#2563eb", weight: 6, opacity: 0.85 }).addTo(m);
    const gefahren = L.polyline([], { color: "#a8a29e", weight: 6 }).addTo(m);
    const ziel = L.marker(route.punkte[route.punkte.length - 1]!, { icon: ZIEL }).addTo(m);
    m.fitBounds(ganz.getBounds(), { padding: [28, 28], animate: false });
    const bewegen = () => {
      const s = aufStrecke(route.punkte, (Date.now() - von) / Math.max(1, bis - von));
      setzen(s.ort);
      gefahren.setLatLngs(s.gefahren);
    };
    bewegen();
    const t = setInterval(bewegen, 1000);
    return () => { clearInterval(t); ganz.remove(); gefahren.remove(); ziel.remove(); };
    // Die Strecke selbst ändert sich während einer Fahrt nicht, nur die Zeiten
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng, start, ende]);

  return <div ref={element} className="relative z-0 h-72 overflow-hidden rounded-[var(--radius-karte)] ring-1 ring-rand" />;
}
