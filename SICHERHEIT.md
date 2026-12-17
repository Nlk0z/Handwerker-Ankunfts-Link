# Sicherheits-Check vor dem ersten Deploy

Stand 2026-12-17 (Claude), Grundlage: Stand von `demo/auftraege-fuer-heute` (inkl. Kundenbereich,
Bewertungen, Terminanfragen). Ziel: Vercel + Supabase + seven.io.

## Geprüft – war schon in Ordnung

- **Fremde Aufträge über die ID in der URL:** Jede Abfrage im Betriebsbereich filtert auf `betrieb_id`
  des angemeldeten Nutzers (`auftragLaden`, `anfrageLaden`, Status, Losfahren, Verspätung, Position).
  Getestet: Zweiter Betrieb öffnet `/app/auftrag/<Demo-ID>` → nur die 404-Seite, keine Daten.
- **Kunden-Links:** 16 Zeichen Zufall (96 Bit) – nicht erratbar. Kundenseite zeigt keine Telefonnummer/Notiz.
  Link läuft nach Erledigt (24 h) bzw. Absage (2 h) ab.
- **Registrierung kann keine Rolle setzen:** Rolle ist fest `inhaber` des *neuen* Betriebs, Mitarbeiter
  sind fest `monteur`. Getestet mit mitgeschicktem `rolle=admin` → ignoriert.
- **Betriebs-Einstellungen:** nur Inhaber (serverseitig geprüft). Es gibt keine Admin-Route.
- **SQL-Injection:** überall Parameter (`$1, $2 …`), keine zusammengesetzten Nutzereingaben im SQL.
- **XSS:** React escaped alles, kein `dangerouslySetInnerHTML`, kein `innerHTML` mit Nutzerdaten.
  Getestet: Name `<script>alert(1)</script>` erscheint nur als Text.
- **Secrets:** Kein `NEXT_PUBLIC_`-Wert, alle Keys nur in Server-Dateien (`server-only`).
  Client-Bundle durchsucht: kein Key, kein DB-Zugang, kein seven.io-Aufruf.
- **Passwörter:** scrypt mit Salt, Vergleich in konstanter Zeit. Login-Cookie `httpOnly`, `secure`, `sameSite=lax`.
- **CSRF:** Server-Aktionen prüfen Origin (Next.js), Cookie ist `sameSite=lax`.
- **Cron-Route:** nur mit `CRON_SECRET`.
- **Uploads:** gibt es keine.
- **Fehlermeldungen nach außen:** Next zeigt im Produktivbetrieb keine Fehlerdetails an Nutzer; API-Routen geben nur eigene, kurze Texte zurück.

## Gefixt

- **Rate-Limit Login:** 10 Fehlversuche pro E-Mail bzw. 30 pro IP in 15 Minuten → gesperrt.
  Zählung in der Datenbank (Tabelle `zugriff_limit`), gilt also auch auf Vercel mit mehreren Instanzen.
  Getestet: Versuch 11 → „Zu viele Versuche“.
- **Login verrät nicht mehr über die Antwortzeit, ob es eine E-Mail gibt** (Passwort wird immer gerechnet).
- **Rate-Limit Registrierung:** 5 pro IP und Stunde.
- **Rate-Limit Kunden-Formulare:** Rückmeldung/Bewertung 30 pro IP in 10 Min, Terminanfrage zusätzlich 5 pro IP und Stunde.
- **SMS-Kostenbremse (seven.io):** max. 10 SMS pro Auftrag und 200 pro Betrieb in 24 h. Darüber wird nichts
  verschickt, nur als Fehler protokolliert (`src/lib/sms.ts`).
- **Eingaben serverseitig geprüft:** Längen (Name 100, Adresse 200, Notiz 1000 …), Steuerzeichen raus,
  echtes Datum, Uhrzeit-Format, E-Mail-Format, UUIDs, Status nur aus erlaubter Liste, Fahrzeit 1–240,
  Position nur endliche Zahlen. Server-Aktionen sind von außen direkt aufrufbar – vorher konnten kaputte
  Werte Datenbankfehler auslösen.
- **Supabase RLS:** in `db/schema.sql` auf allen Tabellen an (ohne Policies), plus `REVOKE` für `anon`/`authenticated`.
  Damit kommt über die Supabase-REST-API mit dem anon-Key niemand an Daten. Die App selbst verbindet
  sich als DB-Besitzer und ist nicht betroffen.
- **Geplante RLS-Policies** für eine eigene App-Rolle (zweite Sicherheitsstufe): `db/supabase-rls.sql`.
- **AUTH_SECRET:** muss mind. 32 Zeichen haben, sobald echte DB *oder* echte SMS genutzt werden – sonst startet der Login nicht.
  JWT nur mit HS256.
- **Sicherheits-Header** (`next.config.ts`): Content-Security-Policy, `X-Frame-Options`, `nosniff`,
  `Referrer-Policy: same-origin` (Kunden-Token landet nicht als Referer bei OpenStreetMap oder Betriebs-Websites),
  `Permissions-Policy`, HSTS.
- **Fehlerseite** `src/app/error.tsx` ohne technische Details.
- **npm audit:** PostCSS-Lücke in Next 15 → per `overrides` auf postcss 8.5.35 angehoben. Jetzt 0 Lücken.

## Offen (vor bzw. nach dem Deploy)

- [ ] In Vercel setzen: `AUTH_SECRET` (lang, zufällig), `DATABASE_URL`, `SEVEN_API_KEY`, `APP_URL`, `CRON_SECRET`.
      Keys nie ins Repo (`.env` ist in `.gitignore`). Falls je ein Key irgendwo gelandet ist: rotieren.
- [ ] In Supabase nach dem ersten Start prüfen: Table Editor zeigt bei allen Tabellen „RLS enabled“;
      Security Advisor ohne Warnungen.
- [ ] Optional später: App über eigene Rolle mit `db/supabase-rls.sql` laufen lassen (Datenbank schützt dann selbst).
- [ ] 2FA für Vercel-, Supabase-, seven.io- und GitHub-Konto. In seven.io ein Ausgabelimit setzen.
- [ ] Monteure sehen alle Aufträge des eigenen Betriebs (so gewollt). Falls nicht: auf `mitarbeiter_id` einschränken.
- [ ] Registrierung sagt „E-Mail schon registriert“ (verrät, dass es die E-Mail gibt) – für Nutzerfreundlichkeit bewusst gelassen.
- [ ] Kein „Passwort vergessen“ und keine Sitzungs-Abmeldung auf allen Geräten (Cookie 30 Tage gültig).
- [ ] CSP erlaubt noch `'unsafe-inline'` für Skripte (Next.js braucht das ohne Nonce). Später mit Nonce-Middleware verschärfen.
- [ ] Demo-Modus auf Vercel (ohne DB) nutzt ein festes Demo-Geheimnis – dort nur Beispieldaten, aber nie echte Kunden eintragen.
- [ ] Datenschutz: Standortdaten, AV-Verträge (siehe Vault-Notiz).
