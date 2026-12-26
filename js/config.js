// Öffentliche Supabase-Angaben. Der "publishable key" darf öffentlich sein: Ohne Login
// erlauben die Datenbank-Regeln nur das Lesen der Keep-alive-Tabelle, und alle Planer-Daten
// sind zusätzlich mit deinem Planer-Passwort verschlüsselt. Niemals den secret/service_role-Key hier eintragen.
window.PLANER_CONFIG = {
  url: 'https://lmlflhdkxfgyysigssjb.supabase.co',
  key: 'sb_publishable_80VeZwXlD8LznWboc-sbHA_s0PCz0xH'
};
