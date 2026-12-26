/* Konto-Menü, Sicherung, App-Installation (PWA), Offline-Cache und Kurzbefehl per Link */
{
const P = window.__planer, esc = P.esc;
const $ = s => document.querySelector(s);
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let deferredInstall = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });

P.backupDownload = async () => {
  try { P.download(`Mein-Planer-Sicherung-${P.keyOf(new Date())}.json`, await Backend.backup(), 'application/json'); }
  catch (e) { P.banner('Sicherung fehlgeschlagen: ' + (e.message || e)); }
};
function restoreDialog() {
  P.openDlg(`<h3>Sicherung einspielen</h3><p class="ts">Wähle eine Sicherung aus dem Planer oder aus deinem Backup-Repository (Datei <code>.json</code>). Neuere Stände in der Sicherung ersetzen die aktuellen.</p>
    <label class="fld">Datei<input type="file" id="rfile" accept=".json,application/json"></label><div class="err" id="rerr" role="alert"></div>`,
    () => { const f = $('#rfile').files[0]; if (!f) { $('#rerr').textContent = 'Bitte eine Datei wählen.'; return false; }
      f.text().then(t => Backend.restore(t)).then(n => { P.banner(`${n} Einträge aus der Sicherung übernommen.`); P.render(); }).catch(e => P.banner('Einspielen fehlgeschlagen: ' + e.message)); });
  const sb = $('#f .btn.pri'); if (sb) sb.textContent = 'Einspielen';
}
function installDialog() {
  if (deferredInstall) { deferredInstall.prompt(); deferredInstall.userChoice.finally(() => deferredInstall = null); return; }
  P.openDlg(`<h3>Als App installieren</h3>${isStandalone() ? '<p>Der Planer läuft bereits als App.</p>' : `
    <p><b>iPhone / iPad (Safari):</b> unten auf <b>Teilen</b> (Quadrat mit Pfeil) → <b>Zum Home-Bildschirm</b> → <b>Hinzufügen</b>.</p>
    <p><b>Mac (Safari):</b> Menü <b>Ablage → Zum Dock hinzufügen</b>.</p>
    <p><b>Mac/PC (Chrome oder Edge):</b> in der Adressleiste rechts auf das Installieren-Symbol, oder Menü ⋮ → <b>Planer installieren</b>.</p>
    <p class="ts">Danach öffnet sich der Planer mit eigenem Icon, ohne Browserleiste, und funktioniert auch offline.</p>`}`, () => {});
  const sb = $('#f .btn.pri'); if (sb) sb.textContent = 'Fertig';
}
P.accountMenu = btn => P.showMenu(btn, [
  [`Angemeldet: ${esc(Backend.email || '–')}`, '', () => {}],
  ['Als App installieren', '', installDialog],
  ['Kurzbefehl einrichten', '', () => P.shortcutDialog?.()],
  ['Sicherung herunterladen', '', P.backupDownload],
  ['Sicherung einspielen', '', restoreDialog],
  ['Sperren (Passwort beim nächsten Öffnen)', '', () => Backend.lock()],
  ['Abmelden', 'd', () => Backend.signOut()]
]);

/* Offline-Cache: nur auf echtem https bzw. localhost */
if ('serviceWorker' in navigator && /^https:|^http:\/\/(localhost|127\.)/.test(location.href) && !window.__sbFactory) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

/* Kurzbefehl per Link: ?schritte=8432&wasser=1500ml&schlaf=7,5&termin=2026-12-24;10:00;Titel */
const KEYS = ['datum', 'schritte', 'wasser', 'schlaf', 'termin'];
P.urlShortcut = async () => {
  const q = new URLSearchParams(location.search); if (!KEYS.some(k => q.has(k))) return null;
  const lines = ['PLANER']; for (const k of KEYS) for (const v of q.getAll(k)) if (v.trim()) lines.push(`${k}=${v.trim()}`);
  try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
  try { const r = await P.applyShortcut(lines.join('\n')); P.sel = r.k; await P.loadWeek(); P.render();
    P.banner('Vom iPhone übernommen: ' + (r.done.join(', ') || 'keine neuen Werte')); setTimeout(() => $('#banner').classList.remove('on'), 7000); return r; }
  catch (e) { P.banner('Kurzbefehl-Daten nicht erkannt: ' + e.message); return null; }
};
}
