import { open, assert } from './_h.mjs'; import { setup, importPdf } from './_fin.mjs';
const { b, p, errs } = await open(1440, 900);
await setup(p); const prev = await importPdf(p);
assert(prev.includes('11 Buchungen erkannt') && prev.includes('Saldo geprüft'), 'Vorschau ' + prev.slice(0, 200));
await p.evaluate(() => { window.__planer.Fin.month = '2026-12'; window.__planer.render(); }); await p.waitForTimeout(300);
const tx = await p.evaluate(() => window.__planer.Fin.months['2026-12'].tx.map(t => [t.p, t.c, t.a]));
const cat = s => tx.find(t => t[0].includes(s))?.[1];
const exp = { REWE: 'Lebensmittel', Hausverwaltung: 'Wohnen', Spotify: 'Abos', Lieferando: 'Essen & Trinken', Telekom: 'Telefon & Internet', Zalando: 'Shopping', Geldautomat: 'Bargeld', 'Firma Beispiel': 'Einnahmen', 'Kenan': 'Sparen & Umbuchung', MediaMarkt: 'Shopping' };
for (const [k, v] of Object.entries(exp)) assert(cat(k) === v, `${k} → ${cat(k)} statt ${v}`);
const top = await p.textContent('.fin-top');
const spent = tx.filter(t => t[2] < 0 && t[1] !== 'Sparen & Umbuchung').reduce((a, t) => a - t[2], 0);
assert(Math.abs(spent - 2237.84) < 0.001 && top.includes('2.237,84'), 'Ausgaben ' + spent + ' / ' + top);
assert(top.includes('1.850,00'), 'Einnahmen');
// erneuter Import: alles Duplikate
const again = await importPdf(p); assert(again.includes('0 neu') && again.includes('11 schon vorhanden'), 'Duplikate ' + again);
assert((await p.evaluate(() => window.__planer.Fin.months['2026-12'].tx.length)) === 11, 'keine Doppelten');
// Kategorie ändern + Regel
await p.click('.cchip:has-text("Bargeld")'); await p.selectOption('select[name=c]', 'Freizeit'); await p.click('#f .btn.pri'); await p.waitForTimeout(200);
assert(await p.evaluate(() => window.__planer.Fin.cfg.rules[0].c === 'Freizeit'), 'Regel angelegt');
// Fixkosten Telekom → bezahlt
await p.click('[data-f-bill]'); await p.fill('input[name=name]', 'Telekom'); await p.fill('input[name=amount]', '29,99'); await p.fill('input[name=day]', '8'); await p.click('#f .btn.pri'); await p.waitForTimeout(200);
assert((await p.textContent('.bill')).includes('bezahlt'), 'Fixkosten erkannt als bezahlt');
// Budget
await p.click('[data-f-budget]'); await p.fill('input[name=b]', '2000'); await p.click('#f .btn.pri'); await p.waitForTimeout(200);
assert((await p.textContent('.fin-top')).includes('über'), 'Budget überschritten angezeigt');
// manuelle Ausgabe
await p.click('[data-f-add]'); await p.fill('input[name=a]', '4,50'); await p.fill('input[name=p]', 'Kaffee'); await p.fill('input[name=d]', '2026-12-20'); await p.click('#f .btn.pri'); await p.waitForTimeout(400);
assert((await p.textContent('#view-other')).includes('Kaffee'), 'manuelle Ausgabe');
// Handy-Ansicht ohne seitliches Scrollen
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200);
assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390), 'Finanzen mobil scrollt seitlich');
await p.screenshot({ path: '/home/claude/planer/tests/shot-fin-390.png', fullPage: true });
await p.setViewportSize({ width: 1440, height: 900 }); await p.screenshot({ path: '/home/claude/planer/tests/shot-fin-1440.png', fullPage: true });
assert(errs.length === 0, 'JS-Fehler ' + errs); await b.close(); console.log('finance ui verification passed');
