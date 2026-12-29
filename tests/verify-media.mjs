import { makeServer, device, assert, settle, reopen } from './_h.mjs';
const srv = makeServer(); const A = await device(srv, { w: 1280, h: 900 }), p = A.p;
// Wikidata nachgebaut: echte Beschreibungen (Stand 29.12.2026), gemischt mit Personen, Folgen, Staffeln
const WD = {
  inters: [['interstellares Medium', 'nicht kompakte Materie zwischen den Sternen'], ['Interstellar', 'Film von Christopher Nolan (2014)'], ['Interstellar', 'Soundtrack-Album von Hans Zimmer']],
  'der pate': [['Der Pate', 'Film von Francis Ford Coppola (1972)'], ['Der Pate', 'Filmtrilogie von Francis Ford Coppola (1972–1990)'], ['Der Pate', 'Folge von Die Simpsons'], ['Der Pate – Teil II', 'Film von Francis Ford Coppola (1974)'], ['<img src=x onerror=alert(1)>', 'Film (1999)']],
  'haus des g': [['Haus des Geldes', 'spanische Fernsehserie (2017–2021)'], ['Haus des Geldes/Teil 1', 'Teil von Haus des Geldes'], ['Haus des Geldes/Staffel 2', 'Staffel von Haus des Geldes'], ['Haus des Geldes: Korea', 'südkoreanische Serie (2022)'], ['Haus des Geldes', 'Folge von Lindenstraße']],
};
const asked = [];
await A.ctx.route('https://www.wikidata.org/**', r => { const u = new URL(r.request().url()); const q = u.searchParams.get('search'); asked.push({ q, cookie: r.request().headers().cookie, url: u.href });
  r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ search: (WD[q.toLowerCase()] || []).map(([label, description]) => ({ label, description })) }) }); });
await p.click('nav.tabs button:has-text("Filme & Serien")'); await p.waitForSelector('#mdadd');
assert((await p.textContent('.shelf')).includes('Filmregal ist noch leer'), 'leeres Regal');
// ---- Titel-Vorschläge ----
const sug = async () => { await p.waitForFunction(() => { const u = document.querySelector('#mdsug'); return u && !u.hidden && !u.textContent.includes('Suche'); }); return p.$$eval('#mdsug [data-sug]', x => x.map(e => e.querySelector('b').textContent + '|' + e.querySelector('.yy').textContent)); };
await p.click('#mdadd input[name=t]'); await p.keyboard.type('inters');
assert((await sug()).join() === 'Interstellar|2014', 'nur der Film, kein Soundtrack/Medium: ' + (await sug()));
await p.click('#mdsug [data-sug="0"]'); await p.waitForTimeout(150);
assert((await p.$$eval('.shelf .sp .t', x => x.map(e => e.textContent))).join() === 'Interstellar', 'per Vorschlag hinzugefügt');
assert((await p.$eval('.sp[aria-label^="Interstellar"]', e => e.getAttribute('aria-label'))).includes('2014'), 'Jahr übernommen');
assert(await p.$eval('#mdadd input[name=t]', e => e.value === '' && document.activeElement === e), 'Feld leer und bereit');
// Tastatur + Escaping
await p.keyboard.type('der pate'); const pt = await sug();
assert(pt.join() === 'Der Pate|1972,Der Pate – Teil II|1974,<img src=x onerror=alert(1)>|1999', 'Filme ohne Trilogie/Folge: ' + pt);
assert(await p.$$eval('#mdsug img', x => x.length) === 0, 'Titel escaped');
await p.screenshot({ path: '/tmp/media-sug.png' });
await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
assert((await p.$$eval('.shelf .sp .t', x => x.map(e => e.textContent))).join() === 'Der Pate – Teil II,Interstellar', 'Pfeiltaste + Enter');
// eigener Titel zuerst, Doppelte nicht vorgeschlagen
await p.keyboard.type('inters'); const own = await p.$$eval('#mdsug [data-sug]', x => x.map(e => e.textContent));
assert(own.length === 1 && own[0].includes('Schon im Filmregal'), 'eigener Titel statt Doppel: ' + own);
await p.keyboard.press('Escape'); assert(await p.$eval('#mdsug', e => e.hidden), 'Esc schließt');
await p.fill('#mdadd input[name=t]', '');
// Serienregal filtert Serien
await p.click('[data-md-kind="serie"]'); await p.click('#mdadd input[name=t]'); await p.keyboard.type('haus des g');
assert((await sug()).join() === 'Haus des Geldes|2017,Haus des Geldes: Korea|2022', 'nur Serien, keine Staffeln/Teile: ' + (await sug()));
await p.keyboard.press('Escape'); await p.fill('#mdadd input[name=t]', '');
// Datenschutz: nur Suchbegriff, keine Cookies, nichts aus dem Planer
assert(asked.every(a => !a.cookie && [...new URL(a.url).searchParams.keys()].sort().join() === 'action,format,language,limit,origin,search,type,uselang'), 'nur Suchbegriff gesendet');
// abschaltbar: dann keine Anfrage mehr
await p.click('#mdwd'); const n = asked.length; await p.click('#mdadd input[name=t]'); await p.keyboard.type('haus des g'); await p.waitForTimeout(600);
assert(asked.length === n, 'ausgeschaltet = keine Anfrage'); await p.keyboard.press('Escape'); await p.fill('#mdadd input[name=t]', '');
await p.click('#mdwd'); await p.click('[data-md-kind="film"]');
// Aufräumen für den restlichen Test
for (const t of ['Der Pate – Teil II', 'Interstellar']) { await p.click(`.sp[aria-label^="${t}"]`); await p.click('#fdel'); await p.waitForTimeout(100); }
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
await p.click('[data-md-kind="film"]');
assert(A.errs.length === 0, 'JS-Fehler ' + A.errs); await A.b.close(); console.log('media verification passed');
