// Erzeugt vendor/world.json aus Natural-Earth-Daten (world-atlas, Public Domain): node tests/build-world-map.mjs (benötigt world-atlas, d3-geo, topojson-client, i18n-iso-countries)
import fs from 'fs'; import { createRequire } from 'module';
const require = createRequire('/home/claude/testdeps/');
const topo = require('world-atlas/countries-110m.json'); const topo50 = require('world-atlas/countries-50m.json');
const { feature } = require('topojson-client'); const d3 = require('d3-geo');
const countries = require('i18n-iso-countries'); countries.registerLocale(require('i18n-iso-countries/langs/de.json'));
const fc = feature(topo, topo.objects.countries);
const DN = new Intl.DisplayNames(['de'], { type: 'region' }); const nm = a2 => { try { const v = DN.of(a2); return v && v !== a2 ? v : countries.getName(a2, 'de'); } catch (e) { return countries.getName(a2, 'de'); } };
const W = 1000, H = 520;
const proj = d3.geoNaturalEarth1().fitExtent([[4, 4], [W - 4], [H - 4]].length ? [[4, 4], [W - 4, H - 4]] : null, { type: 'Sphere' });
const path = d3.geoPath(proj).digits(1);
const extraDe = { 'Kosovo': 'Kosovo', 'N. Cyprus': 'Nordzypern', 'Somaliland': 'Somaliland', 'Siachen Glacier': null, 'Indian Ocean Ter.': null, 'Ashmore and Cartier Is.': null };
const out = []; const seen = new Set();
for (const f of fc.features) {
  if (f.properties.name === 'Antarctica') { /* behalten, aber nicht auswählbar sinnvoll – trotzdem drin */ }
  let id = f.id, de = null;
  if (id && countries.numericToAlpha2(id)) de = nm(countries.numericToAlpha2(id));
  if (!de) { de = extraDe[f.properties.name]; if (de === null) continue; de = de || f.properties.name; id = id || 'x-' + f.properties.name.replace(/\W+/g, '').toLowerCase(); }
  const d = path(f); if (!d) continue;
  const [cx, cy] = path.centroid(f).map(v => Math.round(v * 10) / 10); const area = Math.round(path.area(f));
  const b = path.bounds(f);
  if (seen.has(id)) continue; seen.add(id);
  out.push({ id: String(id), n: de, d, c: [cx, cy], a: area, b: b.flat().map(v => Math.round(v)) });
}
// Kleinstaaten, die in der groben Karte fehlen: als Punkt an ihrer Position aus der feineren Karte
const fc50 = feature(topo50, topo50.objects.countries);
for (const f of fc50.features) { const id = f.id && String(f.id); if (!id || seen.has(id) || !countries.numericToAlpha2(id)) continue;
  const de = nm(countries.numericToAlpha2(id)); const c = path.centroid(f); if (!de || !isFinite(c[0])) continue;
  seen.add(id); out.push({ id, n: de, d: null, c: c.map(v => Math.round(v * 10) / 10), a: 0, dot: true }); }
const sphere = path({ type: 'Sphere' });
const grat = path(d3.geoGraticule10());
// alle ISO-Länder (auch die zu kleinen für die Karte) für die Eingabe
const all = Object.keys(countries.getAlpha2Codes()).map(a2 => ({ id: countries.alpha2ToNumeric(a2), n: nm(a2) }))
  .filter(x => x.id && !out.some(o => o.id === x.id || o.n === x.n));
fs.writeFileSync('/home/claude/mein-planer/vendor/world.js', '/* Weltkarte (Natural Earth, Public Domain) */\nwindow.WORLD=' + JSON.stringify({ w: W, h: H, sphere, grat, countries: out, extra: all }) + ';\n');
console.log(out.length, 'Länder auf der Karte,', all.length, 'nur in der Liste; Größe', (fs.statSync('/home/claude/mein-planer/vendor/world.js').size / 1024).toFixed(0), 'KB');
console.log(out.slice(0, 3).map(x => x.id + ' ' + x.n));
