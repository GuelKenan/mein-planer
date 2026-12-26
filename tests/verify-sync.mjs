// Schnelle Klicks werden nie zurückgesetzt; zweites Gerät bekommt Änderungen live; ältere Stände überschreiben nichts.
import { makeServer, device, assert, settle } from './_h.mjs';
const srv = makeServer(); srv.delay = 250; srv.echoDelay = 900; // langsamer Server, späte Echos
const A = await device(srv), p = A.p;
await p.click('[data-mood="okay"]'); await p.waitForTimeout(120);
await p.click('[data-water="3"]'); await p.waitForTimeout(500);
await p.click('[data-energy="4"]'); await p.waitForTimeout(450);
await p.click('#planList .it:first-child .ck'); await p.waitForTimeout(200);
await p.click('[data-mood="gut"]');
await p.waitForTimeout(4000);
const ui = { mood: await p.getAttribute('[data-mood="gut"]', 'aria-pressed'), water: await p.textContent('#waterTxt'), energy: await p.getAttribute('[data-energy="4"]', 'aria-pressed'), ck: await p.getAttribute('#planList .it:first-child .ck', 'aria-checked') };
assert(ui.mood === 'true' && ui.water.startsWith('3 von') && ui.energy === 'true' && ui.ck === 'true', 'UI zurückgesprungen: ' + JSON.stringify(ui));
const k = await p.evaluate(() => window.__planer.sel);
const row = srv.rows.get('d' + k); assert(row && row.box.ct && !('mood' in row.box), 'Server hat verschlüsselten Tag');
const dec = await p.evaluate(b => Backend._crypto.dec(b), row.box);
assert(dec.mood === 'gut' && dec.water === 3 && dec.energy === 4 && dec.plan[0].done === true, 'Server-Stand falsch ' + JSON.stringify({ m: dec.mood, w: dec.water }));
// zweites Gerät (Handy): gleiches Konto, Passwort einmal eingeben, sieht die Daten
srv.delay = 20; srv.echoDelay = 0;
const B = await device(srv, { w: 390, h: 844 });
await B.p.evaluate(k => { window.__planer.sel = k; window.__planer.render(); }, k);
assert((await B.p.textContent('#waterTxt')).startsWith('3 von'), 'Handy sieht Wasser 3');
// Änderung am Handy kommt live am PC an
await B.p.click('[data-water="5"]'); await settle(B.p);
await p.waitForTimeout(500);
assert((await p.textContent('#waterTxt')).startsWith('5 von'), 'PC bekommt Handy-Änderung live: ' + await p.textContent('#waterTxt'));
// ein veraltetes Echo (älterer Zeitstempel) überschreibt nichts
await p.evaluate(r => window.__fakePush({ ...r, ts: 5 }), srv.rows.get('d' + k));
await p.waitForTimeout(300);
assert((await p.textContent('#waterTxt')).startsWith('5 von'), 'alter Stand hat überschrieben');
assert(A.errs.length === 0 && B.errs.length === 0, 'JS-Fehler ' + A.errs + B.errs);
await A.b.close(); console.log('sync verification passed');
