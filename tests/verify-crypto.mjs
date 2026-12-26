// Alles verschlüsselt: Server sieht keinen Klartext; falsches Passwort scheitert; Schlüssel bleibt pro Gerät gemerkt.
import { makeServer, device, assert, settle, reopen, PW } from './_h.mjs'; import { setup, importPdf } from './_fin.mjs';
const srv = makeServer(); const A = await device(srv), p = A.p;
await p.click('#addPlan'); await p.fill('input[name=title]', 'GEHEIMTERMIN Zahnarzt'); await p.click('#f .btn.pri');
await p.click('nav.tabs button:has-text("Notizbuch")'); await p.click('[data-k-nnew]'); await p.fill('#nttl', 'Tagebuch'); await p.click('#ned'); await p.keyboard.type('Sehr private Notiz'); await p.click('.tabhead h1');
await setup(p); await importPdf(p); await settle(p, 1200);
const raw = JSON.stringify([...srv.rows.values()]);
assert(srv.rows.size >= 5, 'Dokumente gespeichert: ' + [...srv.rows.keys()]);
for (const w of ['GEHEIMTERMIN', 'Zahnarzt', 'Sehr private', 'Tagebuch', 'Kenan', 'REWE', 'Hausverwaltung', '23.45', '1850', 'Lebensmittel', 'Magnesium', 'Bürotag'])
  assert(!raw.includes(w), 'Klartext auf dem Server: ' + w);
for (const r of srv.rows.values()) if (r.id !== 'meta') assert(Object.keys(r.box).sort().join() === 'ct,iv,v', 'nur iv/ct: ' + r.id);
const meta = srv.rows.get('meta').box; assert(meta.alg.includes('AES-GCM') && meta.iter >= 300000 && meta.salt && meta.check.ct, 'Meta');
// gleiches Gerät neu laden: kein Passwort nötig (Schlüssel gemerkt, nicht auslesbar)
await reopen(p); assert(!(await p.isVisible('#gate')), 'kein Passwort nach Neuladen');
assert(await p.evaluate(async () => { const db = await new Promise(r => { const q = indexedDB.open('mein-planer'); q.onsuccess = () => r(q.result); }); const k = await new Promise(r => { const q = db.transaction('keys').objectStore('keys').get('u1'); q.onsuccess = () => r(q.result); }); return k && k.extractable === false; }), 'Schlüssel nicht exportierbar');
// neues Gerät: falsches Passwort scheitert, nichts sichtbar
const B = await device(srv, { setup: false });
await B.p.waitForSelector('#gate input[name=pw]'); assert(!(await B.p.$('#gate input[name=pw2]')), 'kein Neu-Einrichten auf Gerät 2');
await B.p.fill('#gate input[name=pw]', 'falsches passwort 123'); await B.p.click('#gate button.btn.pri');
await B.p.waitForFunction(() => document.querySelector('#gerr')?.textContent.length > 0, null, { timeout: 20000 });
assert((await B.p.textContent('#gerr')).includes('Falsches Passwort'), 'falsches PW abgelehnt');
assert(!(await B.p.content()).includes('GEHEIMTERMIN'), 'nichts entschlüsselt ohne PW');
await B.p.fill('#gate input[name=pw]', PW); await B.p.click('#gate button.btn.pri'); await B.p.waitForFunction(() => window.__planer?.S, null, { timeout: 20000 });
assert((await B.p.textContent('#planList')).includes('GEHEIMTERMIN'), 'mit richtigem PW sichtbar');
// Sperren: danach wieder Passwort nötig
await B.p.evaluate(() => Backend.lock()); await B.p.waitForSelector('#gate input[name=pw]', { timeout: 15000 });
assert(A.errs.length === 0 && B.errs.length === 0, 'JS-Fehler ' + A.errs + B.errs); await A.b.close(); console.log('crypto verification passed');
