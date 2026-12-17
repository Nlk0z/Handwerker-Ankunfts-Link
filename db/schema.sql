-- Datenmodell Handwerker-Ankunfts-Link
-- Läuft unverändert auf der Demo-Datenbank (PGlite) und auf Supabase/Postgres.
-- Alle Befehle sind wiederholbar (IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS betrieb (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  telefon       text,
  sms_absender  text,                       -- max. 11 Zeichen, z. B. "ElektroMaier"
  karte_aktiv   boolean NOT NULL DEFAULT true,
  tarif         text NOT NULL DEFAULT 'test',
  erstellt_am   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mitarbeiter (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  betrieb_id    uuid NOT NULL REFERENCES betrieb(id) ON DELETE CASCADE,
  name          text NOT NULL,
  email         text NOT NULL UNIQUE,
  passwort_hash text NOT NULL,
  rolle         text NOT NULL DEFAULT 'monteur' CHECK (rolle IN ('inhaber', 'monteur')),
  erstellt_am   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS auftrag (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  betrieb_id        uuid NOT NULL REFERENCES betrieb(id) ON DELETE CASCADE,
  mitarbeiter_id    uuid REFERENCES mitarbeiter(id) ON DELETE SET NULL,
  kunde_name        text NOT NULL,
  kunde_telefon     text NOT NULL,          -- Format +49...
  adresse           text,
  termin_datum      date NOT NULL,
  fenster_von       time,
  fenster_bis       time,
  status            text NOT NULL DEFAULT 'geplant'
                    CHECK (status IN ('geplant', 'unterwegs', 'angekommen', 'erledigt', 'storniert')),
  eta               timestamptz,            -- voraussichtliche Ankunft
  losgefahren_am    timestamptz,
  angekommen_am     timestamptz,
  link_token        text NOT NULL UNIQUE,
  link_gueltig_bis  timestamptz NOT NULL,
  pos_lat           double precision,       -- letzte Position des Monteurs
  pos_lng           double precision,
  pos_zeit          timestamptz,
  notiz             text,
  erstellt_am       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS auftrag_betrieb_datum ON auftrag (betrieb_id, termin_datum);

CREATE TABLE IF NOT EXISTS benachrichtigung (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auftrag_id   uuid NOT NULL REFERENCES auftrag(id) ON DELETE CASCADE,
  typ          text NOT NULL CHECK (typ IN ('losgefahren', 'bald_da', 'verspaetung', 'anruf_wunsch')),
  text         text NOT NULL,
  status       text NOT NULL CHECK (status IN ('demo', 'gesendet', 'fehler')),
  anbieter_id  text,
  fehler       text,
  gesendet_am  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS benachrichtigung_auftrag ON benachrichtigung (auftrag_id);

-- Rückmeldungen des Kunden über die Kundenseite (z. B. "Passt", "Bitte vorher anrufen", Hinweis)
CREATE TABLE IF NOT EXISTS kunden_antwort (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auftrag_id   uuid NOT NULL REFERENCES auftrag(id) ON DELETE CASCADE,
  typ          text NOT NULL CHECK (typ IN ('passt', 'anrufen', 'hinweis')),
  text         text,                       -- nur bei typ = 'hinweis', max. 300 Zeichen
  gelesen_am   timestamptz,
  erstellt_am  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS kunden_antwort_auftrag ON kunden_antwort (auftrag_id);

-- Handynummer des Mitarbeiters: dorthin geht z. B. die SMS, wenn ein Kunde um Anruf bittet
ALTER TABLE mitarbeiter ADD COLUMN IF NOT EXISTS handy text;

-- Ältere Datenbanken: neuen SMS-Typ 'anruf_wunsch' (geht an den Monteur, nicht an den Kunden) erlauben
ALTER TABLE benachrichtigung DROP CONSTRAINT IF EXISTS benachrichtigung_typ_check;
ALTER TABLE benachrichtigung ADD CONSTRAINT benachrichtigung_typ_check
  CHECK (typ IN ('losgefahren', 'bald_da', 'verspaetung', 'anruf_wunsch'));

-- Website des Betriebs (optional): wird dem Kunden auf der Kundenseite als Link gezeigt
ALTER TABLE betrieb ADD COLUMN IF NOT EXISTS website text;

-- Betrieb in der Kundensuche: nur wenn er es selbst einschaltet
ALTER TABLE betrieb ADD COLUMN IF NOT EXISTS oeffentlich boolean NOT NULL DEFAULT false;
ALTER TABLE betrieb ADD COLUMN IF NOT EXISTS gewerk text;
ALTER TABLE betrieb ADD COLUMN IF NOT EXISTS ort text;
ALTER TABLE betrieb ADD COLUMN IF NOT EXISTS beschreibung text;
-- Link zum Bewerten bei Google (aus dem Google-Unternehmensprofil)
ALTER TABLE betrieb ADD COLUMN IF NOT EXISTS google_link text;

-- Bewertungen auf "Kommt gleich": eine pro erledigtem Auftrag (auftrag_id leer = Demo-Beispiel)
CREATE TABLE IF NOT EXISTS bewertung (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  betrieb_id   uuid NOT NULL REFERENCES betrieb(id) ON DELETE CASCADE,
  auftrag_id   uuid UNIQUE REFERENCES auftrag(id) ON DELETE SET NULL,
  sterne       int NOT NULL CHECK (sterne BETWEEN 1 AND 5),
  text         text,
  name         text,
  erstellt_am  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bewertung_betrieb ON bewertung (betrieb_id);

-- Terminanfragen von Kunden aus der Suche
CREATE TABLE IF NOT EXISTS anfrage (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  betrieb_id     uuid NOT NULL REFERENCES betrieb(id) ON DELETE CASCADE,
  token          text NOT NULL UNIQUE,
  kunde_name     text NOT NULL,
  kunde_telefon  text NOT NULL,
  adresse        text NOT NULL,
  wunsch_datum   date NOT NULL,
  wunsch_zeit    text NOT NULL CHECK (wunsch_zeit IN ('egal', 'vormittag', 'nachmittag')),
  beschreibung   text NOT NULL,
  status         text NOT NULL DEFAULT 'neu' CHECK (status IN ('neu', 'angenommen', 'abgelehnt')),
  auftrag_id     uuid REFERENCES auftrag(id) ON DELETE SET NULL,
  erstellt_am    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS anfrage_betrieb ON anfrage (betrieb_id, status);

-- Zähler für Rate-Limits (Login, Registrierung, Kunden-Formulare), siehe src/lib/schutz.ts
CREATE TABLE IF NOT EXISTS zugriff_limit (
  schluessel  text NOT NULL,
  zeit        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS zugriff_limit_schluessel ON zugriff_limit (schluessel, zeit);

-- Sicherheit (Supabase): Row Level Security überall an. Die App selbst verbindet sich als
-- Datenbank-Besitzer über DATABASE_URL und ist davon nicht betroffen. Ohne Policies bekommen
-- die öffentlichen Supabase-Rollen (anon/authenticated, z. B. über die REST-API mit dem
-- anon-Key) aber gar nichts zu sehen. Geplante Policies für später: db/supabase-rls.sql
ALTER TABLE betrieb          ENABLE ROW LEVEL SECURITY;
ALTER TABLE mitarbeiter      ENABLE ROW LEVEL SECURITY;
ALTER TABLE auftrag          ENABLE ROW LEVEL SECURITY;
ALTER TABLE benachrichtigung ENABLE ROW LEVEL SECURITY;
ALTER TABLE kunden_antwort   ENABLE ROW LEVEL SECURITY;
ALTER TABLE bewertung        ENABLE ROW LEVEL SECURITY;
ALTER TABLE anfrage          ENABLE ROW LEVEL SECURITY;
ALTER TABLE zugriff_limit    ENABLE ROW LEVEL SECURITY;

-- Zusätzlich: den Supabase-API-Rollen die Rechte ganz entziehen (gibt es nur auf Supabase)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    EXECUTE 'REVOKE ALL ON betrieb, mitarbeiter, auftrag, benachrichtigung, kunden_antwort, bewertung, anfrage, zugriff_limit FROM anon, authenticated';
  END IF;
END $$;
