import { open, assert, reopen } from './_h.mjs';
const { b, p, errs } = await open();
const k = await p.evaluate(() => window.__planer.keyOf(new Date()));
const e1 = await p.evaluate(() => { const P = window.__planer; return P.keyOf(P.addDays(new Date(), 1)); });
const txt = `PLANER\nschritte=12.345\nwasser=1500ml\nschlaf=7:30\ntermin=${e1};09:15;Vorlesung Statistik\ntermin=${e1};;Geburtstag Mama`;
await p.click('#scBtn'); await p.click('#dlg details:last-of-type summary'); await p.fill('textarea[name=t]', txt); await p.click('#f .btn.pri'); await p.waitForTimeout(600);
const d = await p.evaluate(k => window.__planer.Store.cache['d' + k], k);
assert(d.health.steps === 12345 && d.health.sleep === 7.5 && d.water === 6, 'Werte ' + JSON.stringify(d.health) + ' w=' + d.water);
assert(await p.getAttribute('#habList .it:first-child .ck', 'aria-checked') === 'true', '10.000 Schritte automatisch abgehakt');
assert((await p.textContent('#healthTxt')).includes('12.345'), 'Anzeige bei Heute');
assert((await p.textContent('#soonList')).includes('Vorlesung Statistik') && (await p.textContent('#soonList')).includes('Geburtstag Mama'), 'Termine übernommen');
// zweimal einfügen erzeugt keine doppelten Termine
await p.click('#scBtn'); await p.click('#dlg details:last-of-type summary'); await p.fill('textarea[name=t]', txt); await p.click('#f .btn.pri'); await p.waitForTimeout(600);
assert((await p.evaluate(() => window.__planer.Store.cache.events.items.length)) === 2, 'keine doppelten Termine');
// Unsinn wird abgelehnt, Dialog bleibt offen
await p.click('#scBtn'); await p.click('#dlg details:last-of-type summary'); await p.fill('textarea[name=t]', 'hallo welt'); await p.click('#f .btn.pri');
assert((await p.textContent('#scerr')).includes('keine Werte'), 'Fehlermeldung'); await p.click('#fcan');
// Strg+V auf der Seite öffnet den Dialog vorausgefüllt
await p.evaluate(t => { const e = new ClipboardEvent('paste', { clipboardData: new DataTransfer(), bubbles: true }); e.clipboardData.setData('text', t); document.body.dispatchEvent(e); }, 'PLANER\nschritte=500');
assert((await p.inputValue('textarea[name=t]')).includes('schritte=500'), 'Einfügen per Tastatur');
const parsed = await p.evaluate(() => [window.__planer.parseShortcut('PLANER|wasser=2 l|schlaf=420 min').water, window.__planer.parseShortcut('PLANER|wasser=2 l|schlaf=420 min').sleep]);
assert(parsed[0] === 8 && parsed[1] === 7, 'Einheiten l/min ' + parsed);
assert(errs.length === 0, 'JS-Fehler ' + errs); await b.close(); console.log('shortcut verification passed');
