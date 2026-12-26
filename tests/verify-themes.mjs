import { makeServer, device, assert, reopen, settle } from './_h.mjs';
const srv = makeServer(); const A = await device(srv, { w: 1200, h: 860 }), p = A.p;
await p.click('#acctBtn'); await p.click('#menu button:has-text("Farben & Design")');
const n = await p.$$eval('[data-skin-pick]', x => x.length); assert(n >= 12, 'mindestens 12 Schemata: ' + n);
// Vorschau + Abbrechen stellt zurück
await p.click('[data-skin-pick="neon"]'); assert(await p.getAttribute('html', 'data-skin') === 'neon', 'Vorschau');
await p.click('#fcan'); assert(await p.getAttribute('html', 'data-skin') === null, 'Abbrechen stellt zurück');
// Lavendel wählen und speichern
await p.click('#acctBtn'); await p.click('#menu button:has-text("Farben & Design")'); await p.click('[data-skin-pick="lavendel"]'); await p.click('#f .btn.pri');
const bg = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--pill').trim());
assert(bg === '#6a58b0', 'Lavendel-Farben aktiv: ' + bg);
await p.screenshot({ path: '/tmp/th-lavendel.png' });
await settle(p); await reopen(p); assert(await p.getAttribute('html', 'data-skin') === 'lavendel', 'nach Neuladen erhalten');
// zweites Gerät übernimmt das Schema über die Synchronisation
const B = await device(srv, { w: 390, h: 844 }); await B.p.waitForTimeout(300);
assert(await B.p.getAttribute('html', 'data-skin') === 'lavendel', 'Handy übernimmt Schema');
// jedes Schema: lesbarer Kontrast Text/Hintergrund und kein JS-Fehler
const lum = h => { const c = h.match(/\w\w/g).map(x => parseInt(x, 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
const list = await p.evaluate(() => Themes.list.filter(t => !t.auto));
for (const t of list) { const a = lum(t.ink), b = lum(t.bg), r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05); assert(r >= 7, `${t.name}: Kontrast Text ${r.toFixed(1)}`);
  const pa = lum(t.pill), pb = lum(t.pillink), r2 = (Math.max(pa, pb) + .05) / (Math.min(pa, pb) + .05); assert(r2 >= 4.5, `${t.name}: Kontrast Button ${r2.toFixed(1)}`); }
for (const id of ['mitternacht', 'zuckerwatte', 'aurora', 'salbei']) { await p.evaluate(id => Themes.apply(id, false), id); await p.waitForTimeout(150); await p.screenshot({ path: `/tmp/th-${id}.png` }); }
assert(A.errs.length === 0 && B.errs.length === 0, 'JS-Fehler ' + A.errs + B.errs); await A.b.close(); console.log('themes verification passed');
