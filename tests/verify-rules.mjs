import { open, assert, reopen } from './_h.mjs';
const { b, p, errs } = await open();
await p.click('nav.tabs button:has-text("Regeln")'); await p.waitForSelector('[data-k-radd]');
for (const t of ['Erst die wichtigste Aufgabe', 'Kein Handy im Bett', 'Jeden Tag bewegen']) { await p.fill('[data-k-radd] input', t); await p.press('[data-k-radd] input', 'Enter'); }
let r = await p.$$eval('.rules .tt', x => x.map(y => y.textContent)); assert(r.length === 3 && r[2] === 'Jeden Tag bewegen', 'angelegt');
await p.click('.rules li:nth-child(3) .more'); await p.click('#menu button:has-text("Nach oben")');
r = await p.$$eval('.rules .tt', x => x.map(y => y.textContent)); assert(r[1] === 'Jeden Tag bewegen', 'sortiert');
await p.click('.rules li:nth-child(1) .more'); await p.click('#menu button:has-text("Löschen")');
await p.waitForTimeout(400); await reopen(p); await p.click('nav.tabs button:has-text("Regeln")'); await p.waitForSelector('.rules li');
r = await p.$$eval('.rules .tt', x => x.map(y => y.textContent)); assert(r.join('|') === 'Jeden Tag bewegen|Kein Handy im Bett', 'gespeichert ' + r);
assert(errs.length === 0, 'JS-Fehler ' + errs); await b.close(); console.log('rules verification passed');
