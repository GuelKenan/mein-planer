import { makeServer, device, assert, settle, reopen } from './_h.mjs';
const srv = makeServer(); const A = await device(srv, { w: 1280, h: 900 }), p = A.p;
await p.click('nav.tabs button:has-text("Reisen")'); await p.waitForSelector('#wmap path.ct', { timeout: 15000 });
const nCt = await p.$$eval('#wmap [data-cid]', x => x.length); assert(nCt > 230, 'Länder auf der Karte: ' + nCt);
assert(await p.$$eval('#wmap .ct.on', x => x.length) === 0, 'anfangs alles unmarkiert');
// zweifarbig: besucht vs. nicht besucht unterscheiden sich deutlich
const add = async q => { await p.fill('#tradd input', q); await p.press('#tradd input', 'Enter'); await p.waitForTimeout(150); };
for (const q of ['Deutschland', 'türkei', 'USA', 'England', 'Japan', 'Malta']) await add(q);
const on = await p.$$eval('#wmap .on[data-cid]', x => x.map(e => e.dataset.cid)); assert(on.length === 6, 'sechs markiert: ' + on);
const [cOn, cOff] = await p.evaluate(() => [getComputedStyle(document.querySelector('#wmap .ct.on')).fill, getComputedStyle(document.querySelector('#wmap .ct:not(.on)')).fill]);
assert(cOn !== cOff, 'zwei Farben: ' + cOn + ' / ' + cOff);
assert((await p.textContent('.bigstat')) === '6', 'Zähler 6');
assert((await p.textContent('.trlist')).match(/Deutschland[\s\S]*/) && (await p.textContent('.trlist')).includes('Vereinigte Staaten') && (await p.textContent('.trlist')).includes('Vereinigtes Königreich'), 'Liste mit Aliassen');
// Fehler & Duplikat
await add('Atlantis'); assert((await p.textContent('#trerr')).includes('kenne ich nicht'), 'unbekannt');
await add('Japan'); assert((await p.textContent('#trerr')).includes('schon eingetragen'), 'doppelt');
// Land per Klick auf der Karte: Frankreich (250) markieren mit Jahr
await p.evaluate(() => { const e = document.querySelector('#wmap [data-cid="076"]') || document.querySelector('#wmap [data-cid="76"]'); const r = e.getBoundingClientRect();
  for (let fx = .3; fx < .8; fx += .05) for (let fy = .3; fy < .8; fy += .05) { const x = r.x + r.width * fx, y = r.y + r.height * fy; if (document.elementFromPoint(x, y) === e) { window.__fr = [x, y]; return; } } });
const [fx, fy] = await p.evaluate(() => window.__fr); await p.mouse.click(fx, fy);
await p.waitForSelector('#f input[name=y]'); assert((await p.textContent('#dlg h3')).length > 0, 'Dialog');
const title = await p.textContent('#dlg h3'); await p.fill('#f input[name=y]', '2024'); await p.click('#f .btn.pri');
assert((await p.textContent('.trlist')).includes(title) && (await p.textContent('.trlist')).includes('2024'), 'per Klick markiert: ' + title);
// Namen auf der Karte sichtbar
assert(await p.$$eval('#wlabels text', x => x.length) > 15, 'Ländernamen beschriftet');
// Zoom
const vb0 = await p.getAttribute('#wmap', 'viewBox'); await p.click('[data-tr-zoom="1.6"]'); const vb1 = await p.getAttribute('#wmap', 'viewBox'); assert(vb0 !== vb1, 'Zoom');
const labels1 = await p.$$eval('#wlabels text', x => x.length); assert(labels1 > 15, 'nach Zoom beschriftet');
await p.click('[data-tr-zoom="0"]');
// Farbe wählen
await p.click('[data-tr-color="#2fb5a3"]'); const c2 = await p.evaluate(() => getComputedStyle(document.querySelector('#wmap .ct.on')).fill); assert(c2 === 'rgb(47, 181, 163)', 'eigene Farbe ' + c2);
await p.screenshot({ path: '/tmp/travel-1280.png', fullPage: true });
// entfernen
await p.click('[data-tr-edit="276"]'); await p.click('#fdel'); assert(!(await p.textContent('.trlist')).includes('Deutschland'), 'entfernt');
await settle(p); await reopen(p); await p.click('nav.tabs button:has-text("Reisen")'); await p.waitForSelector('#wmap path.ct');
assert((await p.textContent('.bigstat')) === '6', 'gespeichert (6 nach Entfernen + Brasilien)');
// mobil
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200); assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390), 'mobil kein seitliches Scrollen');
await p.screenshot({ path: '/tmp/travel-390.png', fullPage: true });
assert(A.errs.length === 0, 'JS-Fehler ' + A.errs); await A.b.close(); console.log('travel verification passed');
