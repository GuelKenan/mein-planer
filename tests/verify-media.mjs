import { makeServer, device, assert, settle, reopen } from './_h.mjs';
const srv = makeServer(); const A = await device(srv, { w: 1280, h: 900 }), p = A.p;
// Wikidata nachgebaut: echte Beschreibungen (Stand 29.12.2026), gemischt mit Personen, Folgen, Staffeln
const WD = {
  inters: [['interstellares Medium', 'nicht kompakte Materie zwischen den Sternen'], ['Interstellar', 'Film von Christopher Nolan (2014)'], ['Interstellar', 'Soundtrack-Album von Hans Zimmer']],
  'der pate': [['Der Pate', 'Film von Francis Ford Coppola (1972)'], ['Der Pate', 'Filmtrilogie von Francis Ford Coppola (1972–1990)'], ['Der Pate', 'Folge von Die Simpsons'], ['Der Pate – Teil II', 'Film von Francis Ford Coppola (1974)'], ['<img src=x onerror=alert(1)>', 'Film (1999)']],
  'haus des g': [['Haus des Geldes', 'spanische Fernsehserie (2017–2021)'], ['Haus des Geldes/Teil 1', 'Teil von Haus des Geldes'], ['Haus des Geldes/Staffel 2', 'Staffel von Haus des Geldes'], ['Haus des Geldes: Korea', 'südkoreanische Serie (2022)'], ['Haus des Geldes', 'Folge von Lindenstraße']],
};
// gefilterte Suche (nur Filme bzw. Serien), so wie Wikidata sie liefert
const WDS = {
  film: { inters: [['Interstellar', 'Film von Christopher Nolan (2014)'], ['Interstate 60', 'Film von Bob Gale (2002)'], ['Inter', 'Film']],
    'der pate': [['Die Olsenbande in der Klemme', 'Film von Erik Balling (1969)'], ['Sinbad – Der Herr der sieben Meere', 'Film von Tim Johnson (2003)']] },
  serie: { 'haus des g': [['Haus des Geldes', 'spanische Fernsehserie (2017–2021)'], ['Haus des Geldes: Korea', 'südkoreanische Serie (2022)'], ['Haus des Geldes: Berlin', 'spanische Fernsehserie (2023)'], ['Das Haus der anderen', 'französischer Fernsehfilm (1977)']] },
};
// Wikipedia-Titelsuche (erste Quelle)
const WP = {
  inters: [['Interstellar', 'Film von Christopher Nolan (2014)'], ['Interstellar (Soundtrack)', 'Soundtrack-Album von Hans Zimmer'], ['Interstellares Medium', 'Materie zwischen den Sternen']],
  'der pate': [['Der Pate', 'Film von Francis Ford Coppola (1972)'], ['Der Pate (Roman)', 'Roman von Mario Puzo'], ['Der Pate – Teil II', 'Film von Francis Ford Coppola (1974)'], ['<img src=x onerror=alert(1)>', 'Film (1999)']],
  'highschool musical': [['High School Musical', 'Film von Kenny Ortega (2006)'], ['High School Musical: Das Musical: Die Serie', 'US-amerikanische Jugend-Dramedy des Streamingdienstes Disney+ (2019–2023)'], ['High School Musical 2', 'US-amerikanischer Musical-Fernsehfilm'], ['High School Musical (Soundtrack)', 'Soundtrack-Album zu dem gleichnamigen Film aus dem Jahr 2006']],
  'haus des g': [['Haus des Geldes', 'spanische Fernsehserie (2017–2021)'], ['Haus des Geldes: Korea', 'südkoreanische Serie (2022)'], ['Haus des Geldes: Berlin', 'spanische Fernsehserie (2023)'], ['Das Haus der anderen', 'französischer Fernsehfilm (1977)']],
};
const asked = []; let busy = false;
await A.ctx.route(/^https:\/\/(www\.wikidata|de\.wikipedia)\.org\//, r => { const u = new URL(r.request().url()); asked.push({ cookie: r.request().headers().cookie, url: u.href });
  const cors = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'retry-after' };
  if (busy) return r.fulfill({ status: 429, headers: { ...cors, 'retry-after': '1' }, contentType: 'text/plain', body: 'You are making too many requests to the API.' });
  if (u.hostname === 'de.wikipedia.org') return r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ pages: (WP[u.searchParams.get('q').toLowerCase()] || []).map(([title, description]) => ({ title, description })) }) });
  if (u.searchParams.get('action') === 'wbsearchentities') { const q = u.searchParams.get('search');
    return r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ search: (WD[q.toLowerCase()] || []).map(([label, description]) => ({ label, description })) }) }); }
  const g = u.searchParams.get('gsrsearch'), kind = g.includes('Q11424') ? 'film' : 'serie', q = g.split(' haswbstatement:')[0].replace(/\*/g, '');
  const pages = {}; (WDS[kind][q] || []).forEach(([l, d], index) => pages['Q' + index] = { index, entityterms: { label: [l], description: [d] } });
  r.fulfill({ contentType: 'application/json', headers: cors, body: JSON.stringify({ query: { pages } }) }); });
await p.click('nav.tabs button:has-text("Filme & Serien")'); await p.waitForSelector('#mdadd');
assert((await p.textContent('.shelf')).includes('Filmregal ist noch leer'), 'leeres Regal');
// ---- Titel-Vorschläge ----
const sug = async () => { await p.waitForFunction(() => { const u = document.querySelector('#mdsug'); return u && !u.hidden && !u.textContent.includes('Suche'); }, null, { timeout: 4000 }).catch(async e => { console.log('DUMP', await p.$eval('#mdsug', u => u.hidden + ' ' + u.innerHTML), A.errs, asked.map(a => a.url)); throw e; }); return p.$$eval('#mdsug [data-sug]', x => x.map(e => e.querySelector('b').textContent + '|' + e.querySelector('.yy').textContent)); };
await p.click('#mdadd input[name=t]'); await p.keyboard.type('inters');
assert((await sug()).join() === 'Interstellar|2014,Interstate 60|2002', 'Filme, Titelanfang passt: ' + (await sug()));
await p.click('#mdsug [data-sug="0"]'); await p.waitForTimeout(150);
assert((await p.$$eval('.shelf .sp .t', x => x.map(e => e.textContent))).join() === 'Interstellar', 'per Vorschlag hinzugefügt');
assert((await p.$eval('.sp[aria-label^="Interstellar"]', e => e.getAttribute('aria-label'))).includes('2014'), 'Jahr übernommen');
assert(await p.$eval('#mdadd input[name=t]', e => e.value === '' && document.activeElement === e), 'Feld leer und bereit');
// Tippfehler / zusammengeschrieben: Wikipedia findet es, Soundtrack und Serie nicht im Filmregal
await p.keyboard.type('highschool musical'); assert((await sug()).join() === 'High School Musical|2006,High School Musical 2|', 'High School Musical: ' + (await sug()));
await p.keyboard.press('Escape'); await p.fill('#mdadd input[name=t]', ''); await p.click('#mdadd input[name=t]');
// Tastatur + Escaping
await p.keyboard.type('der pate'); const pt = await sug();
assert(pt.join() === 'Der Pate|1972,Der Pate – Teil II|1974,<img src=x onerror=alert(1)>|1999', 'Filme ohne Trilogie/Folge: ' + pt);
assert(await p.$$eval('#mdsug img', x => x.length) === 0, 'Titel escaped');
await p.screenshot({ path: '/tmp/media-sug.png' });
await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
assert((await p.$$eval('.shelf .sp .t', x => x.map(e => e.textContent))).join() === 'Der Pate – Teil II,Interstellar', 'Pfeiltaste + Enter');
// eigener Titel zuerst, Doppelte nicht vorgeschlagen
await p.keyboard.type('inters'); await sug(); const own = await p.$$eval('#mdsug [data-sug]', x => x.map(e => e.textContent));
assert(own[0].includes('Schon im Filmregal') && own.filter(t => t.includes('Interstellar')).length === 1 && own.some(t => t.includes('Interstate 60')), 'eigener Titel zuerst, neue weiter vorgeschlagen: ' + own);
await p.keyboard.press('Escape'); assert(await p.$eval('#mdsug', e => e.hidden), 'Esc schließt');
await p.fill('#mdadd input[name=t]', '');
// Serienregal filtert Serien
await p.click('[data-md-kind="serie"]'); await p.click('#mdadd input[name=t]'); await p.keyboard.type('highschool musical');
assert((await sug()).join() === 'High School Musical: Das Musical: Die Serie|2019', 'Serie im Serienregal: ' + (await sug()));
await p.keyboard.press('Escape'); await p.fill('#mdadd input[name=t]', ''); await p.click('#mdadd input[name=t]'); await p.keyboard.type('haus des g');
assert((await sug()).join() === 'Haus des Geldes|2017,Haus des Geldes: Korea|2022,Haus des Geldes: Berlin|2023', 'nur passende Serien: ' + (await sug()));
await p.keyboard.press('Escape'); await p.fill('#mdadd input[name=t]', '');
// Datenschutz: nur Suchbegriff, keine Cookies, nichts aus dem Planer
const OK = new Set('q action format origin uselang type language limit search generator gsrnamespace gsrlimit prop wbetterms wbetlanguage gsrsearch'.split(' '));
assert(asked.length > 0 && asked.every(a => !a.cookie && [...new URL(a.url).searchParams.keys()].every(k => OK.has(k))), 'nur Suchbegriff gesendet');
// Wikidata bremst (429): Hinweis statt leerer Liste, danach geht es weiter
busy = true; await p.click('#mdadd input[name=t]'); await p.keyboard.type('breaking'); await p.waitForFunction(() => document.querySelector('#mdsug')?.textContent.includes('bremst'));
busy = false; await p.keyboard.press('Escape'); await p.fill('#mdadd input[name=t]', ''); await p.waitForTimeout(1100);
await p.click('#mdadd input[name=t]'); await p.keyboard.type('haus des g'); assert((await sug()).length === 3, 'nach Pause wieder Vorschläge');
await p.keyboard.press('Escape'); await p.fill('#mdadd input[name=t]', '');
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
