# Mein Planer

Persönlicher All-in-one-Planer: **Heute** (Tagesplan mit Vorlagen, Tracker, Gewohnheiten, Wasser, Stimmung, Energie), **Kalender**, **Einkauf**, **Routinen**, **Notizbuch**, **Finanzen** (Kontoauszug-Import PDF/CSV), **Regeln** und **Auswertung**.

Live: https://guelkenan.github.io/mein-planer/

## Sicherheit
- Login per E-Mail-Link (Supabase Auth).
- **Alle Daten werden im Browser mit dem Planer-Passwort verschlüsselt** (AES-GCM 256, Schlüssel per PBKDF2-SHA256 mit 310.000 Runden), bevor sie gespeichert werden. Der Server sieht nur verschlüsselte Daten.
- Der Schlüssel wird pro Gerät als nicht auslesbarer `CryptoKey` in IndexedDB gemerkt. „Sperren“ im Menü ⋯ entfernt ihn.
- Kontoauszüge werden nur lokal im Browser gelesen (pdf.js liegt in `vendor/`), nie hochgeladen; die Originaldatei wird nie gespeichert, IBANs werden gekürzt.
- Datenbank-Regeln (RLS): Jeder Login sieht nur die eigenen Zeilen. `js/config.js` enthält nur den öffentlichen *publishable key*.
- Keine Fremd-Requests: Schrift, Supabase-Client und PDF-Leser liegen im Repository. Einzige Ausnahme: die Titel-Vorschläge bei Filme & Serien schicken nur den getippten Suchbegriff an Wikipedia/Wikidata (abschaltbar direkt im Tab).

## App & offline
Installierbar als App (iPhone: Teilen → Zum Home-Bildschirm; Mac Safari: Ablage → Zum Dock hinzufügen). Ein Service Worker hält die App offline verfügbar; Änderungen ohne Netz werden später automatisch hochgeladen.

## Kurzbefehl (iPhone)
`https://guelkenan.github.io/mein-planer/?schritte=8432&wasser=1500ml&schlaf=7,5&termin=2026-12-24;10:00;Titel` – Anleitung im Planer unter ⋯ → Kurzbefehl einrichten.

## Datenbank
Schema in `supabase/schema.sql`. Backups und Keep-alive laufen im privaten Repository `mein-planer-backup`.

## Tests
`sh tests/run-all.sh` (Playwright + Chrome; Supabase wird im Test nachgebaut). Echte Kontoauszüge gehören **nie** ins Repository (`.gitignore`).
