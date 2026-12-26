import { open, assert } from './_h.mjs';
const { b, p, errs } = await open();
for (const [btn, list, name] of [['#addTrk', '#trkList', 'Omega 3'], ['#addHab', '#habList', 'Meditieren']]) {
  await p.click(btn); await p.fill('input[name=name]', name); await p.click('#f .btn.pri');
  assert((await p.textContent(list)).includes(name), 'anlegen ' + name);
}
await p.click('#addRem'); await p.fill('input[name=text]', 'Arzttermin TEST'); await p.fill('input[name=date]', '2099-01-02'); await p.click('#f .btn.pri');
assert((await p.textContent('#remList')).includes('Arzttermin TEST'), 'Erinnerung');
assert((await p.textContent('#soonList')).includes('Arzttermin TEST'), 'Demnächst zeigt Erinnerung mit Datum');
await p.click('[data-water="3"]'); assert((await p.textContent('#waterTxt')).startsWith('3 von 8'), 'Wasser 3');
await p.click('[data-water="3"]'); assert((await p.textContent('#waterTxt')).startsWith('2 von 8'), 'Wasser zurück');
const moods = await p.$$eval('#mood button', x => x.map(y => y.textContent)); assert(moods.join() === 'Depri,Tief,Normal,Gut,Sehr gut', 'Stimmungen');
await p.click('[data-mood="gut"]'); assert(await p.getAttribute('[data-mood="gut"]', 'aria-pressed') === 'true', 'Stimmung');
await p.click('[data-energy="4"]'); assert(await p.getAttribute('[data-energy="4"]', 'aria-pressed') === 'true', 'Energie');
// Wochenleiste: anderer Tag hat eigene Daten
const other = await p.$eval('.day[aria-pressed=false]', x => x.dataset.day);
await p.click(`.day[data-day="${other}"]`);
assert((await p.textContent('#waterTxt')).startsWith('0 von'), 'anderer Tag eigenes Wasser');
await p.click('#nextW'); const n = await p.$$eval('.day', x => x.length); assert(n === 7, 'Woche weiter');
await p.click('#todayBtn'); await p.waitForTimeout(500); await p.reload(); await p.waitForFunction(() => window.__planer.S);
assert((await p.textContent('#waterTxt')).startsWith('2 von'), 'Wasser gespeichert');
assert((await p.textContent('#trkList')).includes('Omega 3'), 'Tracker gespeichert');
assert(errs.length === 0, 'JS-Fehler ' + errs);
await b.close(); console.log('widgets verification passed');
