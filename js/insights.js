/* Auswertung (Dashboard) + Kurzbefehl-Import vom iPhone */
{
const P = window.__planer, esc = P.esc;
const $ = (s, r = document) => r.querySelector(s);
const css = document.createElement('style'); css.textContent = `
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:14px}
.tile .v{font-size:30px;font-weight:800;letter-spacing:-.02em;line-height:1.1;font-variant-numeric:tabular-nums}
.tile .s{font-size:12px;color:var(--mute);font-weight:600}
.charts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,340px),1fr));gap:14px;margin-bottom:14px}
.chart{position:relative}
.chart svg{display:block;width:100%;height:140px;overflow:visible}
.chart .ax{font-size:10px;fill:var(--mute)}
.chart .gl{stroke:var(--line);stroke-width:1}
.chart .b{fill:var(--pill);opacity:.85}
.chart .b.lo{fill:var(--acc)}
.chart .hit{fill:transparent;cursor:crosshair}
.chart .b.hl{opacity:1}
.chart svg:hover .b{opacity:.55}.chart svg:hover .b.hl{opacity:1}
.tip{position:absolute;pointer-events:none;background:var(--pill);color:var(--pillink);font-size:12px;font-weight:600;padding:5px 9px;border-radius:8px;white-space:nowrap;transform:translate(-50%,-110%);display:none;z-index:2}
.hab{display:grid;grid-template-columns:minmax(0,10em) minmax(0,1fr) auto;gap:10px;align-items:center;padding:6px 0;font-size:13px;font-weight:600}
.strip{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:2px;height:16px}
.strip i{border-radius:3px;background:var(--soft)}
.strip i.on{background:var(--ok)}
.strip i.no{background:transparent;outline:1px dashed var(--line);outline-offset:-1px}
.hab b{font-variant-numeric:tabular-nums;white-space:nowrap}
details.tbl summary{cursor:pointer;font-weight:600;font-size:14px;padding:6px 0}
details.tbl table{width:100%;border-collapse:collapse;font-size:13px;margin-top:8px}
details.tbl th,details.tbl td{padding:6px 8px;border-bottom:1px solid var(--line);text-align:right}
details.tbl th:first-child,details.tbl td:first-child{text-align:left}
.sc pre{white-space:pre-wrap;background:var(--soft);padding:10px;border-radius:10px;font-size:12px}
.sc ol{padding-left:20px;font-size:14px;line-height:1.55}
.sc li{margin-bottom:6px}
`; document.head.appendChild(css);

/* ---------------- Auswertung ---------------- */
let range = 30, loading = false, loadedFor = '';
const MV = { schwer: 1, tief: 2, okay: 3, gut: 4, strahlend: 5 };
const MOODNAME = Object.fromEntries(P.MOODS.map(([k, l]) => [MV[k], l]));
function days() { const t = new Date(); return [...Array(range)].map((_, i) => P.keyOf(P.addDays(t, i - range + 1))); }
const FMT = { fort: v => Math.round(v) + ' %', mood: v => MOODNAME[Math.round(v)] || String(v), energy: v => String(Math.round(v * 10) / 10).replace('.', ',') + '/5', water: v => String(Math.round(v * 10) / 10).replace('.', ',') + ' Gläser', steps: v => Math.round(v).toLocaleString('de-DE'), sleep: v => String(Math.round(v * 10) / 10).replace('.', ',') + ' Std.' };
function bars(id, title, sub, pts, max, _unused, lowAt) { const fmt = FMT[id];
  // pts: [{k,v}] v=null => kein Eintrag (Lücke). Eine Serie, eine Farbe, keine Legende.
  const n = pts.length, have = pts.filter(p => p.v != null);
  const avg = have.length ? have.reduce((a, p) => a + p.v, 0) / have.length : null;
  return `<section class="card chart" data-chart="${id}"><div class="ch"><h2>${esc(title)}</h2><span class="count">${avg == null ? 'keine Daten' : 'Ø ' + esc(fmt(avg))}</span></div>
  <div class="ts" style="margin:-6px 0 8px">${esc(sub)}</div><svg data-n="${n}" data-max="${max}" role="img" aria-label="${esc(title)} pro Tag"></svg><div class="tip"></div>
  <script type="application/json">${JSON.stringify({ pts, max, lowAt: lowAt ?? null }).replace(/</g, '\\u003c')}</script></section>`;
}
function drawCharts(root) {
  root.querySelectorAll('.chart').forEach(c => {
    const svg = c.querySelector('svg'), tip = c.querySelector('.tip'), { pts, max, lowAt } = JSON.parse(c.querySelector('script').textContent);
    const fmt = FMT[c.dataset.chart];
    const draw = () => {
      const W = svg.clientWidth || 300, H = 140, L = 30, B = 18, T = 6, pw = W - L, ph = H - B - T, n = pts.length, step = pw / n, bw = Math.max(2, step - 2);
      const y = v => T + ph - v / max * ph; let s = '';
      for (const g of [0, .5, 1]) { const gy = y(max * g); s += `<line class="gl" x1="${L}" x2="${W}" y1="${gy}" y2="${gy}"/><text class="ax" x="${L - 6}" y="${gy + 3}" text-anchor="end">${esc(String(Math.round(max * g * 10) / 10).replace('.', ','))}</text>`; }
      const every = Math.ceil(n / 6);
      pts.forEach((p, i) => { const x = L + i * step + 1;
        if (i % every === 0 || i === n - 1) s += `<text class="ax" x="${x + bw / 2}" y="${H - 4}" text-anchor="middle">${p.k.slice(8)}.${p.k.slice(5, 7)}.</text>`;
        s += `<rect class="hit" x="${x - 1}" y="${T}" width="${step}" height="${ph}" data-i="${i}"/>`;
        if (p.v != null) { const h = Math.max(2, p.v / max * ph), r = Math.min(4, bw / 2, h / 2);
          s += `<path data-i="${i}" class="b ${lowAt != null && p.v <= lowAt ? 'lo' : ''}" d="M${x},${T + ph} v${-(h - r)} q0,${-r} ${r},${-r} h${bw - 2 * r} q${r},0 ${r},${r} v${h - r} z"/>`; } });
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = s; svg.dataset.l = L; svg.dataset.step = step;
    };
    draw(); new ResizeObserver(draw).observe(svg);
    svg.onmousemove = e => { const bb0 = svg.getBoundingClientRect(), i = Math.floor((e.clientX - bb0.left - +svg.dataset.l) / +svg.dataset.step);
      svg.querySelectorAll('.b.hl').forEach(x => x.classList.remove('hl'));
      if (!(i >= 0 && i < pts.length)) { tip.style.display = 'none'; return; } const p = pts[i];
      tip.textContent = `${P.fmtDate(p.k)}: ${p.v == null ? 'kein Eintrag' : fmt(p.v)}`; svg.querySelector(`.b[data-i="${i}"]`)?.classList.add('hl'); const bb = svg.getBoundingClientRect(), cb = c.getBoundingClientRect();
      tip.style.left = (e.clientX - cb.left) + 'px'; tip.style.top = (bb.top - cb.top + 8) + 'px'; tip.style.display = 'block'; };
    svg.onmouseleave = () => tip.style.display = 'none';
  });
}
P.tabs.auswertung = {
  render(v) {
    const ks = days(), want = ks[0] + range;
    if (loadedFor !== want) { if (!loading) { loading = true; v.innerHTML = '<p class="empty">Lädt die letzten Tage …</p>';
      Promise.all(ks.map(k => P.Store.load(P.dayId(k)))).then(() => { loading = false; loadedFor = want; P.render(); }); } return; }
    const S = P.S, rows = ks.map(k => ({ k, d: P.Store.cache[P.dayId(k)] })); // nur echte, gespeicherte Tage
    const real = rows.filter(r => r.d);
    const val = (r, f) => r.d ? f(r.d, r.k) : null;
    const fort = rows.map(r => ({ k: r.k, v: val(r, (d, k) => P.stats(d, k).pct) }));
    const mood = rows.map(r => ({ k: r.k, v: val(r, d => MV[d.mood] ?? null) }));
    const energy = rows.map(r => ({ k: r.k, v: val(r, d => d.energy ?? null) }));
    const hf = k => P.healthFor(k) || {};
    const water = rows.map(r => ({ k: r.k, v: (r.d && r.d.water) || (hf(r.k).waterMl ? Math.round(hf(r.k).waterMl / 250) : null) }));
    const steps = rows.map(r => ({ k: r.k, v: r.d?.health?.steps ?? hf(r.k).steps ?? null }));
    const sleep = rows.map(r => ({ k: r.k, v: r.d?.health?.sleep ?? hf(r.k).sleep ?? null }));
    const avg = a => { const h = a.filter(p => p.v != null); return h.length ? h.reduce((s, p) => s + p.v, 0) / h.length : null; };
    const r1 = x => x == null ? '–' : String(Math.round(x * 10) / 10).replace('.', ',');
    const streak = (id, key) => { let n = 0; for (let i = rows.length - 1; i >= 0; i--) { const d = rows[i].d; if (i === rows.length - 1 && !(d?.[key]?.[id])) continue; if (d?.[key]?.[id]) n++; else break; } return n; };
    const items = [...S.habits.map(h => ({ ...h, key: 'hab', kind: 'Gewohnheit' })), ...S.trackers.map(t => ({ ...t, key: 'trk', kind: 'Tracker' }))];
    const R = P.Store.cache.routines?.items || [];
    const rtRate = R.map(r => { let due = 0, done = 0; rows.forEach(x => { if (!x.d || !r.days.includes(P.parseKey(x.k).getDay()) || !r.steps.length) return; due++; if (r.steps.every(s => x.d.rt?.[r.id]?.[s.id])) done++; }); return { r, due, done }; });
    const mA = avg(mood), wg = S.waterGoal || 8;
    v.innerHTML = `<div class="tabhead"><h1>Auswertung</h1><div class="pillbar">${[7, 30, 90].map(n => `<button data-a-r="${n}" aria-pressed="${n === range}">${n} Tage</button>`).join('')}</div></div>
    ${real.length ? '' : '<section class="card" style="margin-bottom:14px"><p class="empty">Für diesen Zeitraum gibt es noch keine Einträge. Sobald du bei „Heute“ abhakst, Wasser, Stimmung oder Energie einträgst, erscheint hier dein Verlauf.</p></section>'}
    <div class="tiles">
      <section class="card tile"><div class="s">Ø Tagesfortschritt</div><div class="v">${avg(fort) == null ? '–' : Math.round(avg(fort)) + ' %'}</div><div class="s">${real.length} von ${range} Tagen erfasst</div></section>
      <section class="card tile"><div class="s">Ø Stimmung</div><div class="v">${mA == null ? '–' : esc(MOODNAME[Math.round(mA)])}</div><div class="s">${mA == null ? '' : r1(mA) + ' von 5'}</div></section>
      <section class="card tile"><div class="s">Ø Energie</div><div class="v">${r1(avg(energy))}</div><div class="s">von 5</div></section>
      <section class="card tile"><div class="s">Ø Wasser</div><div class="v">${r1(avg(water))}</div><div class="s">Gläser (Ziel ${wg})</div></section>
      <section class="card tile"><div class="s">Ø Schritte</div><div class="v">${avg(steps) == null ? '–' : Math.round(avg(steps)).toLocaleString('de-DE')}</div><div class="s">vom Kurzbefehl</div></section>
      <section class="card tile"><div class="s">Ø Schlaf</div><div class="v">${r1(avg(sleep))}</div><div class="s">Stunden</div></section>
    </div>
    <div class="charts">
      ${bars('fort', 'Tagesfortschritt', 'Anteil erledigter Aufgaben pro Tag', fort, 100, null)}
      ${bars('mood', 'Stimmung', '1 = Depri … 5 = Sehr gut · orange = Depri/Tief', mood, 5, null, 2)}
      ${bars('energy', 'Energie', '1 bis 5 · orange = 1–2', energy, 5, null, 2)}
      ${bars('water', 'Wasser', `Gläser pro Tag · Ziel ${wg}`, water, Math.max(wg, ...water.map(p => p.v || 0)), null)}
      ${steps.some(p => p.v != null) ? bars('steps', 'Schritte', 'vom iPhone-Kurzbefehl', steps, Math.max(10000, ...steps.map(p => p.v || 0)), null) : ''}
      ${sleep.some(p => p.v != null) ? bars('sleep', 'Schlaf', 'Stunden · orange = unter 6', sleep, Math.max(9, ...sleep.map(p => p.v || 0)), null, 6) : ''}
    </div>
    <div class="two">
      <section class="card"><div class="ch"><h2>Gewohnheiten & Tracker</h2><span class="count">Quote · Serie</span></div>
        ${items.length ? items.map(it => { const hit = rows.filter(r => r.d?.[it.key]?.[it.id]).length, base = real.length, st = streak(it.id, it.key);
          return `<div class="hab"><span title="${esc(it.kind)}">${esc(it.name)}</span><div class="strip" aria-hidden="true">${rows.slice(-30).map(r => `<i class="${!r.d ? 'no' : r.d[it.key]?.[it.id] ? 'on' : ''}" title="${esc(P.fmtDate(r.k))}"></i>`).join('')}</div><b>${base ? Math.round(hit / base * 100) : 0} % · ${st} T.</b></div>`; }).join('') : '<p class="empty">Keine Gewohnheiten oder Tracker angelegt.</p>'}
        <p class="ts">Grün = erledigt, gestrichelt = Tag ohne Eintrag. Quote bezieht sich auf erfasste Tage; Serie = Tage am Stück bis heute.</p></section>
      <section class="card"><div class="ch"><h2>Routinen</h2><span class="count">komplett erledigt</span></div>
        ${rtRate.length ? rtRate.map(x => `<div class="hab"><span>${esc(x.r.name)}</span><div class="bar" style="margin:0"><i style="width:${x.due ? x.done / x.due * 100 : 0}%"></i></div><b>${x.done}/${x.due}</b></div>`).join('') : '<p class="empty">Keine Routinen angelegt.</p>'}</section>
    </div>
    <section class="card" style="margin-top:14px"><details class="tbl"><summary>Alle Werte als Tabelle</summary><div class="scroll"><table class="stack"><thead><tr><th>Tag</th><th>Fortschritt</th><th>Stimmung</th><th>Energie</th><th>Wasser</th><th>Schritte</th><th>Schlaf</th></tr></thead><tbody>
      ${rows.map((r, j) => [r, j]).reverse().filter(([r]) => r.d).map(([r, j]) => { return `<tr><td>${esc(P.fmtDate(r.k))}</td><td>${fort[j].v} %</td><td>${esc(MOODNAME[mood[j].v] || '–')}</td><td>${energy[j].v ?? '–'}</td><td>${water[j].v ?? '–'}</td><td>${steps[j].v != null ? steps[j].v.toLocaleString('de-DE') : '–'}</td><td>${sleep[j].v != null ? r1(sleep[j].v) : '–'}</td></tr>`; }).join('') || '<tr><td colspan="7">Keine Einträge.</td></tr>'}
    </tbody></table></div></details></section>`;
    drawCharts(v);
  }
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a-r]'); if (b) { range = +b.dataset.aR; P.render(); } });

/* ---------------- Kurzbefehl ---------------- */
// Format (eine Angabe pro Zeile oder mit | getrennt):
// PLANER
// datum=2026-12-21        (optional, sonst heute)
// schritte=8432
// schlaf=7,5              (Stunden, auch 7:30)
// wasser=1500ml  oder  wasser=6   (ml werden in 250-ml-Gläser umgerechnet)
// termin=2026-12-22;10:00;Zahnarzt     (beliebig oft)
// stag=2026-12-20;8432                 (Schritte eines vergangenen Tages, beliebig oft)
// wtag=2026-12-20;1500                 (Wasser eines vergangenen Tages in ml, beliebig oft)
const num = v => parseFloat(String(v).replace(/[\s\u00a0\u202f]/g, '').replace(/[a-zäöü]+$/i, '').replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2').replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2').replace(',', '.'));
function parseShortcut(text) {
  const out = { date: null, steps: null, sleep: null, water: null, events: [], days: {} };
  if (!/PLANER/i.test(text)) throw new Error('Das sieht nicht nach Daten vom Planer-Kurzbefehl aus (es fehlt das Wort PLANER).');
  for (const raw of text.split(/\n|\|/)) {
    const m = raw.trim().match(/^([a-zäöüß]+)\s*[=:]\s*(.+)$/i); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'datum') out.date = P.FinParse.toKey(v);
    else if (k === 'schritte') { const n = Math.round(parseFloat(v.replace(/[\s\u00a0\u202f.]/g, '').replace(',', '.'))); if (isFinite(n) && n >= 0 && n < 200000) out.steps = n; }
    else if (k === 'schlaf') { let h; const t = v.match(/^(\d+):(\d{2})/); if (t) h = +t[1] + +t[2] / 60; else h = parseFloat(v.replace(',', '.')); if (/min/i.test(v)) h /= 60; if (isFinite(h) && h >= 0 && h <= 24) out.sleep = Math.round(h * 10) / 10; }
    else if (k === 'wasser') { let n = parseFloat(v.replace(/[\s\u00a0\u202f]/g, '').replace(/(\d)\.(\d{3})(?!\d)/g, '$1$2').replace(',', '.')); if (/ml/i.test(v) || n > 20) n = n / 250; else if (/\bl\b|liter/i.test(v)) n = n * 4; if (isFinite(n) && n >= 0) out.water = Math.min(30, Math.round(n)); }
    else if (k === 'termin') { const [d, t, ...title] = v.split(';'); const dk = P.FinParse.toKey((d || '').trim()); const tm = (t || '').trim().match(/^(\d{1,2}):(\d{2})/);
      const hhmm = tm ? tm[1].padStart(2, '0') + ':' + tm[2] : ''; // 00:00 liefert iOS bei ganztägigen Terminen
      if (dk && title.join(';').trim()) out.events.push({ date: dk, time: hhmm === '00:00' ? '' : hhmm, title: title.join(';').trim().slice(0, 120) }); }
    else if (k === 'stag' || k === 'wtag') { const m2 = v.match(/^(\d{4}-\d{2}-\d{2}|\d{1,2}\.\d{1,2}\.\d{2,4})\s*[;:|]\s*(.+)$/); if (!m2) continue;
      const dk = P.FinParse.toKey(m2[1]), n = Math.round(num(m2[2])); if (!dk || !isFinite(n) || n < 0) continue;
      const day = out.days[dk] ||= {}; if (k === 'stag' && n < 200000) day.steps = n; if (k === 'wtag' && n < 20000) day.waterMl = n; }
  }
  return out;
}
P.parseShortcut = parseShortcut;
P.applyShortcut = t => applyShortcut(t);
async function applyShortcut(text) {
  const r = parseShortcut(text), today = P.keyOf(new Date()), k = r.date || today, done = [];
  // Gesundheitswerte aller Tage liegen in einem eigenen Dokument, damit vergangene Tage keinen leeren Tagesplan bekommen
  const H = P.clone(P.Store.cache.health && !P.Store.cache.health.deleted ? P.Store.cache.health : { days: {} }); H.days ||= {};
  const tickHabits = (d, steps) => { const out = []; for (const h of P.S.habits) { const m = h.name.replace(/\./g, '').match(/(\d+)\s*Schritte/i); if (m && steps >= +m[1] && !d.hab[h.id]) { d.hab[h.id] = true; out.push(h.name); } } return out; };
  // 1) Verlauf vergangener Tage
  let hist = 0;
  for (const [dk, v] of Object.entries(r.days)) {
    if (dk > today) continue; const hd = H.days[dk] ||= {};
    if (v.steps != null) hd.steps = v.steps; if (v.waterMl != null) hd.waterMl = v.waterMl; hist++;
    const real = P.Store.cache[P.dayId(dk)]; // nur Tage, die es im Planer schon gibt, bekommen auch Häkchen
    if (real && !real.deleted && dk !== k) { const d = P.getDay(dk); d.health = { ...(d.health || {}), ...(v.steps != null ? { steps: v.steps } : {}) };
      if (v.waterMl != null) d.water = Math.max(d.water || 0, Math.min(30, Math.round(v.waterMl / 250))); if (v.steps != null) tickHabits(d, v.steps); P.saveDay(dk, d); }
  }
  if (hist) done.push(`Verlauf für ${hist} Tage`);
  // 2) heutiger Tag (bzw. datum=)
  if (r.steps != null || r.sleep != null || r.water != null) {
    await P.Store.load(P.dayId(k)); const d = P.getDay(k); d.health ||= {}; const hd = H.days[k] ||= {};
    if (r.steps != null) { d.health.steps = hd.steps = r.steps; done.push(`${r.steps.toLocaleString('de-DE')} Schritte`); tickHabits(d, r.steps).forEach(n => done.push(`„${n}“ abgehakt`)); }
    if (r.sleep != null) { d.health.sleep = hd.sleep = r.sleep; done.push(`${String(r.sleep).replace('.', ',')} Std. Schlaf`); }
    if (r.water != null) { d.water = Math.max(d.water || 0, r.water); hd.waterMl = Math.max(hd.waterMl || 0, r.water * 250); done.push(`${r.water} Gläser Wasser`); }
    P.saveDay(k, d);
  }
  // 3) Termine: neue dazu; vom iPhone übernommene, die es im Kalender nicht mehr gibt, fallen weg (nur im übertragenen Zeitraum)
  if (r.events.length) {
    await P.Store.load('events'); const E = P.clone(P.Store.cache.events || { items: [] }); E.items ||= [];
    const maxD = r.events.reduce((m, e) => e.date > m ? e.date : m, today), same = (x, e) => x.date === e.date && (x.time || '') === e.time && x.title === e.title;
    const before = E.items.length;
    E.items = E.items.filter(x => x.src !== 'iphone' || x.date < today || x.date > maxD || r.events.some(e => same(x, e)));
    const removed = before - E.items.length; let n = 0;
    for (const e of r.events) if (!E.items.some(x => same(x, e))) { E.items.push({ id: P.uid(), ...e, end: '', note: '', src: 'iphone' }); n++; }
    if (n || removed) P.Store.save('events', E);
    done.push(`${n} neue Termine` + (removed ? `, ${removed} entfernt/verschoben` : '') + (r.events.length - n ? ` (${r.events.length - n} unverändert)` : ''));
  }
  H.last = { at: new Date().toISOString(), done: done.slice(0, 8) }; P.Store.save('health', H);
  return { k, done };
}
P.healthFor = k => { const H = P.Store.cache.health; return H && !H.deleted && H.days ? H.days[k] || null : null; };
P.healthLast = () => { const H = P.Store.cache.health; return H && !H.deleted ? H.last || null : null; };
const BASE = () => esc(location.origin + location.pathname);
const GUIDE = () => `<details><summary style="cursor:pointer;font-weight:700">Kurzbefehl einrichten oder erweitern</summary>
<ol>
<li><b>Schritte heute:</b> „Health-Messungen suchen“ → Typ <i>Schritte</i>, Startdatum <i>ist heute</i> → „Statistik berechnen“ <i>Summe</i>.</li>
<li><b>Wasser heute:</b> genauso mit Typ <i>Wasser</i> → <i>Summe</i> (ml).</li>
<li><b>Verlauf (Schritte der letzten Tage):</b> „Health-Messungen suchen“ → Typ <i>Schritte</i>, Startdatum <i>innerhalb der letzten 30 Tage</i>, <b>Gruppieren nach: Tag</b>. Dann „Mit jedem Objekt wiederholen“, darin „Datum formatieren“ (<i>Wiederholungsobjekt → Startdatum</i>, Eigene <code>yyyy-MM-dd</code>) und „Text“: <code>stag=</code>[Formatiertes Datum]<code>;</code>[Wiederholungsobjekt → <i>Wert</i>]. Nach „Wiederholung beenden“: „Text kombinieren“ mit Eigene <code>&amp;</code>. Für einmalig mehr Verlauf einfach „letzte 365 Tage“ wählen.</li>
<li><b>Termine:</b> „Kalenderereignisse suchen“, Startdatum <i>innerhalb der nächsten 30 Tage</i>, <b>Sortieren nach: Startdatum, Älteste zuerst</b>, Limit 50. In der Wiederholung: zwei „Datum formatieren“ (<code>yyyy-MM-dd</code> und <code>HH:mm</code>), „URL codieren“ von [Datum]<code>;</code>[Uhrzeit]<code>;</code>[Titel], „Text“ <code>termin=</code>[codierte URL]. Danach „Text kombinieren“ mit <code>&amp;</code>.</li>
<li><b>Link</b> („Text“), mit <b>#</b> statt ?, damit die Werte nie an einen Server gehen:<pre>${BASE()}#schritte=[Summe]&amp;wasser=[Summe]ml&amp;[Verlauf]&amp;[Termine]</pre> → „URLs öffnen“.</li>
<li>Automatisch: Kurzbefehle → <b>Automation</b> → Tageszeit (z. B. 23:30) → Sofort ausführen.</li>
</ol><p class="ts">Vom iPhone übernommene Termine werden bei jedem Sync aktualisiert: verschobene oder gelöschte verschwinden, deine eigenen Planer-Termine bleiben. Die Namen der Aktionen können je nach iOS-Version leicht abweichen.</p></details>`;
P.shortcutDialog = (prefill = '') => {
  const L = P.healthLast(), when = L ? new Date(L.at) : null;
  P.openDlg(`<h3>iPhone-Kurzbefehl</h3><div class="sc">
    <div class="okline ${L ? 'ok' : 'bad'}" style="margin-bottom:12px">${L ? `Letzter Sync: ${esc(when.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' }))}, ${esc(when.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }))} Uhr<br><span style="font-weight:500">${esc(L.done.join(' · ') || 'keine neuen Werte')}</span>` : 'Noch kein Sync vom iPhone angekommen.'}</div>
    ${GUIDE()}
    <details ${prefill ? 'open' : ''} style="margin-top:10px"><summary style="cursor:pointer;font-weight:700">Werte von Hand einfügen (Notlösung)</summary>
      <label class="fld" style="margin-top:8px">Text vom Kurzbefehl<textarea name="t" rows="4" placeholder="Beispiel: PLANER schritte=8432">${esc(prefill)}</textarea></label><div class="err" id="scerr" role="alert"></div></details></div>`,
    v => { if (!v.t || !v.t.trim()) return; try { const r0 = parseShortcut(/PLANER/i.test(v.t) ? v.t : 'PLANER\n' + v.t);
        if (r0.steps == null && r0.sleep == null && r0.water == null && !r0.events.length && !Object.keys(r0.days).length) throw new Error('Darin stehen keine Werte (z. B. schritte=8432).'); } catch (e) { $('#scerr').textContent = e.message; return false; }
      applyShortcut(/PLANER/i.test(v.t) ? v.t : 'PLANER\n' + v.t).then(r => { P.sel = r.k; P.loadWeek().then(() => { P.render(); P.banner('Übernommen: ' + (r.done.join(', ') || 'keine neuen Werte')); setTimeout(() => $('#banner').classList.remove('on'), 6000); }); }); });
  const sb = $('#f .btn.pri'); if (sb) sb.textContent = prefill ? 'Übernehmen' : 'Fertig';
};
// ⌘V / Strg+V irgendwo auf der Seite (außer in Eingabefeldern)
document.addEventListener('paste', e => { if (e.target.closest?.('input,textarea,[contenteditable]')) return; const t = e.clipboardData?.getData('text') || ''; if (/^\s*PLANER/i.test(t)) { e.preventDefault(); P.shortcutDialog(t); } });
}
