import { makeServer, device, assert, settle, reopen } from './_h.mjs';
const srv = makeServer(); const A = await device(srv, { w: 1280, h: 900 }), p = A.p;
await p.click('nav.tabs button:has-text("Filme & Serien")'); await p.waitForSelector('#mdadd');
assert((await p.textContent('.shelf')).includes('Filmregal ist noch leer'), 'leeres Regal');
const add = async (t, y = '') => { await p.fill('#mdadd input[name=t]', t); await p.fill('#mdadd input[name=y]', y); await p.press('#mdadd input[name=t]', 'Enter'); await p.waitForTimeout(100); };
for (const [t, y] of [['Interstellar', '2014'], ['Der Pate', '1972'], ['Parasite', '2019'], ['Dune', '2021']]) await add(t, y);
assert(await p.$$eval('.shelf .sp', x => x.length) === 4, 'vier Filme im Regal');
assert((await p.$$eval('.shelf .sp .t', x => x.map(e => e.textContent))).join() === 'Der Pate,Dune,Interstellar,Parasite', 'A–Z sortiert');
await add('Dune', '2021'); assert(await p.$$eval('.shelf .sp', x => x.length) === 4, 'keine Doppelten');
// Serien klar getrennt
await p.click('[data-md-kind="serie"]'); assert(await p.$$eval('.shelf .sp', x => x.length) === 0, 'Serienregal getrennt (leer)');
for (const t of ['Breaking Bad', 'Dark', 'The Office']) await add(t);
assert(await p.$$eval('.shelf .sp.box', x => x.length) === 3, 'drei Serien als Boxen');
assert((await p.textContent('[data-md-kind="film"]')).includes('4') && (await p.textContent('[data-md-kind="serie"]')).includes('3'), 'Zähler je Regal');
// Details: Staffeln, Status, Bewertung
await p.click('.sp[aria-label^="Dark"]'); await p.fill('#f input[name=s]', '2'); await p.fill('#f input[name=sTot]', '3');
await p.selectOption('#f select[name=st]', 'laufend'); await p.click('[data-star="5"]'); await p.click('#f .btn.pri');
assert((await p.textContent('.sp[aria-label^="Dark"]')).includes('S2/3'), 'Staffel-Plakette');
await p.click('[data-md-filter="laufend"]'); assert(await p.$$eval('.shelf .sp', x => x.length) === 1, 'Filter Schaue ich gerade');
await p.click('[data-md-filter="alle"]');
// Merkliste blass
await p.click('[data-md-kind="film"]'); await p.click('.sp[aria-label^="Dune"]'); await p.selectOption('#f select[name=st]', 'merken'); await p.click('#f .btn.pri');
assert(await p.$$eval('.sp.want', x => x.length) === 1, 'Merkliste blass');
// Suche + Sortierung nach Jahr
await p.fill('#mdq', 'pa'); await p.waitForTimeout(400); assert((await p.$$eval('.shelf .sp .t', x => x.map(e => e.textContent))).join() === 'Der Pate,Parasite', 'Suche');
await p.fill('#mdq', ''); await p.waitForTimeout(400); await p.selectOption('#mdsort', 'jahr');
assert((await p.$$eval('.shelf .sp .t', x => x.map(e => e.textContent)))[0] === 'Dune', 'nach Jahr');
await p.screenshot({ path: '/tmp/media-films.png', fullPage: true });
await p.click('[data-md-kind="serie"]'); await p.screenshot({ path: '/tmp/media-series.png', fullPage: true });
// Film in Serien verschieben + löschen
await p.click('[data-md-kind="film"]'); await p.click('.sp[aria-label^="Parasite"]'); await p.click('#fdel'); assert(await p.$$eval('.shelf .sp', x => x.length) === 3, 'gelöscht');
await settle(p); await reopen(p); await p.click('nav.tabs button:has-text("Filme & Serien")');
assert(await p.$$eval('.shelf .sp', x => x.length) === 3, 'gespeichert');
// verschlüsselt auf dem Server
assert(!JSON.stringify([...srv.rows.values()]).includes('Interstellar'), 'Titel verschlüsselt');
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200); assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390), 'mobil ok');
await p.screenshot({ path: '/tmp/media-390.png', fullPage: true });
assert(A.errs.length === 0, 'JS-Fehler ' + A.errs); await A.b.close(); console.log('media verification passed');
