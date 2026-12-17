import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // "npm run check" baut nach .next-pruef, damit ein laufender Dev-Server (.next) nicht gestört wird
  distDir: process.env.PRUEF_BUILD ? ".next-pruef" : ".next",
  // Der Prüf-Build bekommt eine eigene tsconfig, damit Next die normale nicht umschreibt
  typescript: { tsconfigPath: process.env.PRUEF_BUILD ? "tsconfig.pruef.json" : "tsconfig.json" },
  // Das runde "N" von Next (nur beim Entwickeln) verdeckt sonst Knöpfe unten links
  devIndicators: false,
  // PGlite (eingebaute Demo-Datenbank) bringt WASM-Dateien mit und darf nicht gebündelt werden.
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingIncludes: {
    "/**": ["./db/schema.sql"],
  },
  // Sicherheits-Header für alle Seiten
  async headers() {
    const dev = process.env.NODE_ENV !== "production";
    const csp = [
      "default-src 'self'",
      // Next.js braucht Inline-Skripte zum Starten der Seite; eval nur beim Entwickeln (Hot Reload)
      `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https://tile.openstreetmap.org https://*.tile.openstreetmap.org",
      `connect-src 'self'${dev ? " ws: wss:" : ""}`,
      "font-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'self'",
    ].join("; ");
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          // Kunden-Links enthalten den geheimen Token: nie als Referer an fremde Seiten weitergeben
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "geolocation=(self), camera=(), microphone=(), payment=()" },
          ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }]),
        ],
      },
    ];
  },
  // iPhone-Vorschau für den PC: http://localhost:3000/iphone
  async rewrites() {
    return [{ source: "/iphone", destination: "/iphone.html" }];
  },
};

export default nextConfig;
