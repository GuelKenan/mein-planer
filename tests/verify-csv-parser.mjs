import { open, assert } from './_h.mjs';
const { b, p, errs } = await open();
const C = {
 dkbNeu: `"Girokonto";"DE02120300000000202051"\n"Zeitraum:";"01.12.2026 - 20.12.2026"\n"Kontostand vom 20.12.2026:";"1.412,16 €"\n""\n"Buchungsdatum";"Wertstellung";"Status";"Zahlungspflichtige*r";"Zahlungsempfänger*in";"Verwendungszweck";"Umsatztyp";"IBAN";"Betrag (€)";"Gläubiger-ID";"Mandatsreferenz";"Kundenreferenz"\n"01.12.26";"01.12.26";"Gebucht";"Kenan Gül";"REWE Markt GmbH";"Einkauf";"Ausgang";"DE89370400440532013000";"-23,45 €";"";"";""\n"02.12.26";"02.12.26";"Gebucht";"Firma Beispiel GmbH";"Kenan Gül";"Gehalt November";"Eingang";"DE12500105170648489890";"1.850,00 €";"";"";""\n`,
 dkbAlt: `"Kontonummer:";"DE02 1203 0000 0000 2020 51 / Girokonto";\n\n"Buchungstag";"Wertstellung";"Buchungstext";"Auftraggeber / Begünstigter";"Verwendungszweck";"Kontonummer";"BLZ";"Betrag (EUR)";\n"03.12.2026";"03.12.2026";"Lastschrift";"Spotify AB";"Abo";"";"";"-9,99";\n`,
 sparkasse: `"Auftragskonto";"Buchungstag";"Valutadatum";"Buchungstext";"Verwendungszweck";"Glaeubiger ID";"Mandatsreferenz";"Kundenreferenz (End-to-End)";"Sammlerreferenz";"Lastschrift Ursprungsbetrag";"Auslagenersatz Ruecklastschrift";"Beguenstigter/Zahlungspflichtiger";"Kontonummer/IBAN";"BIC (SWIFT-Code)";"Betrag";"Waehrung";"Info"\n"DE111";"08.12.26";"08.12.26";"FOLGELASTSCHRIFT";"Mobilfunk";"";"";"";"";"";"";"Telekom Deutschland GmbH";"DE222";"X";"-29,99";"EUR";"Umsatz gebucht"\n`,
 ing: `Umsatzanzeige;Datei erstellt am: 20.12.2026 10:00\n\nIBAN;DE12 3456\nKontoname;Girokonto\n\nBuchung;Valuta;Auftraggeber/Empfänger;Buchungstext;Verwendungszweck;Saldo;Währung;Betrag;Währung\n10.12.2026;10.12.2026;Zalando SE;Lastschrift;Bestellung 1;1.000,00;EUR;-54,10;EUR\n`,
 commerz: `Buchungstag;Wertstellung;Umsatzart;Buchungstext;Betrag;Währung;Auftraggeberkonto;Bankleitzahl Auftraggeberkonto;IBAN Auftraggeberkonto;Kategorie\n12.12.2026;12.12.2026;Auszahlung;Geldautomat Alexanderplatz;-100,00;EUR;123;100;DE33;Bargeld\n`,
 n26: `"Booking Date","Value Date","Partner Name","Partner Iban",Type,"Payment Reference","Account Name","Amount (EUR)","Original Amount","Original Currency","Exchange Rate"\n2026-12-05,2026-12-05,Lieferando.de,,Presentment,"Bestellung 998",Hauptkonto,-12.3,,,\n2026-12-06,2026-12-06,"Max, Muster",DE44500105175407324931,Credit Transfer,"Rückzahlung",Hauptkonto,1234.5,,,\n`
};
const R = await p.evaluate(C => Object.fromEntries(Object.entries(C).map(([k, v]) => { try { return [k, window.__planer.FinParse.parseCsv(v).tx]; } catch (e) { return [k, 'ERR ' + e.message]; } })), C);
const one = (k, n) => { assert(Array.isArray(R[k]) && R[k].length === n, `${k}: ${n} Buchungen, erhalten ${JSON.stringify(R[k])}`); return R[k]; };
let t = one('dkbNeu', 2); assert(t[0].d === '2026-12-01' && t[0].a === -23.45 && t[0].p === 'REWE Markt GmbH', 'DKB neu Ausgang'); assert(t[1].a === 1850 && t[1].p === 'Firma Beispiel GmbH', 'DKB neu Eingang zeigt Zahler');
t = one('dkbAlt', 1); assert(t[0].a === -9.99 && t[0].p === 'Spotify AB' && t[0].d === '2026-12-03', 'DKB alt');
t = one('sparkasse', 1); assert(t[0].a === -29.99 && /Telekom/.test(t[0].p) && t[0].d === '2026-12-08', 'Sparkasse');
t = one('ing', 1); assert(t[0].a === -54.10 && t[0].p === 'Zalando SE', 'ING (Betrag statt Saldo)');
t = one('commerz', 1); assert(t[0].a === -100 && /Geldautomat/.test(t[0].t), 'Commerzbank');
t = one('n26', 2); assert(t[0].a === -12.3 && t[0].p === 'Lieferando.de' && t[1].a === 1234.5 && t[1].p === 'Max, Muster', 'N26 Komma-Format + Anführungszeichen');
assert(!JSON.stringify(R).includes('DE89370400440532013000'), 'keine volle IBAN');
assert(errs.length === 0, 'JS-Fehler ' + errs); await b.close(); console.log('csv parser verification passed');
