import { open, assert } from './_h.mjs';
const { b, ctx, p, errs } = await open();
const n0 = await p.$$eval('#planList .it', l => l.length);
assert(n0 > 0, 'Vorlage füllt Plan');
await p.click('#addPlan'); await p.fill('input[name=t]', '05:15'); await p.fill('input[name=title]', 'Testeintrag XY'); await p.click('#f .btn.pri');
let rows = await p.$$eval('#planList .it', l => l.map(x => x.innerText));
assert(rows.length === n0 + 1 && rows[0].includes('Testeintrag XY'), 'hinzufügen + sortiert');
await p.click('#planList .it:first-child .more'); await p.click('#menu button:has-text("Bearbeiten")');
await p.fill('input[name=title]', 'Geändert XY'); await p.click('#f .btn.pri');
assert((await p.textContent('#planList')).includes('Geändert XY'), 'bearbeiten');
await p.click('#planList .it:first-child .ck');
assert(await p.getAttribute('#planList .it:first-child .ck', 'aria-checked') === 'true', 'abhaken');
// Persistenz nach Neuladen
await p.waitForTimeout(500); await p.reload(); await p.waitForFunction(() => window.__planer.S);
assert((await p.textContent('#planList')).includes('Geändert XY'), 'nach Neuladen da');
assert(await p.getAttribute('#planList .it:first-child .ck', 'aria-checked') === 'true', 'Haken nach Neuladen');
await p.click('#planList .it:first-child .more'); await p.click('#menu button:has-text("Löschen")');
assert(!(await p.textContent('#planList')).includes('Geändert XY'), 'löschen');
// Vorlage: neue anlegen mit Wochentag, auf Tag anwenden
await p.click('#tplManage'); await p.click('#tnew');
const last = await p.$$('#tpls .tpl'); const ti = last.length - 1;
await p.fill(`[data-tname="${ti}"]`, 'Testvorlage'); await p.click(`[data-tsave="${ti}"]`); await p.click('#f .btn.pri');
await p.click('#tplBtn'); await p.selectOption('select[name=tpl]', { label: 'Testvorlage' }); await p.click('#f .btn.pri');
assert((await p.textContent('#tplBtn')).includes('Testvorlage'), 'Vorlage gewählt');
// Wochentag-Zuordnung
await p.click('#tplManage'); await p.click(`[data-wd="${ti}:3"]`); await p.click('#f .btn.pri');
const S = await p.evaluate(() => window.__planer.S.templates.map(t => [t.name, t.days]));
assert(S.find(x => x[0] === 'Testvorlage')[1].includes(3) && !S.find(x => x[0] !== 'Testvorlage' && x[1].includes(3)), 'Mittwoch exklusiv zugeordnet');
assert(errs.length === 0, 'JS-Fehler ' + errs);
await b.close(); console.log('today verification passed');
