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
function themeDialog() {
  const before = Themes.current; let chosen = before, done = false;
  const sw = t => t.auto ? `<span class="tsw" style="background:linear-gradient(135deg,#e9e9ec 50%,#141517 50%)"><i style="background:#121214"></i><i style="background:#e98a52"></i></span>`
    : `<span class="tsw" style="background:${t.grad ? `linear-gradient(135deg,${t.bg},${t.bg2})` : t.bg}"><b style="background:${t.card}"></b><i style="background:${t.pill}"></i><i style="background:${t.acc}"></i></span>`;
  P.openDlg(`<h3>Farben & Design</h3><p class="ts" style="margin-top:-8px">Tippe ein Schema an – die Vorschau siehst du sofort.</p>
    <div class="tgrid">${Themes.list.map(t => `<button type="button" class="topt" data-skin-pick="${t.id}" aria-pressed="${t.id === before}">${sw(t)}<span class="tn">${esc(t.name)}</span><span class="tm2">${esc(t.mood)}</span></button>`).join('')}</div>`,
    () => { done = true; Themes.apply(chosen); if (P.S && P.S.theme !== chosen) { P.S.theme = chosen; P.saveS(); } });
  const dlg = $('#dlg');
  dlg.onclick = e => { const b = e.target.closest('[data-skin-pick]'); if (!b) return; chosen = b.dataset.skinPick; Themes.apply(chosen, false);
    dlg.querySelectorAll('[data-skin-pick]').forEach(x => x.setAttribute('aria-pressed', x === b)); };
  $('#fcan').onclick = () => { done = true; Themes.apply(before, false); P.closeDlg(); };
  $('#ov').addEventListener('click', function rv(e) { if (done) return this.removeEventListener('click', rv); if (e.target.id === 'ov') { done = true; Themes.apply(before, false); this.removeEventListener('click', rv); } });
}
const tcss = document.createElement('style'); tcss.textContent = `
.tgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:10px;margin-bottom:6px}
.topt{display:grid;gap:4px;text-align:left;padding:8px;border-radius:16px;background:var(--soft);border:2px solid transparent;min-height:44px}
.topt[aria-pressed=true]{border-color:var(--pill)}
.tsw{display:block;position:relative;height:58px;border-radius:12px;overflow:hidden;box-shadow:inset 0 0 0 1px rgba(0,0,0,.06)}
.tsw b{position:absolute;left:10px;top:10px;right:26px;bottom:10px;border-radius:8px}
.tsw i{position:absolute;width:16px;height:16px;border-radius:50%;right:8px;box-shadow:0 0 0 2px rgba(255,255,255,.6)}
.tsw i:nth-of-type(1){top:10px}.tsw i:nth-of-type(2){bottom:10px}
.tn{font-weight:700;font-size:13px}.tm2{font-size:11px;color:var(--mute)}`; document.head.appendChild(tcss);
P.themeDialog = themeDialog;
P.accountMenu = btn => P.showMenu(btn, [
  [`Angemeldet: ${esc(Backend.email || '–')}`, '', () => {}],
  ['Farben & Design', '', themeDialog],
  ['Als App installieren', '', installDialog],
  ['Kurzbefehl einrichten', '', () => P.shortcutDialog?.()],
  ['Sicherung herunterladen', '', P.backupDownload],
  ['Sicherung einspielen', '', restoreDialog],
  ['Sperren (Passwort beim nächsten Öffnen)', '', () => Backend.lock()],
  ['Abmelden', 'd', () => Backend.signOut()]
]);

/* Offline-Cache: nur auf echtem https bzw. localhost */
if ('serviceWorker' in navigator && /^https:|^http:\/\/(localhost|127\.)/.test(location.href)) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

/* Kurzbefehl per Link: ?schritte=8432&wasser=1500ml&schlaf=7,5&termin=2026-12-24;10:00;Titel */
// Werte stehen am besten hinter # (verlässt das Gerät nie); ? geht weiterhin
const KEYS = ['datum', 'schritte', 'wasser', 'schlaf', 'termin', 'stag', 'wtag'];
P.urlShortcut = async () => {
  const hash = location.hash.slice(1), q = new URLSearchParams(location.search), h = new URLSearchParams(hash.includes('=') ? hash : '');
  const lines = ['PLANER']; for (const src of [q, h]) for (const k of KEYS) for (const v of src.getAll(k)) if (v.trim()) lines.push(`${k}=${v.trim()}`);
  if (lines.length === 1) { if ([...h.keys()].length) { P.banner('Der Link enthält keine Planer-Werte (' + esc([...h.keys()].slice(0, 5).join(', ')) + ').'); try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {} } return null; }
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  try { const r = await P.applyShortcut(lines.join('\n')); P.sel = r.k; await P.loadWeek(); P.render();
    P.banner('Vom iPhone übernommen: ' + (r.done.join(', ') || 'keine neuen Werte')); setTimeout(() => $('#banner').classList.remove('on'), 8000); return r; }
  catch (e) { P.banner('Kurzbefehl-Daten nicht erkannt: ' + e.message); return null; }
};
// Planer ist schon offen und der Kurzbefehl ändert nur den Teil hinter # → ebenfalls übernehmen
addEventListener('hashchange', () => { if (location.hash.includes('=') && window.__planer?.S) P.urlShortcut(); });

}
