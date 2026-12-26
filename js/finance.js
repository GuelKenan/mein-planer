/* Finanzen: Kontoauszug-Import (PDF/CSV, nur im Browser), Kategorien per Regeln, Ende-zu-Ende-Verschlüsselung. */
{
const P = window.__planer, esc = P.esc, uid = P.uid;
const $ = (s, r = document) => r.querySelector(s);
const MONL = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const eur = n => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const ITER = 310000;

/* ================= Krypto (AES-GCM, Schlüssel aus Passwort per PBKDF2) ================= */
const b64 = u8 => btoa(String.fromCharCode(...u8));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const Crypt = {
  async derive(pw, salt, iter = ITER) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  },
  async enc(key, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj))));
    let s = ''; for (let i = 0; i < ct.length; i += 0x8000) s += String.fromCharCode(...ct.subarray(i, i + 0x8000));
    return { iv: b64(iv), ct: btoa(s) };
  },
  async dec(key, box) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  }
};
P.Crypt = Crypt;

/* ================= Parser ================= */
const maskIban = s => String(s || '').replace(/\b([A-Z]{2}\d{2})(?:[ ]?[A-Z0-9]){10,30}\b/g, (m, cc) => { const c = m.replace(/\s/g, ''); return cc + ' •••• ' + c.slice(-4); });
const tidy = s => maskIban(String(s || '').replace(/\s+/g, ' ').trim()).slice(0, 160);
const deNum = s => { s = String(s).trim().replace(/\s|€|EUR/g, ''); if (!s) return NaN;
  if (/^-?[\d.]*,\d+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/,(?=\d{3}\b)/g, ''); return parseFloat(s); };
const toKey = s => { s = String(s).trim(); let m;
  if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; }
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})/))) return `${m[1]}-${m[2]}-${m[3]}`;
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/))) return `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  return null; };

// CSV: erkennt Trennzeichen, Kopfzeile und Spalten der gängigen deutschen Banken (DKB, Sparkasse, ING, Commerzbank, N26, comdirect …)
function splitCsv(text, sep) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true; else if (c === sep) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c; }
  if (f || row.length) { row.push(f); rows.push(row); } return rows.filter(r => r.some(x => x.trim()));
}
const COLS = {
  date: ['buchungsdatum', 'buchungstag', 'booking date', 'buchung', 'datum', 'date'],
  amount: ['betrag (€)', 'betrag (eur)', 'betrag in eur', 'amount (eur)', 'betrag', 'umsatz', 'amount'],
  payee: ['zahlungsempfänger*in', 'zahlungsempfänger', 'empfänger', 'beguenstigter/zahlungspflichtiger', 'begünstigter/zahlungspflichtiger', 'auftraggeber / begünstigter', 'auftraggeber/empfänger', 'partner name', 'payee', 'name'],
  payer: ['zahlungspflichtige*r', 'zahlungspflichtiger', 'auftraggeber'],
  purpose: ['verwendungszweck', 'payment reference', 'buchungstext', 'umsatzart', 'beschreibung', 'text'],
  kind: ['umsatztyp', 'buchungstext', 'umsatzart', 'type']
};
function parseCsv(text) {
  text = text.replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/).slice(0, 30).join('\n');
  const sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length / 2 ? ';' : ((first.match(/\t/g) || []).length > 5 ? '\t' : ',');
  const rows = splitCsv(text, sep);
  const norm = s => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
  const find = (hdr, names, not = -1) => { for (const n of names) { const i = hdr.findIndex((h, j) => j !== not && h === n); if (i >= 0) return i; } for (const n of names) { const i = hdr.findIndex((h, j) => j !== not && h.startsWith(n) && !/[a-zäöüß]/.test(h[n.length])); if (i >= 0) return i; } return -1; };
  let hi = -1, C = null;
  for (let r = 0; r < Math.min(rows.length, 40); r++) { const h = rows[r].map(norm); if (h.filter(Boolean).length < 3) continue; const d = find(h, COLS.date), a = find(h, COLS.amount);
    if (d >= 0 && a >= 0) { hi = r; C = { d, a, pe: find(h, COLS.payee), pr: find(h, COLS.payer), t: find(h, COLS.purpose), k: -1 }; C.k = find(h, COLS.kind, C.t); if (C.pr === C.pe) C.pr = -1; break; } }
  if (hi < 0) throw new Error('In der CSV-Datei wurde keine Kopfzeile mit Datum und Betrag gefunden.');
  const tx = [];
  for (const r of rows.slice(hi + 1)) {
    const d = toKey(r[C.d] || ''), a = deNum(r[C.a] || ''); if (!d || !isFinite(a)) continue;
    let p = r[C.pe] || ''; if (C.pr >= 0 && a > 0 && r[C.pr]) p = r[C.pr]; // DKB neu: bei Eingängen steht der Name beim Zahlungspflichtigen
    tx.push({ d, a: Math.round(a * 100) / 100, p: tidy(p), t: tidy([C.k >= 0 ? r[C.k] : '', C.t >= 0 ? r[C.t] : ''].filter(Boolean).join(' · ')) });
  }
  if (!tx.length) throw new Error('Keine Buchungen in der CSV-Datei erkannt.');
  return { tx, src: 'csv', check: null };
}

// PDF: Text wird mit pdf.js lokal gelesen; DKB-Layout mit Soll/Haben-Spalten, sonst allgemeine Zeilenerkennung
const PDFJS = new URL('vendor/', document.baseURI).href;
let pdfReady = null;
function loadPdfJs() {
  if (window.pdfjsLib && window.pdfjsWorker) return Promise.resolve(window.pdfjsLib);
  const add = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('PDF-Leser konnte nicht geladen werden.')); document.head.appendChild(s); });
  return pdfReady ||= add(PDFJS + 'pdf.min.js').then(() => add(PDFJS + 'pdf.worker.min.js')).then(() => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; return window.pdfjsLib; });
}
async function pdfLines(buf) {
  const lib = await loadPdfJs();
  const pdf = await lib.getDocument({ data: buf, isEvalSupported: false, disableFontFace: true }).promise;
  const out = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const tc = await (await pdf.getPage(n)).getTextContent();
    const items = tc.items.filter(i => i.str && i.str.trim()).map(i => ({ s: i.str.trim(), x: i.transform[4], y: i.transform[5], r: i.transform[4] + i.width }));
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    for (const it of items) { const L = lines.find(l => Math.abs(l.y - it.y) < 2.5); if (L) L.items.push(it); else lines.push({ y: it.y, items: [it] }); }
    lines.sort((a, b) => b.y - a.y).forEach(l => { l.items.sort((a, b) => a.x - b.x); l.page = n; l.text = l.items.map(i => i.s).join(' '); out.push(l); });
  }
  return out;
}
const AMT = /^[-+]?\d{1,3}(\.\d{3})*,\d{2}[+-]?$/;
function parsePdfLines(lines) {
  let sollR = null, habenR = null, opening = null, closing = null;
  const tx = []; let cur = null, dateX = null;
  const amountOf = l => { const last = l.items[l.items.length - 1]; if (!AMT.test(last.s)) return null;
    let v = deNum(last.s.replace(/[+-]$/, '')); if (/-$/.test(last.s)) v = -Math.abs(v);
    if (sollR != null && habenR != null) v = Math.abs(v) * (Math.abs(last.r - sollR) < Math.abs(last.r - habenR) ? -1 : 1);
    return { v, it: last }; };
  for (const l of lines) {
    const t = l.text;
    if (/Betrag\s+Soll/i.test(t) && /Haben/i.test(t)) { // Spaltenköpfe merken
      const s = l.items.find(i => /Soll/i.test(i.s)), h = l.items.filter(i => /Haben/i.test(i.s)).pop();
      const sEnd = l.items.slice(l.items.indexOf(s)).find(i => /EUR/i.test(i.s)) || s, hEnd = l.items.slice(l.items.indexOf(h)).find(i => /EUR/i.test(i.s)) || h;
      sollR = sEnd.r; habenR = hEnd.r; cur = null; continue; }
    const am = amountOf(l);
    if (/Kontostand am \d{2}\.\d{2}\.\d{4}/i.test(t) && am) { if (/Auszug/i.test(t) && opening == null) opening = am.v; else closing = am.v; cur = null; continue; }
    const dm = l.items[0].s.match(/^(\d{2}\.\d{2}\.\d{4})$/) || t.match(/^(\d{2}\.\d{2}\.\d{4})\s/);
    if (dm && am && l.items.length >= 2) {
      const body = l.items.slice(l.items[0].s === dm[1] ? 1 : 0, -1).map(i => i.s).join(' ').replace(dm[1], '').trim();
      dateX = l.items[0].x;
      cur = { d: toKey(dm[1]), a: Math.round(am.v * 100) / 100, kind: body, extra: [] }; tx.push(cur); continue; }
    if (cur && !am && dateX != null && l.items[0].x > dateX + 15 && cur.extra.length < 4 && !/^(Anzahl|Gesamtumsatz|Seite \d|Kontoauszug)/i.test(t)) { cur.extra.push(t); continue; }
    cur = null;
  }
  const out = tx.filter(x => x.a !== 0).map(x => { const ex = x.extra.filter(e => !/^siehe Anlage/i.test(e));
    return { d: x.d, a: x.a, p: tidy((ex[0] || x.kind).replace(/\s*DATUM \d{2}\.\d{2}\.\d{4}.*$/i, '')), t: tidy([x.kind, ...ex.slice(1)].join(' · ')) }; });
  let check = null;
  if (opening != null && closing != null) { const sum = tx.reduce((a, x) => a + x.a, 0); check = { opening, closing, sum: Math.round(sum * 100) / 100, ok: Math.abs(opening + sum - closing) < 0.005 }; }
  if (!out.length && !check) throw new Error('In der PDF wurden keine Buchungen erkannt. Ist es ein Kontoauszug mit Text (kein Foto/Scan)?');
  return { tx: out, src: 'pdf', check };
}
P.FinParse = { parseCsv, parsePdfLines, pdfLines, maskIban, deNum, toKey };

/* ================= Kategorien ================= */
const CATS = ['Lebensmittel', 'Wohnen', 'Mobilität', 'Essen & Trinken', 'Shopping', 'Abos', 'Telefon & Internet', 'Versicherung', 'Gesundheit', 'Freizeit', 'Bildung', 'Bargeld', 'Sparen & Umbuchung', 'Einnahmen', 'Sonstiges'];
const DEFAULT_RULES = [
  ['rewe|edeka|lidl|aldi|netto|penny|kaufland|norma|real |bio company|denns|alnatura|getränke', 'Lebensmittel'],
  ['miete|hausverwaltung|wohnungsbau|stadtwerke|vattenfall|strom|gasag|rundfunk|ard zdf', 'Wohnen'],
  ['bvg|db vertrieb|deutsche bahn|bahn\\.de|flixbus|shell|aral|esso|total|jet tank|tankstelle|uber|bolt|free now|miles|share now|sixt|tier|lime|deutschlandticket', 'Mobilität'],
  ['lieferando|wolt|restaurant|mcdonald|burger king|kfc|subway|starbucks|café|cafe|bäckerei|backwerk|döner|pizza|mensa|studierendenwerk', 'Essen & Trinken'],
  ['amazon|zalando|h&m|zara|ebay|otto|ikea|mediamarkt|saturn|dm-drogerie|dm drogerie|rossmann|müller|primark|decathlon|about you', 'Shopping'],
  ['spotify|netflix|disney|apple\\.com|itunes|google \\*|youtube|amazon prime|prime video|dazn|chatgpt|openai|anthropic|claude|microsoft|adobe|icloud|playstation|xbox|steam', 'Abos'],
  ['telekom|vodafone|o2 |telefonica|1&1|congstar|fraenk|aldi talk|winsim', 'Telefon & Internet'],
  ['versicherung|allianz|huk|axa|ergo|debeka|techniker|tk |aok|barmer|haftpflicht', 'Versicherung'],
  ['apotheke|arzt|zahnarzt|praxis|klinik|fitness|mcfit|urban sports|gym', 'Gesundheit'],
  ['kino|cinema|eventim|ticket|museum|theater|club|bar ', 'Freizeit'],
  ['htw|hochschule|universität|semesterbeitrag|udemy|coursera|\\bbuch(handlung)?\\b|thalia|hugendubel', 'Bildung'],
  ['geldautomat|bargeldauszahlung|atm|auszahlung', 'Bargeld'],
  ['umbuchung|sparplan|depot|tagesgeld|trade republic|scalable|übertrag|eigenes konto', 'Sparen & Umbuchung'],
  ['gehalt|lohn|bafög|bafoeg|kindergeld|erstattung|gutschrift|zinsen|habenzins', 'Einnahmen']
].map(([m, c]) => ({ id: uid(), m, c }));
function categorize(tx, rules) {
  if (tx.man) return tx.c;
  const hay = (tx.p + ' ' + tx.t).toLowerCase();
  for (const r of rules) { try { if (new RegExp(r.m, 'i').test(hay)) return r.c; } catch (e) { if (hay.includes(r.m.toLowerCase())) return r.c; } }
  return tx.a > 0 ? 'Einnahmen' : 'Sonstiges';
}
const fp = x => [x.d, x.a.toFixed(2), x.p.toLowerCase(), x.t.toLowerCase()].join('|');
P.FinCat = { categorize, DEFAULT_RULES, CATS };

/* ================= Zustand ================= */
const F = { key: null, cfg: null, months: {}, boxes: {}, month: null, q: '', idle: null };
// Der Speicher verschlüsselt jedes Dokument bereits mit dem Planer-Passwort (js/backend.js)
async function decDoc(id) { // liefert eine Kopie, wenn sich das Dokument geändert hat
  const v = P.Store.cache[id]; if (!v || v.deleted) return null;
  if (F.boxes[id] === v._ts) return 'same';
  F.boxes[id] = v._ts; return P.clone(v);
}
async function saveEnc(id, obj) { const c = P.clone(obj); delete c._ts; P.Store.save(id, c); F.boxes[id] = P.Store.cache[id]._ts; }
const saveCfg = () => saveEnc('fin-cfg', F.cfg);
const saveMonth = m => saveEnc('fin-m-' + m, F.months[m]);
async function loadMonth(m) {
  await P.Store.load('fin-m-' + m);
  const v = await decDoc('fin-m-' + m);
  if (v && v !== 'same') F.months[m] = v; else if (!F.months[m]) F.months[m] = { tx: [] };
  return F.months[m];
}
async function refresh() { // übernimmt Änderungen von anderen Geräten
  if (!F.key) return; let ch = false;
  const c = await decDoc('fin-cfg').catch(() => null); if (c && c !== 'same') { F.cfg = c; ch = true; }
  for (const m of Object.keys(F.months)) { const v = await decDoc('fin-m-' + m).catch(() => null); if (v && v !== 'same') { F.months[m] = v; ch = true; } }
  if (ch) P.render();
}
function lock() { F.key = null; F.cfg = null; F.months = {}; F.boxes = {}; P.render(); }
function touch() {}
P.Fin = F;

/* ================= Darstellung ================= */
const css = document.createElement('style'); css.textContent = `
.lockcard{max-width:460px;margin:6vh auto 0;text-align:center}
.lockcard svg{width:56px;height:56px;margin:4px auto 10px;display:block}
.lockcard form{text-align:left;margin-top:14px}
.err{color:var(--warn);font-size:14px;min-height:20px}
.fin-top{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr);gap:14px;margin-bottom:14px}
@media(max-width:760px){.fin-top{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.fin-top>:first-child{grid-column:1/-1}}
.big{font-size:clamp(32px,5vw,48px);font-weight:800;letter-spacing:-.02em;line-height:1.05;font-variant-numeric:tabular-nums}
.mid{font-size:24px;font-weight:800;font-variant-numeric:tabular-nums}
.lbl{font-size:12px;color:var(--mute);font-weight:700;margin-bottom:4px}
.bar{height:10px;border-radius:99px;background:var(--soft);overflow:hidden;margin-top:10px}
.bar i{display:block;height:100%;border-radius:99px;background:var(--pill)}
.bar.over i{background:var(--warn)}
.cats{display:grid;gap:10px}
.cat{display:grid;grid-template-columns:minmax(0,9em) minmax(0,1fr) auto;gap:10px;align-items:center;font-size:13px;font-weight:600}
.cat .bar{margin:0;height:12px}
.cat b{font-variant-numeric:tabular-nums}
.tx{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:10px;padding:10px 4px;border-bottom:1px solid var(--line);align-items:center}
.tx:last-child{border:0}
.tx .am{font-weight:700;font-variant-numeric:tabular-nums;text-align:right}
.tx .am.pos{color:var(--ok)}
.tx .dt{font-size:12px;color:var(--mute);width:44px;font-weight:600}
.cchip{display:inline-block;margin-top:3px;font-size:11px;font-weight:700;padding:3px 9px;border-radius:99px;background:var(--soft)}
.search{width:100%;font-size:16px;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--soft);color:var(--ink);margin-bottom:6px}
.okline{padding:10px 12px;border-radius:12px;font-size:14px;font-weight:600;margin-bottom:10px}
.okline.ok{background:light-dark(#e8f6ee,#183224);color:var(--ok)}
.okline.bad{background:light-dark(#fff1e8,#33261b);color:var(--warn)}
.prev{max-height:40vh;overflow:auto;border:1px solid var(--line);border-radius:12px;padding:0 10px;margin-bottom:10px}
.bill{display:grid;grid-template-columns:minmax(0,1fr) auto auto auto;gap:10px;align-items:center;padding:8px 4px}
.paid{font-size:11px;font-weight:700;color:var(--ok)}
.due{font-size:11px;font-weight:700;color:var(--mute)}
.filein{position:absolute;width:1px;height:1px;opacity:0;pointer-events:none}
`; document.head.appendChild(css);

P.tabs.finanzen = {
  render(v) {
    if (v.contains(document.activeElement) && document.activeElement.matches('input:not([type=file]),textarea')) return;
    if (!F.key) { F.key = true; F.boxes = {}; F.months = {}; const c = P.Store.cache['fin-cfg']; F.cfg = c && !c.deleted ? P.clone(c) : { rules: DEFAULT_RULES, budget: 0, bills: [] }; if (c) F.boxes['fin-cfg'] = c._ts; }
    refresh();
    drawMain(v);
  }
};
function monthKey(d = new Date()) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
function drawMain(v) {
  F.month ||= monthKey();
  const M = F.months[F.month]; if (!M) { v.innerHTML = '<p class="empty">Lädt …</p>'; loadMonth(F.month).then(() => P.render()); return; }
  const cfg = F.cfg, [y, m] = F.month.split('-').map(Number);
  const tx = M.tx.slice().sort((a, b) => b.d.localeCompare(a.d));
  const out = tx.filter(t => t.a < 0 && t.c !== 'Sparen & Umbuchung'), inc = tx.filter(t => t.a > 0 && t.c !== 'Sparen & Umbuchung');
  const spent = -out.reduce((a, t) => a + t.a, 0), earned = inc.reduce((a, t) => a + t.a, 0);
  const byCat = {}; out.forEach(t => byCat[t.c] = (byCat[t.c] || 0) - t.a);
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]), max = cats[0]?.[1] || 1;
  const bud = cfg.budget || 0, pct = bud ? Math.min(100, spent / bud * 100) : 0;
  const q = F.q.toLowerCase(), shown = q ? tx.filter(t => (t.p + ' ' + t.t + ' ' + t.c).toLowerCase().includes(q)) : tx;
  const bills = cfg.bills.slice().sort((a, b) => a.day - b.day);
  const isPaid = b => tx.some(t => t.a < 0 && Math.abs(Math.abs(t.a) - b.amount) < 1 && (t.p + ' ' + t.t).toLowerCase().includes(b.name.toLowerCase().split(' ')[0]));
  v.innerHTML = `<div class="tabhead"><h1>Finanzen</h1>
    <button class="icon" data-f-m="-1" aria-label="Vorheriger Monat">‹</button><span class="chip">${MONL[m - 1]} ${y}</span><button class="icon" data-f-m="1" aria-label="Nächster Monat">›</button>
    <label class="btn pri" style="display:inline-flex;align-items:center;cursor:pointer">Kontoauszug importieren<input type="file" class="filein" id="finfile" accept=".pdf,.csv,.txt,application/pdf,text/csv" multiple></label>
    <button class="btn" data-f-add>+ Ausgabe</button><button class="icon" data-f-menu aria-label="Weitere Optionen">⋯</button></div>
  <div class="fin-top">
    <section class="card"><div class="lbl">Ausgegeben im ${MONL[m - 1]}</div><div class="big">${eur(spent)}</div>
      ${bud ? `<div class="bar ${spent > bud ? 'over' : ''}"><i style="width:${pct}%"></i></div><div class="ts" style="margin-top:6px">${spent > bud ? `${eur(spent - bud)} über` : `noch ${eur(bud - spent)} von`} ${eur(bud)} Budget</div>` : '<button class="lnk" data-f-budget style="margin-top:8px">Monatsbudget festlegen</button>'}</section>
    <section class="card"><div class="lbl">Einnahmen</div><div class="mid" style="color:var(--ok)">${eur(earned)}</div></section>
    <section class="card"><div class="lbl">Bilanz</div><div class="mid">${eur(earned - spent)}</div><div class="ts">ohne Umbuchungen</div></section>
  </div>
  <div class="two">
    <section class="card"><div class="ch"><h2>Umsätze</h2><span class="count">${tx.length}</span></div>
      <input class="search" id="finq" placeholder="Suchen …" value="${esc(F.q)}" aria-label="Umsätze durchsuchen">
      ${shown.length ? shown.map(t => `<div class="tx"><span class="dt">${t.d.slice(8)}.${t.d.slice(5, 7)}.</span><div><div class="tt">${esc(t.p || t.t || 'Buchung')}</div>${t.p && t.t ? `<div class="ts">${esc(t.t)}</div>` : ''}<button class="cchip" data-f-cat="${esc(t.id)}">${esc(t.c)}</button></div><div><div class="am ${t.a > 0 ? 'pos' : ''}">${t.a > 0 ? '+' : ''}${eur(t.a)}</div><button class="more" data-f-tx="${esc(t.id)}" aria-label="Optionen" style="margin-left:auto">⋯</button></div></div>`).join('') : `<p class="empty">${tx.length ? 'Nichts gefunden.' : 'Noch keine Umsätze in diesem Monat. Importiere einen Kontoauszug (PDF oder CSV) oder trage eine Ausgabe ein.'}</p>`}
    </section>
    <div class="col">
      <section class="card"><div class="ch"><h2>Nach Kategorie</h2></div>
        <div class="cats">${cats.length ? cats.map(([c, s]) => `<div class="cat"><span>${esc(c)}</span><div class="bar"><i style="width:${s / max * 100}%"></i></div><b>${eur(s)}</b></div>`).join('') : '<p class="empty">Noch keine Ausgaben.</p>'}</div></section>
      <section class="card"><div class="ch"><h2>Fixkosten</h2><span class="count">${eur(bills.reduce((a, b) => a + b.amount, 0))}/Monat</span><button class="add" data-f-bill aria-label="Fixkosten hinzufügen">+</button></div>
        ${bills.length ? bills.map(b => `<div class="bill"><div><div class="tt">${esc(b.name)}</div><div class="ts">${esc(b.cat)} · am ${b.day}.</div></div><span class="${isPaid(b) ? 'paid' : 'due'}">${isPaid(b) ? 'bezahlt' : 'fällig ' + b.day + '.'}</span><b style="font-variant-numeric:tabular-nums;white-space:nowrap">${eur(b.amount)}</b><button class="more" data-f-billm="${esc(b.id)}" aria-label="Fixkosten bearbeiten">⋯</button></div>`).join('') : '<p class="empty">Miete, Handy, Abos … mit Fälligkeitstag eintragen. Wird automatisch als „bezahlt“ markiert, wenn der Betrag im Auszug auftaucht.</p>'}
      </section>
      <p class="ts" style="padding:0 6px">Ende-zu-Ende verschlüsselt mit deinem Planer-Passwort. Kontoauszüge werden nur auf deinem Gerät gelesen und nicht gespeichert.</p>
    </div></div>`;
}

/* ================= Aktionen ================= */
async function importFiles(files) {
  const all = [], notes = [];
  for (const file of files) {
    try {
      if (file.size > 20e6) throw new Error('Datei ist zu groß.');
      const isPdf = /pdf$/i.test(file.name) || file.type === 'application/pdf';
      let r;
      if (isPdf) r = parsePdfLines(await pdfLines(new Uint8Array(await file.arrayBuffer())));
      else { const buf = await file.arrayBuffer(); let txt = new TextDecoder('utf-8').decode(buf); if (txt.includes('\uFFFD')) txt = new TextDecoder('windows-1252').decode(buf); r = parseCsv(txt); }
      all.push(...r.tx); notes.push({ name: file.name, n: r.tx.length, check: r.check });
    } catch (e) { notes.push({ name: file.name, err: e.message }); }
  }
  // Duplikate gegen gespeicherte Monate prüfen
  const months = [...new Set(all.map(t => t.d.slice(0, 7)))]; for (const m of months) await loadMonth(m);
  const seen = new Set(); months.forEach(m => F.months[m].tx.forEach(t => seen.add(t.h)));
  const cnt = {}; const fresh = [], dup = [];
  for (const t of all) { const base = fp(t); cnt[base] = (cnt[base] || 0) + 1; const h = base + '#' + cnt[base]; (seen.has(h) ? dup : fresh).push({ ...t, h }); }
  fresh.forEach(t => t.c = categorize({ ...t, man: false }, F.cfg.rules));
  const lines = notes.map(n => n.err ? `<div class="okline bad">${esc(n.name)}: ${esc(n.err)}</div>` : `<div class="okline ${n.check ? (n.check.ok ? 'ok' : 'bad') : 'ok'}">${esc(n.name)}: ${n.n} Buchungen erkannt${n.check ? (n.check.ok ? ` · Saldo geprüft: ${eur(n.check.opening)} → ${eur(n.check.closing)} ✓` : ` · Achtung: Summe der Buchungen (${eur(n.check.sum)}) passt nicht zur Saldo-Differenz (${eur(n.check.closing - n.check.opening)}). Bitte prüfen.`) : ''}</div>`).join('');
  P.openDlg(`<h3>Import prüfen</h3>${lines}<p class="ts">${fresh.length} neu${dup.length ? `, ${dup.length} schon vorhanden (werden übersprungen)` : ''}. Die Datei selbst wird nicht gespeichert.</p>
    ${fresh.length ? `<div class="prev">${fresh.slice(0, 50).map(t => `<div class="tx"><span class="dt">${t.d.slice(8)}.${t.d.slice(5, 7)}.</span><div><div class="tt">${esc(t.p || t.t)}</div><span class="cchip">${esc(t.c)}</span></div><div class="am ${t.a > 0 ? 'pos' : ''}">${eur(t.a)}</div></div>`).join('')}${fresh.length > 50 ? `<p class="ts">… und ${fresh.length - 50} weitere</p>` : ''}</div>` : ''}`,
    () => { if (!fresh.length) return; const ms = new Set();
      for (const t of fresh) { const mk = t.d.slice(0, 7); F.months[mk].tx.push({ id: uid(), d: t.d, a: t.a, p: t.p, t: t.t, c: t.c, h: t.h, src: 'imp' }); ms.add(mk); }
      ms.forEach(saveMonth); const latest = [...ms].sort().pop(); if (latest) F.month = latest; });
  const sb = $('#f .btn.pri'); if (sb) sb.textContent = fresh.length ? `${fresh.length} übernehmen` : 'Schließen';
}
function findTx(id) { return F.months[F.month].tx.find(t => t.id === id); }
function catDialog(t) {
  const word = (t.p || t.t).split(/[\s*,.]+/).find(w => w.length > 2) || '';
  P.openDlg(`<h3>Kategorie</h3><p class="ts">${esc(t.p || t.t)} · ${eur(t.a)}</p><label class="fld">Kategorie<select name="c">${CATS.map(c => `<option ${c === t.c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <label class="fld" style="display:flex;gap:8px;align-items:center;color:var(--ink)"><input type="checkbox" name="rule" style="width:22px;height:22px" checked> Künftig automatisch: Umsätze mit diesem Wort</label>${P.fld('Wort im Empfänger/Text', 'w', word.toLowerCase(), 'text', 'maxlength="40"')}`,
    v => { t.c = v.c; t.man = true; const ms = new Set([F.month]);
      if (v.rule && v.w.trim()) { const w = v.w.trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); F.cfg.rules = F.cfg.rules.filter(r => r.m !== w); F.cfg.rules.unshift({ id: uid(), m: w, c: v.c });
        for (const mk of Object.keys(F.months)) for (const x of F.months[mk].tx) if (!x.man) { const nc = categorize(x, F.cfg.rules); if (nc !== x.c) { x.c = nc; ms.add(mk); } }
        saveCfg(); }
      ms.forEach(saveMonth); });
}
function txDialog(t) {
  const mk = t ? t.d.slice(0, 7) : F.month;
  P.openDlg(`<h3>${t ? 'Umsatz bearbeiten' : 'Neue Ausgabe'}</h3>${P.fld('Betrag in € (Einnahme mit +)', 'a', t ? String(t.a < 0 ? -t.a : '+' + t.a).replace('.', ',') : '', 'text', 'required inputmode="decimal"')}${P.fld('Wofür / bei wem', 'p', t?.p || '', 'text', 'required maxlength="80"')}${P.fld('Datum', 'd', t?.d || P.keyOf(new Date()), 'date', 'required')}<label class="fld">Kategorie<select name="c">${CATS.map(c => `<option ${c === (t?.c || 'Sonstiges') ? 'selected' : ''}>${c}</option>`).join('')}</select></label>`,
    v => { let a = deNum(v.a.replace('+', '')); if (!isFinite(a) || !v.p.trim() || !v.d) return false; a = /^\s*\+/.test(v.a) ? Math.abs(a) : -Math.abs(a); a = Math.round(a * 100) / 100;
      const nm = v.d.slice(0, 7); loadMonth(nm).then(() => {
        if (t) { F.months[mk].tx = F.months[mk].tx.filter(x => x.id !== t.id); saveMonth(mk); }
        F.months[nm].tx.push({ id: t?.id || uid(), d: v.d, a, p: v.p.trim().slice(0, 80), t: t?.t || '', c: v.c, man: true, h: t?.h || 'hand#' + uid(), src: t?.src || 'hand' }); saveMonth(nm); F.month = nm; P.render(); }); },
    t && (() => { F.months[mk].tx = F.months[mk].tx.filter(x => x.id !== t.id); saveMonth(mk); }));
}
function billDialog(b) {
  P.openDlg(`<h3>${b ? 'Fixkosten bearbeiten' : 'Neue Fixkosten'}</h3>${P.fld('Name (wie im Kontoauszug, z. B. „Telekom“)', 'name', b?.name || '', 'text', 'required maxlength="40"')}${P.fld('Betrag in €', 'amount', b ? String(b.amount).replace('.', ',') : '', 'text', 'required inputmode="decimal"')}${P.fld('Fällig am (Tag im Monat)', 'day', b?.day || 1, 'number', 'min="1" max="31" required')}<label class="fld">Kategorie<select name="cat">${CATS.map(c => `<option ${c === (b?.cat || 'Wohnen') ? 'selected' : ''}>${c}</option>`).join('')}</select></label>`,
    v => { const amount = Math.abs(deNum(v.amount)); if (!v.name.trim() || !isFinite(amount)) return false; const val = { name: v.name.trim(), amount: Math.round(amount * 100) / 100, day: Math.min(31, Math.max(1, +v.day || 1)), cat: v.cat };
      if (b) Object.assign(F.cfg.bills.find(x => x.id === b.id), val); else F.cfg.bills.push({ id: uid(), ...val }); saveCfg(); },
    b && (() => { F.cfg.bills = F.cfg.bills.filter(x => x.id !== b.id); saveCfg(); }));
}
function rulesDialog() {
  P.openDlg(`<h3>Kategorie-Regeln</h3><p class="ts">Eine Regel pro Zeile: <b>Suchwörter = Kategorie</b>. Mehrere Wörter mit | trennen. Oben gewinnt.</p><label class="fld">Regeln<textarea name="r" rows="12" style="font-size:13px">${esc(F.cfg.rules.map(r => r.m + ' = ' + r.c).join('\n'))}</textarea></label><p class="ts">Kategorien: ${CATS.join(', ')}</p>`,
    v => { const rs = v.r.split('\n').map(l => l.split('=')).filter(x => x.length >= 2 && x[0].trim()).map(x => ({ id: uid(), m: x[0].trim().toLowerCase(), c: CATS.find(c => c.toLowerCase() === x.slice(1).join('=').trim().toLowerCase()) || 'Sonstiges' }));
      F.cfg.rules = rs; for (const mk of Object.keys(F.months)) { let ch = false; for (const x of F.months[mk].tx) if (!x.man) { const nc = categorize(x, rs); if (nc !== x.c) { x.c = nc; ch = true; } } if (ch) saveMonth(mk); } saveCfg(); });
}
document.addEventListener('change', e => { if (e.target.id === 'finfile' && e.target.files.length) { touch(); importFiles([...e.target.files]); e.target.value = ''; } });
document.addEventListener('input', e => { if (e.target.id === 'finq') { F.q = e.target.value; clearTimeout(F.qt); F.qt = setTimeout(() => { const pos = e.target.selectionStart; e.target.blur(); P.render(); const n = $('#finq'); n?.focus(); n?.setSelectionRange(pos, pos); }, 250); } });
document.addEventListener('click', async e => {
  const b = e.target.closest('button'); if (!b || !F.key) return; const D = b.dataset; touch();
  if (D.fM) { const [y, m] = F.month.split('-').map(Number); F.month = monthKey(new Date(y, m - 1 + +D.fM, 1)); await loadMonth(F.month); P.render(); }
  else if ('fAdd' in D) txDialog();
  else if (D.fCat) catDialog(findTx(D.fCat));
  else if (D.fTx) { const t = findTx(D.fTx); P.showMenu(b, [['Bearbeiten', '', () => txDialog(t)], ['Kategorie ändern', '', () => catDialog(t)], ['Löschen', 'd', () => { F.months[F.month].tx = F.months[F.month].tx.filter(x => x.id !== t.id); saveMonth(F.month); P.render(); }]]); }
  else if ('fBill' in D) billDialog();
  else if (D.fBillm) billDialog(F.cfg.bills.find(x => x.id === D.fBillm));
  else if ('fBudget' in D) budgetDialog();
  else if ('fLock' in D) lock();
  else if ('fMenu' in D) P.showMenu(b, [['Monatsbudget', '', budgetDialog], ['Kategorie-Regeln', '', rulesDialog], ['Sicherung herunterladen', '', () => P.backupDownload?.()],
    ['Alle Finanzdaten löschen', 'd', () => P.openDlg('<h3>Alle Finanzdaten löschen?</h3><p class="ts">Umsätze, Fixkosten und Regeln werden auf allen Geräten gelöscht. Das kann nicht rückgängig gemacht werden.</p>' + P.fld('Zum Bestätigen LÖSCHEN eintippen', 'c', '', 'text', 'autocomplete="off"'),
      v => { if (v.c.trim() !== 'LÖSCHEN') return false; for (const k of Object.keys(P.Store.cache)) if (/^fin-/.test(k)) P.Store.save(k, { deleted: true }); lock(); })]]);
});
function budgetDialog() { P.openDlg(`<h3>Monatsbudget</h3>${P.fld('Wie viel willst du pro Monat höchstens ausgeben? (€, 0 = aus)', 'b', String(F.cfg.budget || '').replace('.', ','), 'text', 'inputmode="decimal"')}`, v => { const n = Math.abs(deNum(v.b || '0')) || 0; F.cfg.budget = Math.round(n); saveCfg(); }); }
['click', 'keydown'].forEach(t => addEventListener(t, () => F.key && touch(), true));
}
