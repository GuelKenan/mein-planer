import { makeServer, device, assert, URL_, settle } from './_h.mjs';
const srv = makeServer(); const { b, p, errs, reqs } = await device(srv);
const e1 = await p.evaluate(() => { const P = window.__planer; return P.keyOf(P.addDays(new Date(), 1)); });
await p.goto(URL_ + `?schritte=12345&wasser=1500ml&schlaf=7%2C5&termin=${e1}%3B09%3A15%3BVorlesung%20Statistik`);
await p.waitForFunction(() => window.__planer?.S); await p.waitForTimeout(800);
const k = await p.evaluate(() => window.__planer.keyOf(new Date()));
const d = await p.evaluate(k => window.__planer.Store.cache['d' + k], k);
assert(d && d.health.steps === 12345 && d.health.sleep === 7.5 && d.water === 6, 'Werte aus Link ' + JSON.stringify(d && d.health));
assert((await p.textContent('#soonList')).includes('Vorlesung Statistik'), 'Termin aus Link');
assert((await p.textContent('#banner')).includes('Vom iPhone übernommen'), 'Rückmeldung');
assert(!(await p.evaluate(() => location.search)), 'Parameter aus der Adresse entfernt');
assert(await p.getAttribute('#habList .it:first-child .ck', 'aria-checked') === 'true', '10.000 Schritte abgehakt');
await settle(p); assert(srv.rows.has('d' + k), 'gespeichert');
// Formate, wie sie die iPhone-Kurzbefehle tatsächlich liefern (deutsches Zahlenformat, Einheiten, ganztägig)
const r = await p.evaluate(() => { const f = window.__planer.parseShortcut; return [f('PLANER|schritte=8.432|wasser=1.500 ml|schlaf=7,5').steps, f('PLANER|wasser=1.500 ml').water, f('PLANER|wasser=1500ml').water, f('PLANER|schritte=12 345').steps, f('PLANER|wasser=1,5 l').water, f('PLANER|termin=2026-12-24;00:00;Heiligabend').events[0].time, f('PLANER|termin=2026-12-24;09:05;Arzt').events[0].time]; });
assert(JSON.stringify(r) === JSON.stringify([8432, 6, 6, 12345, 6, '', '09:05']), 'iPhone-Formate: ' + JSON.stringify(r));
// Neues Format: Werte hinter # (gehen nicht an den Server), mit Verlauf vergangener Tage
const P0 = await p.evaluate(() => { const P = window.__planer; return [1, 2, 3].map(n => P.keyOf(P.addDays(new Date(), -n))); });
const [d1, d2, d3] = P0, e2 = await p.evaluate(() => { const P = window.__planer; return P.keyOf(P.addDays(new Date(), 2)); });
const nReq = reqs.length;
await p.goto(URL_ + `#schritte=4321&stag=${d1};9.876&stag=${d2};12.500&stag=${d3};300&wtag=${d1};2.000&termin=${e1}%3B09%3A15%3BVorlesung%20Statistik&termin=${e2}%3B10%3A00%3BNeuer%20Termin`);
await p.waitForFunction(() => window.__planer?.S); await p.waitForTimeout(800);
assert(reqs.slice(nReq).every(r => !/schritte|stag|termin/.test(r.url)), 'Werte gingen an einen Server: ' + JSON.stringify(reqs.slice(nReq).map(r => r.url)));
assert(!(await p.evaluate(() => location.hash)), 'Werte aus der Adresse entfernt');
const H = await p.evaluate(() => window.__planer.Store.cache.health);
assert(H.days[d1].steps === 9876 && H.days[d2].steps === 12500 && H.days[d3].steps === 300 && H.days[d1].waterMl === 2000, 'Verlauf gespeichert ' + JSON.stringify(H.days));
// vergangene Tage ohne Planer-Eintrag bekommen KEINEN leeren Tagesplan
assert(!(await p.evaluate(k => !!window.__planer.Store.cache['d' + k], d2)), 'kein Tagesplan für reinen Verlaufs-Tag');
// Termine: Vorlesung bleibt einmal, neuer kommt dazu; ein im iPhone gelöschter verschwindet beim nächsten Sync
let ev = await p.evaluate(() => window.__planer.Store.cache.events.items.map(e => e.title));
assert(ev.filter(t => t === 'Vorlesung Statistik').length === 1 && ev.includes('Neuer Termin'), 'Termine ' + ev);
await p.goto(URL_ + `#termin=${e2}%3B10%3A00%3BNeuer%20Termin`); await p.waitForFunction(() => window.__planer?.S); await p.waitForTimeout(800);
ev = await p.evaluate(() => window.__planer.Store.cache.events.items.map(e => e.title));
assert(!ev.includes('Vorlesung Statistik') && ev.includes('Neuer Termin') && ev.includes('Neuer Termin') , 'gelöschter iPhone-Termin entfernt: ' + ev);
// eigene Planer-Termine bleiben immer
await p.click('nav.tabs button:has-text("Kalender")'); await p.click('[data-k-evadd]'); await p.fill('input[name=title]', 'Eigener Termin'); await p.fill('input[name=date]', e1); await p.click('#f .btn.pri');
await p.goto(URL_ + `#termin=${e2}%3B10%3A00%3BNeuer%20Termin`); await p.waitForFunction(() => window.__planer?.S); await p.waitForTimeout(800);
ev = await p.evaluate(() => window.__planer.Store.cache.events.items.map(e => e.title)); assert(ev.includes('Eigener Termin'), 'eigener Termin bleibt');
// Auswertung zeigt Verlauf
await p.click('nav.tabs button:has-text("Auswertung")'); await p.waitForSelector('[data-chart="steps"]', { timeout: 15000 });
assert(await p.$$eval('[data-chart="steps"] path.b', x => x.length) >= 4, 'Schritte-Verlauf im Diagramm');
assert((await p.innerText('.tiles')).includes('Tagen erfasst'), 'Kacheln');
// Sync-Anzeige bei Heute
await p.click('nav.tabs button:has-text("Heute")'); assert((await p.textContent('#scBtn')).startsWith('Sync '), 'Sync-Zeit angezeigt');
await p.click('#scBtn'); assert((await p.textContent('#dlg')).includes('Letzter Sync'), 'Dialog zeigt letzten Sync'); await p.click('#fcan');
assert(errs.length === 0, 'JS-Fehler ' + errs); await b.close(); console.log('url shortcut verification passed');
