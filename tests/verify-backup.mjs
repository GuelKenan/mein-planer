// Sicherung herunterladen und auf einem frischen Server einspielen (Notfall-Wiederherstellung)
import { makeServer, device, assert, settle } from './_h.mjs';
import fs from 'fs';
const srv = makeServer(); const A = await device(srv), p = A.p;
await p.click('#addPlan'); await p.fill('input[name=title]', 'Wichtig BACKUPTEST'); await p.click('#f .btn.pri'); await settle(p);
const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(() => window.__planer.backupDownload())]);
const file = '/tmp/mp-backup.json'; await dl.saveAs(file); const j = JSON.parse(fs.readFileSync(file, 'utf8'));
assert(j.app === 'mein-planer' && j.rows.length >= 2 && !JSON.stringify(j).includes('BACKUPTEST'), 'Sicherung verschlüsselt, ' + j.rows.length + ' Zeilen');
// Format wie das automatische Backup (nur rows) wird auch akzeptiert
fs.writeFileSync('/tmp/mp-rows.json', JSON.stringify(j.rows.filter(r => r.id !== 'meta')));
// frischer Server mit derselben Meta (Notfall: Daten weg, Passwort gleich)
const srv2 = makeServer(); srv2.rows.set('meta', srv.rows.get('meta'));
const B = await device(srv2);
assert(!(await B.p.textContent('#planList')).includes('BACKUPTEST'), 'neuer Server leer');
await B.p.click('#acctBtn'); await B.p.click('#menu button:has-text("Sicherung einspielen")');
await B.p.setInputFiles('#rfile', '/tmp/mp-rows.json'); await B.p.click('#f .btn.pri'); await B.p.waitForTimeout(1500);
assert((await B.p.textContent('#planList')).includes('BACKUPTEST'), 'nach Einspielen sichtbar');
assert((await B.p.textContent('#banner')).includes('übernommen'), 'Rückmeldung');
const n = [...srv2.rows.keys()].filter(k => k !== 'meta').length; assert(n >= 1, 'auf Server geschrieben ' + n);
assert(A.errs.length === 0 && B.errs.length === 0, 'JS-Fehler ' + A.errs + B.errs); await A.b.close(); console.log('backup verification passed');
