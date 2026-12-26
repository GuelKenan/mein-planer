/* Kalender, Einkauf, Routinen, Notizbuch, Regeln – hängen sich in window.__planer ein. */
{
const P = window.__planer, esc = P.esc, uid = P.uid;
const $ = (s, r = document) => r.querySelector(s);
const doc = (id, def) => P.Store.cache[id] || P.clone(def);
const put = (id, v) => P.Store.save(id, v);
const MONL = ['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember'];
const css = t => { const s = document.createElement('style'); s.textContent = t; document.head.appendChild(s); };

/* ---------- Gemeinsames ---------- */
css(`
.tabhead{display:flex;align-items:flex-end;gap:12px;flex-wrap:wrap;margin:6px 4px 16px}
.tabhead h1{font-size:clamp(30px,4.5vw,44px);line-height:1.05;margin:0;font-weight:800;letter-spacing:-.02em;margin-right:auto}
.two{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:14px;align-items:start}
@media(max-width:860px){.two{grid-template-columns:minmax(0,1fr)}}
@media(max-width:600px){.tabhead h1{flex-basis:100%}}
.pillbar{display:flex;gap:6px;flex-wrap:wrap}
.pillbar button{padding:8px 14px;border-radius:999px;background:var(--card);font-weight:600;font-size:13px;min-height:38px}
.pillbar button[aria-pressed=true]{background:var(--pill);color:var(--pillink)}
.inl{display:flex;gap:8px;margin-top:8px}
.inl input{flex:1;font-size:16px;padding:10px 12px;border-radius:12px;border:1px solid var(--line);background:var(--soft);color:var(--ink)}
.inl button{padding:0 16px;border-radius:12px;background:var(--pill);color:var(--pillink);font-weight:600;min-height:44px}
`);
P.download = (filename, data, mime = 'text/plain') => {
  try {
    const url = URL.createObjectURL(new Blob([data], { type: mime })), a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000); return true;
  } catch (e) { P.openDlg(`<h3>${esc(filename)}</h3><p class="ts">Herunterladen hat nicht geklappt. Kopiere den Inhalt und speichere ihn als Datei.</p><label class="fld">Inhalt<textarea rows="8" readonly>${esc(data)}</textarea></label>`, () => {}); return false; }
};
const icsEsc = s => String(s || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
P.ics = evs => {
  const st = d => d.replace(/-/g, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mein Planer//DE', 'CALSCALE:GREGORIAN'];
  for (const e of evs) {
    lines.push('BEGIN:VEVENT', 'UID:' + e.id + '@mein-planer', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z');
    if (e.time) {
      const [h, m] = e.time.split(':'); const end = e.end || `${String(Math.min(23, +h + 1)).padStart(2, '0')}:${m}`;
      lines.push(`DTSTART;TZID=Europe/Berlin:${st(e.date)}T${h}${m}00`, `DTEND;TZID=Europe/Berlin:${st(e.date)}T${end.replace(':', '')}00`);
    } else {
      const n = P.keyOf(P.addDays(P.parseKey(e.date), 1));
      lines.push(`DTSTART;VALUE=DATE:${st(e.date)}`, `DTEND;VALUE=DATE:${st(n)}`);
    }
    lines.push('SUMMARY:' + icsEsc(e.title)); if (e.note) lines.push('DESCRIPTION:' + icsEsc(e.note)); lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR'); return lines.join('\r\n');
};

/* ---------- Kalender ---------- */
css(`
.cal{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:6px}
.cal .hd{font-size:12px;color:var(--mute);font-weight:700;text-align:center;padding:4px 0}
.cal button{background:var(--soft);border-radius:14px;min-height:78px;padding:6px;text-align:left;display:flex;flex-direction:column;gap:3px;align-items:stretch}
.cal button.out{opacity:.4}
.cal button[aria-pressed=true]{outline:2px solid var(--pill)}
.cal .n{font-size:13px;font-weight:700}
.cal .today .n{background:var(--pill);color:var(--pillink);border-radius:999px;width:24px;height:24px;display:grid;place-items:center}
.cal .ev{font-size:11px;background:var(--card);border-radius:6px;padding:1px 5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cal .more{font-size:11px;color:var(--mute)}
@media(max-width:600px){.cal button{min-height:52px;padding:4px}.cal .ev{display:none}.cal .dot{display:block}}
.cal .dot{display:none;width:6px;height:6px;border-radius:50%;background:var(--acc);margin-top:auto}
`);
let calM = null, calSel = null;
P.tabs.kalender = {
  render(v) {
    const E = doc('events', { items: [] }), today = P.keyOf(new Date());
    if (!calM) { const t = new Date(); calM = new Date(t.getFullYear(), t.getMonth(), 1); calSel = today; }
    const first = P.monday(calM), days = [...Array(42)].map((_, i) => P.addDays(first, i));
    const by = {}; E.items.forEach(e => (by[e.date] ||= []).push(e));
    Object.values(by).forEach(a => a.sort((x, y) => (x.time || '').localeCompare(y.time || '')));
    const selEv = by[calSel] || [];
    const upcoming = E.items.filter(e => e.date >= today).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || ''))).slice(0, 8);
    v.innerHTML = `<div class="tabhead"><h1>${MONL[calM.getMonth()]} ${calM.getFullYear()}</h1>
      <button class="icon" data-k-cal="-1" aria-label="Vorheriger Monat">‹</button><button class="chip" data-k-cal="0">Heute</button><button class="icon" data-k-cal="1" aria-label="Nächster Monat">›</button></div>
      <div class="two"><section class="card"><div class="cal">${['Mo','Di','Mi','Do','Fr','Sa','So'].map(d => `<div class="hd">${d}</div>`).join('')}
      ${days.map(d => { const k = P.keyOf(d), ev = by[k] || []; return `<button data-k-day="${k}" class="${d.getMonth() !== calM.getMonth() ? 'out' : ''} ${k === today ? 'today' : ''}" aria-pressed="${k === calSel}" aria-label="${d.getDate()}. ${MONL[d.getMonth()]}, ${ev.length} Termine"><span class="n">${d.getDate()}</span>${ev.slice(0, 2).map(e => `<span class="ev">${e.time ? esc(e.time) + ' ' : ''}${esc(e.title)}</span>`).join('')}${ev.length > 2 ? `<span class="more">+${ev.length - 2}</span>` : ''}${ev.length ? '<span class="dot"></span>' : ''}</button>`; }).join('')}</div></section>
      <div class="col"><section class="card"><div class="ch"><h2>${esc(P.fmtDate(calSel))}</h2><button class="add" data-k-evadd aria-label="Termin hinzufügen">+</button></div>
        <ul class="list">${selEv.length ? selEv.map(e => `<li class="it nt"><span class="tm" style="width:auto">${esc(e.time || 'ganztags')}</span><div><div class="tt">${esc(e.title)}</div>${e.note ? `<div class="ts">${esc(e.note)}</div>` : ''}</div><button class="more" data-k-ev="${esc(e.id)}" aria-label="Optionen">⋯</button></li>`).join('') : '<li class="empty">Keine Termine an diesem Tag.</li>'}</ul></section>
      <section class="card"><div class="ch"><h2>Demnächst</h2>${E.items.length ? '<button class="lnk" data-k-icsall>Alle als .ics</button>' : ''}</div>
        <ul class="list">${upcoming.length ? upcoming.map(e => `<li class="it nt"><span></span><div><div class="tt">${esc(e.title)}</div><div class="ts">${esc(P.fmtDate(e.date))}${e.time ? ' · ' + esc(e.time) : ''}</div></div><span></span></li>`).join('') : '<li class="empty">Nichts geplant.</li>'}</ul>
        <p class="ts" style="margin:10px 4px 0">Tipp: Die .ics-Datei öffnest du auf Mac oder iPhone, dann landen die Termine im Apple Kalender.</p></section></div></div>`;
  }
};
function editEvent(e) {
  const E = doc('events', { items: [] });
  P.openDlg(`<h3>${e ? 'Termin bearbeiten' : 'Neuer Termin'}</h3>${P.fld('Titel', 'title', e?.title || '', 'text', 'required maxlength="120"')}${P.fld('Datum', 'date', e?.date || calSel, 'date', 'required')}<div class="two" style="gap:8px">${P.fld('Beginn (leer = ganztags)', 'time', e?.time || '', 'time')}${P.fld('Ende', 'end', e?.end || '', 'time')}</div>${P.fld('Notiz', 'note', e?.note || '', 'text', 'maxlength="200"')}`,
    v => { if (!v.title.trim() || !v.date) return false; const val = { title: v.title.trim(), date: v.date, time: v.time, end: v.time ? v.end : '', note: v.note.trim() };
      if (e) Object.assign(E.items.find(x => x.id === e.id), val); else E.items.push({ id: uid(), ...val }); calSel = v.date; put('events', E); },
    e && (() => { E.items = E.items.filter(x => x.id !== e.id); put('events', E); }));
}
document.addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b) return; const D = b.dataset;
  if (D.kCal != null) { const n = +D.kCal; if (!n) { const t = new Date(); calM = new Date(t.getFullYear(), t.getMonth(), 1); calSel = P.keyOf(t); } else calM = new Date(calM.getFullYear(), calM.getMonth() + n, 1); P.render(); }
  else if (D.kDay) { calSel = D.kDay; P.render(); }
  else if ('kEvadd' in D) editEvent();
  else if (D.kEv) { const E = doc('events', { items: [] }), e = E.items.find(x => x.id === D.kEv);
    P.showMenu(b, [['Bearbeiten', '', () => editEvent(e)], ['Als .ics (Apple Kalender)', '', () => P.download(`${e.date}_${e.title.replace(/[^\wäöüÄÖÜß -]/g, '').slice(0, 30)}.ics`, P.ics([e]), 'text/calendar')], ['Löschen', 'd', () => { E.items = E.items.filter(x => x.id !== e.id); put('events', E); P.render(); }]]); }
  else if ('kIcsall' in D) P.download('Mein-Planer-Termine.ics', P.ics(doc('events', { items: [] }).items), 'text/calendar');
});

/* ---------- Einkauf ---------- */
const MEALS = [['f', 'Frühstück'], ['m', 'Mittag'], ['a', 'Abend'], ['s', 'Snack']];
css(`
.lists{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.meals{display:grid;grid-template-columns:repeat(7,minmax(150px,1fr));gap:8px;overflow-x:auto;padding-bottom:6px}
.meal{background:var(--soft);border-radius:16px;padding:10px;display:grid;gap:6px;align-content:start}
.meal h3{margin:0;font-size:13px}
.meal label{font-size:11px;color:var(--mute);font-weight:700;display:grid;gap:2px}
.meal textarea{font-size:14px;border:0;border-radius:10px;padding:6px 8px;background:var(--card);resize:vertical;min-height:38px;color:var(--ink)}
`);
let mealW = null;
P.tabs.einkauf = {
  mount() { P.Store.load('groceries').then(() => P.render()); },
  render(v) {
    if (v.contains(document.activeElement) && document.activeElement.matches('textarea,input')) return;
    const G = doc('groceries', { lists: [{ id: 'l1', name: 'Wocheneinkauf', items: [] }], meals: {} });
    mealW = mealW || P.keyOf(P.monday(new Date()));
    const wm = G.meals[mealW] || {}, mon = P.parseKey(mealW);
    v.innerHTML = `<div class="tabhead"><h1>Einkauf</h1><button class="btn pri" data-k-gl>+ Liste</button></div>
    <div class="lists">${G.lists.map(l => { const open = l.items.filter(i => !i.done), done = l.items.filter(i => i.done);
      return `<section class="card"><div class="ch"><h2>${esc(l.name)}</h2><span class="count">${open.length} offen</span><button class="more" data-k-lm="${esc(l.id)}" aria-label="Listen-Optionen">⋯</button></div>
      <ul class="list">${[...open, ...done].map(i => `<li class="it nt ${i.done ? 'done' : ''}"><button class="ck" role="checkbox" aria-checked="${!!i.done}" data-k-gi="${esc(l.id)}:${esc(i.id)}" aria-label="${esc(i.text)} abhaken"></button><div class="tt">${esc(i.text)}</div><button class="more" data-k-gx="${esc(l.id)}:${esc(i.id)}" aria-label="Entfernen">×</button></li>`).join('') || '<li class="empty">Leer.</li>'}</ul>
      <form class="inl" data-k-gadd="${esc(l.id)}"><input name="t" placeholder="Hinzufügen …" aria-label="Artikel für ${esc(l.name)}" maxlength="80" autocomplete="off"><button>+</button></form></section>`; }).join('')}</div>
    <div class="tabhead" style="margin-top:28px"><h1 style="font-size:26px">Essensplan</h1><button class="icon" data-k-mw="-7" aria-label="Vorherige Woche">‹</button><span class="chip">${mon.getDate()}.${mon.getMonth() + 1}. – ${P.addDays(mon, 6).getDate()}.${P.addDays(mon, 6).getMonth() + 1}.</span><button class="icon" data-k-mw="7" aria-label="Nächste Woche">›</button></div>
    <section class="card"><div class="meals">${[0, 1, 2, 3, 4, 5, 6].map(i => { const d = P.addDays(mon, i); return `<div class="meal"><h3>${P.WDL[d.getDay()]}</h3>${MEALS.map(([k, l]) => `<label>${l}<textarea rows="1" data-k-meal="${i}:${k}" maxlength="200">${esc(wm[i]?.[k] || '')}</textarea></label>`).join('')}</div>`; }).join('')}</div>
    <p class="ts" style="margin:8px 4px 0">Wird beim Verlassen eines Feldes gespeichert.</p></section>`;
  }
};
document.addEventListener('submit', ev => {
  const f = ev.target; if (!f.dataset.kGadd) return; ev.preventDefault();
  const t = f.t.value.trim(); if (!t) return; const G = doc('groceries', { lists: [{ id: 'l1', name: 'Wocheneinkauf', items: [] }], meals: {} });
  G.lists.find(l => l.id === f.dataset.kGadd).items.push({ id: uid(), text: t, done: false }); put('groceries', G);
  f.t.value = ''; const id = f.dataset.kGadd; document.activeElement.blur(); P.render(); $(`[data-k-gadd="${id}"] input`)?.focus();
});
document.addEventListener('change', ev => {
  const t = ev.target; if (!t.dataset.kMeal) return; const [i, k] = t.dataset.kMeal.split(':');
  const G = doc('groceries', { lists: [{ id: 'l1', name: 'Wocheneinkauf', items: [] }], meals: {} });
  G.meals[mealW] ||= {}; G.meals[mealW][i] ||= {}; G.meals[mealW][i][k] = t.value.trim(); put('groceries', G);
});
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return; const D = b.dataset;
  const G = () => doc('groceries', { lists: [{ id: 'l1', name: 'Wocheneinkauf', items: [] }], meals: {} });
  if (D.kGi) { const g = G(), [l, i] = D.kGi.split(':'), it = g.lists.find(x => x.id === l).items.find(x => x.id === i); it.done = !it.done; put('groceries', g); P.render(); }
  else if (D.kGx) { const g = G(), [l, i] = D.kGx.split(':'), L = g.lists.find(x => x.id === l); L.items = L.items.filter(x => x.id !== i); put('groceries', g); P.render(); }
  else if ('kGl' in D) { P.openDlg(`<h3>Neue Liste</h3>${P.fld('Name', 'name', '', 'text', 'required maxlength="40"')}`, v => { if (!v.name.trim()) return false; const g = G(); g.lists.push({ id: uid(), name: v.name.trim(), items: [] }); put('groceries', g); }); }
  else if (D.kLm) { const g = G(), L = g.lists.find(x => x.id === D.kLm);
    P.showMenu(b, [['Umbenennen', '', () => P.openDlg(`<h3>Liste umbenennen</h3>${P.fld('Name', 'name', L.name, 'text', 'required maxlength="40"')}`, v => { if (!v.name.trim()) return false; L.name = v.name.trim(); put('groceries', g); })],
      ['Erledigte entfernen', '', () => { L.items = L.items.filter(i => !i.done); put('groceries', g); P.render(); }],
      ['Liste löschen', 'd', () => { g.lists = g.lists.filter(x => x.id !== L.id); put('groceries', g); P.render(); }]]); }
  else if (D.kMw) { mealW = P.keyOf(P.addDays(P.parseKey(mealW), +D.kMw)); P.render(); }
});

/* ---------- Routinen ---------- */
css(`.rts{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:14px}`);
P.tabs.routinen = {
  render(v) {
    const R = doc('routines', { items: [] }), d = P.getDay(P.sel), rt = d.rt || {}, dow = P.parseKey(P.sel).getDay();
    v.innerHTML = `<div class="tabhead"><h1>Routinen</h1><span class="chip">${esc(P.fmtDate(P.sel))}</span><button class="btn pri" data-k-rnew>+ Routine</button></div>
    ${R.items.length ? '' : '<section class="card"><p class="empty">Noch keine Routinen. Lege z. B. „Morgenroutine“, „Abendroutine“, „Sport“ oder „Lernen“ an, mit Schritten und den Wochentagen, an denen sie gilt. Sie erscheinen dann automatisch bei Heute.</p></section>'}
    <div class="rts">${R.items.map(r => { const on = r.days.includes(dow), n = r.steps.filter(s => rt[r.id]?.[s.id]).length;
      return `<section class="card"><div class="ch"><h2>${esc(r.name)}</h2>${on ? `<span class="count">${n}/${r.steps.length}</span>` : ''}<button class="more" data-k-rm="${esc(r.id)}" aria-label="Optionen">⋯</button></div>
      <div class="ts" style="margin:-4px 0 8px">${r.days.length === 7 ? 'Täglich' : [1, 2, 3, 4, 5, 6, 0].filter(x => r.days.includes(x)).map(x => P.WD[x]).join(', ') || 'Kein Tag gewählt'}${on ? '' : ' · heute nicht dran'}</div>
      <ul class="list">${r.steps.map(s => `<li class="it nt ${rt[r.id]?.[s.id] ? 'done' : ''}">${on ? `<button class="ck" role="checkbox" aria-checked="${!!rt[r.id]?.[s.id]}" data-rtog="${esc(r.id)}:${esc(s.id)}" aria-label="${esc(s.text)} abhaken"></button>` : '<span></span>'}<div class="tt">${esc(s.text)}</div><span></span></li>`).join('') || '<li class="empty">Keine Schritte.</li>'}</ul></section>`; }).join('')}</div>`;
  }
};
function editRoutine(r) {
  const R = doc('routines', { items: [] }); let days = r ? [...r.days] : [1, 2, 3, 4, 5, 6, 0];
  const steps = r ? r.steps.map(s => s.text).join('\n') : '';
  P.openDlg(`<h3>${r ? 'Routine bearbeiten' : 'Neue Routine'}</h3>${P.fld('Name', 'name', r?.name || '', 'text', 'required maxlength="40"')}
    <label class="fld">Schritte (einer pro Zeile)<textarea name="steps" rows="6" placeholder="Wasser trinken&#10;Gesicht waschen&#10;10 Min. dehnen">${esc(steps)}</textarea></label>
    <div class="fld">An diesen Tagen<div class="wd" id="rdays">${[1, 2, 3, 4, 5, 6, 0].map(w => `<button type="button" data-rd="${w}" aria-pressed="${days.includes(w)}">${P.WD[w]}</button>`).join('')}</div></div>`,
    v => { if (!v.name.trim()) return false; const old = r ? r.steps : [];
      const st = v.steps.split('\n').map(x => x.trim()).filter(Boolean).slice(0, 40).map(t => ({ id: old.find(o => o.text === t)?.id || uid(), text: t.slice(0, 100) }));
      const val = { name: v.name.trim(), days, steps: st };
      if (r) Object.assign(R.items.find(x => x.id === r.id), val); else R.items.push({ id: uid(), ...val }); put('routines', R); },
    r && (() => { R.items = R.items.filter(x => x.id !== r.id); put('routines', R); }));
  $('#rdays').onclick = e => { const b = e.target.closest('button'); if (!b) return; const w = +b.dataset.rd; days = days.includes(w) ? days.filter(x => x !== w) : [...days, w]; b.setAttribute('aria-pressed', days.includes(w)); };
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b) return; const D = b.dataset;
  if ('kRnew' in D) editRoutine();
  else if (D.kRm) { const R = doc('routines', { items: [] }), r = R.items.find(x => x.id === D.kRm), i = R.items.indexOf(r);
    P.showMenu(b, [['Bearbeiten', '', () => editRoutine(r)], ['Nach vorne', '', () => { if (i > 0) { R.items.splice(i, 1); R.items.splice(i - 1, 0, r); put('routines', R); P.render(); } }], ['Löschen', 'd', () => { R.items = R.items.filter(x => x.id !== r.id); put('routines', R); P.render(); }]]); }
});

/* ---------- Notizbuch ---------- */
css(`
.nb{display:grid;grid-template-columns:240px minmax(0,1fr);gap:14px;align-items:start}
@media(max-width:760px){.nb{grid-template-columns:minmax(0,1fr)}}
.pages button.pg{display:block;width:100%;text-align:left;padding:10px 12px;border-radius:12px;font-weight:600;font-size:14px;min-height:44px}
.pages button.pg[aria-current=true]{background:var(--pill);color:var(--pillink)}
.pages .ts{display:block;font-weight:500;opacity:.7}
.tb{display:flex;gap:4px;flex-wrap:wrap;padding-bottom:10px;border-bottom:1px solid var(--line);margin-bottom:10px}
.tb button{min-width:40px;height:40px;border-radius:10px;background:var(--soft);font-weight:700;font-size:13px;padding:0 10px}
.ttl{font-size:26px;font-weight:800;border:0;background:none;width:100%;padding:4px 0;margin-bottom:6px;color:var(--ink)}
.ed{min-height:50vh;outline:none;font-size:16px;line-height:1.6;overflow-wrap:anywhere}
.ed h1{font-size:24px;margin:.6em 0 .2em}.ed h2{font-size:19px;margin:.6em 0 .2em}
.ed ul.cl{list-style:none;padding-left:4px}
.ed ul.cl li{position:relative;padding-left:30px}
.ed ul.cl li::before{content:"";position:absolute;left:0;top:4px;width:18px;height:18px;border-radius:6px;border:1.5px solid light-dark(#bbb,#555);cursor:pointer}
.ed ul.cl li.on::before{background:var(--ok);border-color:var(--ok)}
.ed ul.cl li.on{color:var(--mute);text-decoration:line-through}
`);
let nbCur = null, nbTimer = null;
const ALLOW = { H1: 1, H2: 1, P: 1, DIV: 1, BR: 1, B: 1, STRONG: 1, I: 1, EM: 1, U: 1, UL: 1, OL: 1, LI: 1 };
function clean(html) { // nur einfache Formatierung behalten
  const d = new DOMParser().parseFromString('<body>' + (html || '') + '</body>', 'text/html');
  const walk = n => { for (const c of [...n.childNodes]) { if (c.nodeType === 1) { if (!ALLOW[c.tagName]) { c.replaceWith(...c.childNodes); walk(n); return; }
    for (const a of [...c.attributes]) if (!(a.name === 'class' && /^(cl|on)$/.test(a.value))) c.removeAttribute(a.name); walk(c); } else if (c.nodeType !== 3) c.remove(); } };
  walk(d.body); return d.body.innerHTML;
}
P.cleanHtml = clean;
P.tabs.notizbuch = {
  mount() { P.Store.load('notes').then(async () => { const N = doc('notes', { pages: [] }); nbCur = nbCur || N.pages[0]?.id; if (nbCur) await P.Store.load('n-' + nbCur); P.render(); }); },
  render(v) {
    const ed = $('#ned'); if (ed && (ed === document.activeElement || ed.contains(document.activeElement) || $('#nttl') === document.activeElement)) return;
    const N = doc('notes', { pages: [] }), pg = N.pages.find(p => p.id === nbCur), body = pg ? (P.Store.cache['n-' + pg.id]?.html || '') : '';
    v.innerHTML = `<div class="tabhead"><h1>Notizbuch</h1><button class="btn pri" data-k-nnew>+ Seite</button></div>
    <div class="nb"><section class="card pages">${N.pages.length ? N.pages.map(p => `<button class="pg" data-k-np="${esc(p.id)}" aria-current="${p.id === nbCur}">${esc(p.title || 'Ohne Titel')}<span class="ts">${p.upd ? esc(P.fmtDate(p.upd)) : ''}</span></button>`).join('') : '<p class="empty">Noch keine Seiten.</p>'}</section>
    <section class="card">${pg ? `<input class="ttl" id="nttl" value="${esc(pg.title)}" placeholder="Titel" aria-label="Titel" maxlength="80">
      <div class="tb" role="toolbar" aria-label="Formatierung"><button data-k-cmd="h1">H1</button><button data-k-cmd="h2">H2</button><button data-k-cmd="p">Text</button><button data-k-cmd="bold"><b>F</b></button><button data-k-cmd="italic"><i>K</i></button><button data-k-cmd="ul">• Liste</button><button data-k-cmd="ol">1. Liste</button><button data-k-cmd="cl">☐ Checkliste</button><button data-k-ndel style="margin-left:auto;color:var(--warn)">Löschen</button></div>
      <div class="ed" id="ned" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Notiz">${clean(body)}</div>` : '<p class="empty">Lege mit „+ Seite“ deine erste Notiz an.</p>'}</section></div>`;
  }
};
function saveNote() {
  const ed = $('#ned'); if (!ed || !nbCur) return; const N = doc('notes', { pages: [] }), pg = N.pages.find(p => p.id === nbCur); if (!pg) return;
  const html = clean(ed.innerHTML), title = $('#nttl').value.trim();
  if ((P.Store.cache['n-' + nbCur]?.html || '') !== html) put('n-' + nbCur, { html });
  if (pg.title !== title || pg.upd !== P.keyOf(new Date())) { pg.title = title; pg.upd = P.keyOf(new Date()); put('notes', N); }
}
document.addEventListener('input', e => { if (e.target.closest?.('#ned') || e.target.id === 'nttl') { clearTimeout(nbTimer); nbTimer = setTimeout(saveNote, 600); } });
document.addEventListener('focusout', e => { if (e.target.closest?.('#ned') || e.target.id === 'nttl') { clearTimeout(nbTimer); saveNote(); } });
document.addEventListener('mousedown', e => { if (e.target.closest('[data-k-cmd]')) e.preventDefault(); }); // Auswahl im Editor behalten
document.addEventListener('click', async ev => {
  const li = ev.target.closest('#ned ul.cl li');
  if (li && ev.offsetX < 26) { li.classList.toggle('on'); clearTimeout(nbTimer); nbTimer = setTimeout(saveNote, 300); return; }
  const b = ev.target.closest('button'); if (!b) return; const D = b.dataset;
  if ('kNnew' in D) { const N = doc('notes', { pages: [] }), id = uid(); N.pages.unshift({ id, title: 'Neue Seite', upd: P.keyOf(new Date()) }); put('notes', N); P.Store.cache['n-' + id] = { html: '' }; nbCur = id; P.render(); $('#nttl')?.select(); }
  else if (D.kNp) { saveNote(); nbCur = D.kNp; await P.Store.load('n-' + nbCur); document.activeElement?.blur(); P.render(); }
  else if ('kNdel' in D) { P.openDlg(`<h3>Seite löschen?</h3><p class="ts">„${esc($('#nttl').value)}“ wird gelöscht.</p>`, () => { const N = doc('notes', { pages: [] }); N.pages = N.pages.filter(p => p.id !== nbCur); put('notes', N); put('n-' + nbCur, { html: '' }); nbCur = N.pages[0]?.id || null; if (nbCur) P.Store.load('n-' + nbCur).then(() => P.render()); }); }
  else if (D.kCmd) {
    const ed = $('#ned'); if (!ed) return; if (!ed.contains(document.getSelection().anchorNode)) ed.focus();
    const c = D.kCmd;
    if (c === 'h1' || c === 'h2' || c === 'p') document.execCommand('formatBlock', false, c);
    else if (c === 'bold' || c === 'italic') document.execCommand(c);
    else if (c === 'ul') document.execCommand('insertUnorderedList');
    else if (c === 'ol') document.execCommand('insertOrderedList');
    else if (c === 'cl') { document.execCommand('insertUnorderedList'); const n = document.getSelection().anchorNode; const ul = (n.nodeType === 1 ? n : n.parentElement).closest('ul'); if (ul) ul.classList.add('cl'); }
    clearTimeout(nbTimer); nbTimer = setTimeout(saveNote, 300);
  }
});

/* ---------- Regeln ---------- */
css(`.rules{counter-reset:r;list-style:none;margin:0;padding:0;display:grid;gap:10px}
.rules li{counter-increment:r;display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:12px;align-items:center;padding:14px 16px}
.rules li::before{content:counter(r);font-size:26px;font-weight:800;color:var(--acc)}
.rules .tt{font-size:17px}`);
P.tabs.regeln = {
  mount() { P.Store.load('rules').then(() => P.render()); },
  render(v) {
    if (v.contains(document.activeElement) && document.activeElement.matches('input')) return;
    const R = doc('rules', { items: [] });
    v.innerHTML = `<div class="tabhead"><h1>Meine Regeln</h1></div><ol class="rules">${R.items.map((r, i) => `<li class="card"><div class="tt">${esc(r.text)}</div><button class="more" data-k-ru="${esc(r.id)}" aria-label="Optionen">⋯</button></li>`).join('')}</ol>
    ${R.items.length ? '' : '<section class="card"><p class="empty">Schreib die Regeln auf, nach denen du leben willst, z. B. „Erst die wichtigste Aufgabe, dann Handy“.</p></section>'}
    <form class="inl card" data-k-radd style="margin-top:12px"><input name="t" placeholder="Neue Regel …" aria-label="Neue Regel" maxlength="160" autocomplete="off"><button>+</button></form>`;
  }
};
document.addEventListener('submit', ev => { const f = ev.target; if (!('kRadd' in f.dataset)) return; ev.preventDefault(); const t = f.t.value.trim(); if (!t) return; const R = doc('rules', { items: [] }); R.items.push({ id: uid(), text: t }); put('rules', R); f.t.value = ''; document.activeElement.blur(); P.render(); $('[data-k-radd] input')?.focus(); });
document.addEventListener('click', ev => {
  const b = ev.target.closest('button'); if (!b || !b.dataset.kRu) return; const R = doc('rules', { items: [] }), r = R.items.find(x => x.id === b.dataset.kRu), i = R.items.indexOf(r);
  const mv = n => { const j = i + n; if (j < 0 || j >= R.items.length) return; R.items.splice(i, 1); R.items.splice(j, 0, r); put('rules', R); P.render(); };
  P.showMenu(b, [['Bearbeiten', '', () => P.openDlg(`<h3>Regel bearbeiten</h3>${P.fld('Regel', 't', r.text, 'text', 'required maxlength="160"')}`, v => { if (!v.t.trim()) return false; r.text = v.t.trim(); put('rules', R); })], ['Nach oben', '', () => mv(-1)], ['Nach unten', '', () => mv(1)], ['Löschen', 'd', () => { R.items = R.items.filter(x => x.id !== r.id); put('rules', R); P.render(); }]]);
});
}
