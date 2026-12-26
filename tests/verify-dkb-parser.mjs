import { open, assert, bytes, FIX } from './_h.mjs';
const { b, p, errs } = await open();
const parse = (by, drop) => p.evaluate(async ([by, drop]) => { const F = window.__planer.FinParse; let L = await F.pdfLines(new Uint8Array(by));
  if (drop) { const i = L.findIndex(l => l.text.includes(drop)); L = L.filter((_, j) => j !== i); } return F.parsePdfLines(L); }, [by, drop || null]);
// 1) Kenans echter DKB-Auszug (liegt nur lokal, nie im Repository)
import fs from 'fs';
if (fs.existsSync(FIX('real-dkb-tagesgeld.pdf'))) {
const r = await parse(bytes(FIX('real-dkb-tagesgeld.pdf')));
assert(r.tx.length === 1, 'echte PDF: 1 Buchung, erkannt ' + r.tx.length);
assert(r.tx[0].d === '2026-11-09' && r.tx[0].a === -1000, 'Datum/Betrag ' + JSON.stringify(r.tx[0]));
assert(r.check && r.check.ok && r.check.opening === 5030.94 && r.check.closing === 4030.94, 'Saldo-Prüfung echte PDF ' + JSON.stringify(r.check));
} else console.log('(echter Auszug nicht vorhanden – nur synthetischer Test)');
// 2) Girokonto-Auszug mit 11 Buchungen über 2 Seiten
const s = await parse(bytes(FIX('synth-dkb-giro.pdf')));
assert(s.tx.length === 11, 'synth: 11 Buchungen, erkannt ' + s.tx.length);
assert(s.check.ok && Math.abs(s.check.sum - (-587.84)) < 0.001 && s.check.closing === 1412.16, 'Saldo synth ' + JSON.stringify(s.check));
const geh = s.tx.find(t => /Firma Beispiel/.test(t.p)); assert(geh && geh.a === 1850, 'Haben-Spalte positiv');
const miete = s.tx.find(t => /Hausverwaltung/.test(t.p)); assert(miete && miete.a === -750 && /Miete/.test(miete.t), 'Soll + Zusatzzeile');
assert(!/0532|01300/.test(JSON.stringify(s.tx)) && /DE89 •••• 3000/.test(miete.t), 'IBAN gekürzt: ' + miete.t);
assert(s.tx.some(t => t.d === '2026-12-19' && t.a === -1234.56), 'Seite 2 + Tausenderpunkt');
assert(!JSON.stringify(s.tx).includes('Heidestraße'), 'Fußzeile nicht als Text übernommen');
// 3) Gegenprobe: fehlt eine Buchung, schlägt die Saldo-Prüfung an
const bad = await parse(bytes(FIX('synth-dkb-giro.pdf')), '03.12.2026');
assert(bad.tx.length === 10 && bad.check && bad.check.ok === false, 'fehlende Buchung wird erkannt');
assert(errs.length === 0, 'JS-Fehler ' + errs); await b.close(); console.log('dkb parser verification passed');
