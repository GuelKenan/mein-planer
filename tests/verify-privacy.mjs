import { makeServer, device, assert, settle } from './_h.mjs'; import { setup, importPdf } from './_fin.mjs';
const srv = makeServer(); const { b, p, errs, reqs } = await device(srv);
await setup(p); await importPdf(p); await settle(p, 800);
assert(reqs.length === 0, 'Netzwerk-Anfragen (PDF-Leser muss lokal sein): ' + JSON.stringify(reqs.map(r => r.url)));
const dec = JSON.stringify(await p.evaluate(() => window.__planer.Fin.months));
assert(!/DE89\s?3704\s?0044\s?0532\s?0130\s?00/.test(dec) && /DE89 •••• 3000/.test(dec), 'IBAN gekürzt');
const raw = JSON.stringify([...srv.rows.values()]);
assert(!raw.includes('%PDF') && raw.length < 80000, 'keine Originaldatei gespeichert (' + raw.length + ')');
assert(errs.length === 0, 'JS-Fehler ' + errs); await b.close(); console.log('privacy verification passed');
