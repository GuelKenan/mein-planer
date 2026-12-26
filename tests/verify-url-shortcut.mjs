import { makeServer, device, assert, URL_, settle } from './_h.mjs';
const srv = makeServer(); const { b, p, errs } = await device(srv);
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
assert(errs.length === 0, 'JS-Fehler ' + errs); await b.close(); console.log('url shortcut verification passed');
