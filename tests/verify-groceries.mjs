import { open, assert, reopen } from './_h.mjs';
const { b, p, errs } = await open();
await p.click('nav.tabs button:has-text("Einkauf")'); await p.waitForSelector('[data-k-gadd]');
for (const t of ['Milch', 'Brot', 'Eier']) { await p.fill('[data-k-gadd] input', t); await p.press('[data-k-gadd] input', 'Enter'); }
assert((await p.textContent('.lists')).match(/Milch[\s\S]*Brot[\s\S]*Eier/), 'Artikel hinzugefügt');
await p.click('[aria-label="Brot abhaken"]'); assert(await p.getAttribute('[aria-label="Brot abhaken"]', 'aria-checked') === 'true', 'abgehakt');
await p.click('[data-k-gl]'); await p.fill('input[name=name]', 'Drogerie'); await p.click('#f .btn.pri');
assert((await p.$$('.lists .card')).length === 2, 'zweite Liste');
await p.fill('[data-k-meal="0:m"]', 'Nudeln mit Pesto'); await p.click('#view-other .tabhead h1');
await p.waitForTimeout(500); await reopen(p); await p.click('nav.tabs button:has-text("Einkauf")'); await p.waitForSelector('[data-k-meal="0:m"]');
assert(await p.inputValue('[data-k-meal="0:m"]') === 'Nudeln mit Pesto', 'Essensplan gespeichert');
assert(await p.getAttribute('[aria-label="Brot abhaken"]', 'aria-checked') === 'true', 'Haken gespeichert');
assert(errs.length === 0, 'JS-Fehler ' + errs); await b.close(); console.log('groceries verification passed');
