-- Geplante RLS-Policies für Supabase (NOCH NICHT AKTIV – wird von der App nicht automatisch ausgeführt)
--
-- Heute: Die App verbindet sich als Datenbank-Besitzer (DATABASE_URL) und prüft selbst in jeder
-- Abfrage "WHERE betrieb_id = <eigener Betrieb>". RLS ist in db/schema.sql auf allen Tabellen an,
-- ohne Policies – damit kommt über die Supabase-REST-API (anon-Key) niemand an Daten.
--
-- Später (zweite Sicherheitsstufe): Die App verbindet sich mit einer eigenen Rolle ohne
-- BYPASSRLS und setzt pro Anfrage den Betrieb:
--     BEGIN; SELECT set_config('app.betrieb_id', '<uuid>', true); ... ; COMMIT;
-- Dann schützt die Datenbank selbst davor, dass ein Fehler im Code fremde Daten zeigt.
-- Kundenseiten (Link-Token) und Login laufen weiter über die Besitzer-Rolle.
--
-- Ausführen im Supabase SQL-Editor, Passwort vorher ersetzen:

CREATE ROLE kommt_gleich_app LOGIN PASSWORD 'HIER-LANGES-PASSWORT' NOBYPASSRLS;
GRANT USAGE ON SCHEMA public TO kommt_gleich_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON betrieb, auftrag, benachrichtigung,
  kunden_antwort, bewertung, anfrage TO kommt_gleich_app;
-- Mitarbeiter: Spalte "rolle" ist nicht änderbar (kein Monteur -> Inhaber über SQL)
GRANT SELECT, INSERT, DELETE ON mitarbeiter TO kommt_gleich_app;
GRANT UPDATE (name, email, passwort_hash, handy) ON mitarbeiter TO kommt_gleich_app;

-- Hilfsfunktion: eigener Betrieb aus der Sitzung (leer = nichts sichtbar)
CREATE OR REPLACE FUNCTION app_betrieb() RETURNS uuid
  LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('app.betrieb_id', true), '')::uuid $$;

CREATE POLICY eigener_betrieb ON betrieb FOR ALL TO kommt_gleich_app
  USING (id = app_betrieb()) WITH CHECK (id = app_betrieb());

CREATE POLICY eigene_mitarbeiter ON mitarbeiter FOR ALL TO kommt_gleich_app
  USING (betrieb_id = app_betrieb()) WITH CHECK (betrieb_id = app_betrieb());

CREATE POLICY eigene_auftraege ON auftrag FOR ALL TO kommt_gleich_app
  USING (betrieb_id = app_betrieb()) WITH CHECK (betrieb_id = app_betrieb());

CREATE POLICY eigene_anfragen ON anfrage FOR ALL TO kommt_gleich_app
  USING (betrieb_id = app_betrieb()) WITH CHECK (betrieb_id = app_betrieb());

CREATE POLICY eigene_bewertungen ON bewertung FOR SELECT TO kommt_gleich_app
  USING (betrieb_id = app_betrieb());

CREATE POLICY sms_eigener_auftraege ON benachrichtigung FOR ALL TO kommt_gleich_app
  USING (EXISTS (SELECT 1 FROM auftrag a WHERE a.id = auftrag_id AND a.betrieb_id = app_betrieb()))
  WITH CHECK (EXISTS (SELECT 1 FROM auftrag a WHERE a.id = auftrag_id AND a.betrieb_id = app_betrieb()));

CREATE POLICY antworten_eigener_auftraege ON kunden_antwort FOR ALL TO kommt_gleich_app
  USING (EXISTS (SELECT 1 FROM auftrag a WHERE a.id = auftrag_id AND a.betrieb_id = app_betrieb()))
  WITH CHECK (EXISTS (SELECT 1 FROM auftrag a WHERE a.id = auftrag_id AND a.betrieb_id = app_betrieb()));
