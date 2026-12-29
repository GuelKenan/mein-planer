/* Reisen (Weltkarte) und Filme & Serien (Regal) */
{
const P = window.__planer, esc = P.esc, uid = P.uid;
const $ = (s, r = document) => r.querySelector(s);
const doc = (id, def) => { const v = P.Store.cache[id]; return v && !v.deleted ? v : P.clone(def); };
const put = (id, v) => P.Store.save(id, v);
const css = t => { const s = document.createElement('style'); s.textContent = t; document.head.appendChild(s); };

/* ======================= Reisen ======================= */
css(`
.trtop{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,300px);gap:14px;align-items:start}
@media(max-width:900px){.trtop{grid-template-columns:minmax(0,1fr)}}
.map{position:relative;padding:10px;overflow:hidden}
.map svg{display:block;width:100%;height:auto;touch-action:none;cursor:grab;border-radius:14px}
.map svg.drag{cursor:grabbing}
.map .sea{fill:color-mix(in srgb,var(--pill) 5%,transparent);stroke:color-mix(in srgb,var(--ink) 14%,transparent);stroke-width:.6}
.map .grat{fill:none;stroke:color-mix(in srgb,var(--ink) 6%,transparent);stroke-width:.4}
.map .ct{fill:var(--tr-off);stroke:var(--tr-line);stroke-width:.45;vector-effect:non-scaling-stroke;transition:fill .25s}
.map .ct.on{fill:var(--tr-on)}
.map .ct:hover{stroke:var(--ink);stroke-width:1.2}
.map .dot{fill:var(--tr-off);stroke:var(--tr-line);stroke-width:.8;vector-effect:non-scaling-stroke}
.map .dot.on{fill:var(--tr-on);stroke:var(--tr-on)}
.map .mlbl{fill:color-mix(in srgb,var(--ink) 55%,transparent);font-weight:600;text-anchor:middle;pointer-events:none;paint-order:stroke;stroke:color-mix(in srgb,var(--card) 70%,transparent);stroke-width:2px;stroke-linejoin:round}
.map .mlbl.on{fill:var(--tr-onink);stroke:none;font-weight:700}
.mapctl{position:absolute;right:18px;top:18px;display:grid;gap:6px}
.mapctl button{width:38px;height:38px;border-radius:12px;background:var(--card);font-size:18px;font-weight:700;box-shadow:0 4px 14px -6px rgba(0,0,0,.3)}
.maptip{position:absolute;pointer-events:none;background:var(--pill);color:var(--pillink);font-size:12px;font-weight:600;padding:5px 9px;border-radius:8px;white-space:nowrap;transform:translate(-50%,-120%);display:none;z-index:3}
.legend2{display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:var(--mute);margin:8px 4px 0}
.legend2 i{display:inline-block;width:12px;height:12px;border-radius:4px;vertical-align:-2px;margin-right:6px;border:1px solid var(--tr-line)}
.bigstat{font-size:clamp(36px,5vw,52px);font-weight:800;letter-spacing:-.03em;line-height:1}
.swatches{display:flex;gap:8px;flex-wrap:wrap}
.swatches button{width:30px;height:30px;border-radius:50%;border:2px solid transparent;box-shadow:inset 0 0 0 2px rgba(255,255,255,.5)}
.swatches button[aria-pressed=true]{border-color:var(--ink)}
.trlist .it{grid-template-columns:auto minmax(0,1fr) auto}
.trbar{height:8px;border-radius:99px;background:var(--soft);overflow:hidden;margin-top:12px}
.trbar i{display:block;height:100%;background:var(--tr-on);border-radius:99px}
`);
const TR_COLORS = [['Thema', ''], ['Koralle', '#ef7a5d'], ['Türkis', '#2fb5a3'], ['Sonne', '#f2b632'], ['Violett', '#8b6fe0'], ['Rosé', '#e56fa0'], ['Waldgrün', '#3f8f5e'], ['Ozeanblau', '#2f78c4']];
const ALIAS = { usa: 'Vereinigte Staaten', amerika: 'Vereinigte Staaten', 'vereinigte staaten von amerika': 'Vereinigte Staaten', england: 'Vereinigtes Königreich', großbritannien: 'Vereinigtes Königreich', grossbritannien: 'Vereinigtes Königreich', uk: 'Vereinigtes Königreich', schottland: 'Vereinigtes Königreich', wales: 'Vereinigtes Königreich', holland: 'Niederlande', tschechei: 'Tschechien', 'tschechische republik': 'Tschechien', korea: 'Südkorea', 'süd-korea': 'Südkorea', 'nord-korea': 'Nordkorea', burma: 'Myanmar', persien: 'Iran', 'elfenbeinküste': 'Côte d’Ivoire', 'vae': 'Vereinigte Arabische Emirate', dubai: 'Vereinigte Arabische Emirate', bali: 'Indonesien', mallorca: 'Spanien', kreta: 'Griechenland', 'türkiye': 'Türkei', turkei: 'Türkei' };
let world = null, worldLoading = null, view = null, lastTr = '';
function loadWorld() {
  if (window.WORLD) return Promise.resolve(window.WORLD);
  return worldLoading ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'vendor/world.js'; s.onload = () => ok(window.WORLD); s.onerror = () => no(new Error('Karte konnte nicht geladen werden.')); document.head.appendChild(s); });
}
const allCountries = () => [...world.countries, ...world.extra];
const byId = id => allCountries().find(c => c.id === id);
function findCountry(q) {
  q = q.trim().toLowerCase(); if (!q) return null; const a = ALIAS[q]; if (a) q = a.toLowerCase();
  const all = allCountries(); return all.find(c => c.n.toLowerCase() === q) || all.find(c => c.n.toLowerCase().startsWith(q)) || all.find(c => c.n.toLowerCase().includes(q)) || null;
}
P.findCountry = q => world ? findCountry(q) : null;
function trColors(T) { const c = T.color || ''; return `--tr-on:${c || 'var(--pill)'};--tr-onink:${c ? '#fff' : 'var(--pillink)'};--tr-off:color-mix(in srgb,var(--ink) 7%,var(--card));--tr-line:color-mix(in srgb,var(--ink) 28%,transparent)`; }
P.tabs.reisen = {
  mount(v) { loadWorld().then(w => { world = w; P.render(); }).catch(e => { v.innerHTML = `<p class="empty">${esc(e.message)}</p>`; }); },
  render(v) {
    if (!world) { v.innerHTML = '<p class="empty">Weltkarte lädt …</p>'; return; }
    if (v.contains(document.activeElement) && document.activeElement.matches('input')) return;
    const T = doc('travel', { items: [], color: '' }), on = new Map(T.items.map(i => [i.id, i]));
    const key = JSON.stringify(T); if (key === lastTr && v.querySelector('.map svg')) return; lastTr = key; // Karte nicht unnötig neu zeichnen
    const W = world.w, H = world.h; view ||= { x: 0, y: 0, w: W, h: H };
    const n = T.items.length, pct = Math.round(n / 195 * 1000) / 10;
    const items = T.items.slice().sort((a, b) => (b.y || 0) - (a.y || 0) || (byId(a.id)?.n || '').localeCompare(byId(b.id)?.n || ''));
    v.innerHTML = `<div class="tabhead"><h1>Reisen</h1></div>
    <div class="trtop" style="${trColors(T)}">
      <section class="card map"><svg id="wmap" viewBox="${view.x} ${view.y} ${view.w} ${view.h}" role="img" aria-label="Weltkarte, ${n} Länder besucht">
        <path class="sea" d="${world.sphere}"/><path class="grat" d="${world.grat}"/>
        ${world.countries.filter(c => c.d).map(c => `<path class="ct ${on.has(c.id) ? 'on' : ''}" data-cid="${esc(c.id)}" d="${c.d}"><title>${esc(c.n)}</title></path>`).join('')}
        ${world.countries.filter(c => c.dot).map(c => `<circle class="dot ${on.has(c.id) ? 'on' : ''}" data-cid="${esc(c.id)}" cx="${c.c[0]}" cy="${c.c[1]}" r="2.2"><title>${esc(c.n)}</title></circle>`).join('')}
        <g id="wlabels"></g></svg>
        <div class="mapctl"><button data-tr-zoom="1.6" aria-label="Hineinzoomen">+</button><button data-tr-zoom="0.625" aria-label="Herauszoomen">−</button><button data-tr-zoom="0" aria-label="Ganze Welt" style="font-size:13px">⤢</button></div>
        <div class="maptip" id="wtip"></div>
        <div class="legend2"><span><i style="background:var(--tr-off)"></i>noch nicht besucht</span><span><i style="background:var(--tr-on);border-color:var(--tr-on)"></i>besucht</span><span>Land antippen zum Markieren · ziehen zum Verschieben</span></div>
      </section>
      <div class="col">
        <section class="card"><div class="lbl" style="font-size:12px;color:var(--mute);font-weight:700">Besuchte Länder</div><div class="bigstat">${n}</div>
          <div class="ts">${pct.toString().replace('.', ',')} % der 195 Staaten der Welt</div><div class="trbar"><i style="width:${Math.min(100, n / 195 * 100)}%"></i></div>
          <form class="inl" id="tradd" autocomplete="off" style="margin-top:14px"><input name="c" list="trnames" placeholder="Land hinzufügen …" aria-label="Land hinzufügen"><button>+</button></form>
          <datalist id="trnames">${allCountries().filter(c => !on.has(c.id)).sort((a, b) => a.n.localeCompare(b.n)).map(c => `<option value="${esc(c.n)}">`).join('')}</datalist>
          <div class="err" id="trerr" role="alert"></div>
          <div class="mini" style="margin-top:4px"><span>Farbe für besuchte Länder</span></div>
          <div class="swatches">${TR_COLORS.map(([l, c]) => `<button data-tr-color="${c}" aria-pressed="${(T.color || '') === c}" aria-label="${l}" title="${l}" style="background:${c || 'var(--pill)'}"></button>`).join('')}</div></section>
        <section class="card trlist"><div class="ch"><h2>Meine Länder</h2><span class="count">${n}</span></div>
          <ul class="list">${items.length ? items.map(i => { const c = byId(i.id); return `<li class="it nt"><span class="tm" style="width:auto">${i.y || '–'}</span><div><div class="tt">${esc(c ? c.n : i.id)}</div>${i.note ? `<div class="ts">${esc(i.note)}</div>` : ''}</div><button class="more" data-tr-edit="${esc(i.id)}" aria-label="Bearbeiten">⋯</button></li>`; }).join('') : '<li class="empty">Noch keine Länder. Tippe ein Land auf der Karte an oder gib es oben ein.</li>'}</ul></section>
      </div></div>`;
    drawLabels(); wireMap();
  }
};
function drawLabels() {
  const g = $('#wlabels'); if (!g || !world) return;
  const T = doc('travel', { items: [] }), on = new Set(T.items.map(i => i.id)), z = world.w / view.w, fs = 9 / z;
  g.innerHTML = world.countries.filter(c => c.d && (c.a * z * z > 1400 || (on.has(c.id) && c.a * z * z > 120))).map(c => `<text class="mlbl ${on.has(c.id) ? 'on' : ''}" x="${c.c[0]}" y="${c.c[1] + fs / 3}" font-size="${fs.toFixed(2)}">${esc(c.n)}</text>`).join('');
}
function setView(nv) {
  const W = world.w, H = world.h; nv.w = Math.min(W, Math.max(W / 12, nv.w)); nv.h = nv.w * H / W;
  nv.x = Math.min(W - nv.w, Math.max(0, nv.x)); nv.y = Math.min(H - nv.h, Math.max(0, nv.y)); view = nv;
  const s = $('#wmap'); if (s) { s.setAttribute('viewBox', `${view.x} ${view.y} ${view.w} ${view.h}`); drawLabels(); }
}
function zoomAt(f, cx, cy) { const nw = view.w / f; setView({ x: cx - (cx - view.x) * (nw / view.w), y: cy - (cy - view.y) * (nw / view.w), w: nw }); }
function wireMap() {
  const s = $('#wmap'), tip = $('#wtip'); if (!s) return;
  const toSvg = (cx, cy) => { const r = s.getBoundingClientRect(); return [view.x + (cx - r.left) / r.width * view.w, view.y + (cy - r.top) / r.height * view.h]; };
  const ptrs = new Map(); let moved = 0, start = null, pinch = null, downCid = null;
  s.onpointerdown = e => { downCid = e.target.closest?.('[data-cid]')?.dataset.cid || null; s.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; start = { v: { ...view }, p: [e.clientX, e.clientY] };
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), v: { ...view }, c: toSvg((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) }; } };
  s.onpointermove = e => {
    const t = e.target.closest?.('[data-cid]'); const r = s.parentElement.getBoundingClientRect();
    if (t && !ptrs.size) { const c = byId(t.dataset.cid), T = doc('travel', { items: [] }), it = T.items.find(i => i.id === t.dataset.cid);
      tip.textContent = c.n + (it ? ` · besucht${it.y ? ' ' + it.y : ''}` : ''); tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top) + 'px'; tip.style.display = 'block'; }
    else if (!ptrs.size) tip.style.display = 'none';
    if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); view = { ...pinch.v }; zoomAt(d / pinch.d, pinch.c[0], pinch.c[1]); moved = 99; return; }
    const dx = e.clientX - start.p[0], dy = e.clientY - start.p[1]; moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
    if (moved > 4) { s.classList.add('drag'); tip.style.display = 'none'; const rr = s.getBoundingClientRect(); setView({ x: start.v.x - dx / rr.width * view.w, y: start.v.y - dy / rr.height * view.h, w: view.w }); }
  };
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; s.classList.remove('drag');
    if (e.type === 'pointerup' && moved <= 4 && !ptrs.size && downCid) countryDialog(downCid); };
  s.onpointerup = up; s.onpointercancel = up; s.onpointerleave = () => { if (!ptrs.size) tip.style.display = 'none'; };
  s.onwheel = e => { if (!(e.ctrlKey || e.metaKey) && view.w >= world.w) return; e.preventDefault(); const [x, y] = toSvg(e.clientX, e.clientY); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, x, y); };
  s.ondblclick = e => { const [x, y] = toSvg(e.clientX, e.clientY); zoomAt(2, x, y); };
}
function addCountry(id, y = '', note = '') {
  const T = doc('travel', { items: [], color: '' }); if (T.items.some(i => i.id === id)) return false;
  T.items.push({ id, y: y ? +y : null, note, added: P.keyOf(new Date()) }); put('travel', T); return true;
}
function countryDialog(id) {
  const c = byId(id), T = doc('travel', { items: [], color: '' }), it = T.items.find(i => i.id === id);
  P.openDlg(`<h3>${esc(c.n)}</h3>${it ? '' : '<p class="ts" style="margin-top:-8px">Als besucht markieren?</p>'}${P.fld('Jahr (optional)', 'y', it?.y || '', 'number', 'min="1900" max="2100" inputmode="numeric"')}${P.fld('Notiz (optional)', 'note', it?.note || '', 'text', 'maxlength="120" placeholder="z. B. Städtereise Tokio"')}`,
    v => { if (it) { it.y = v.y ? +v.y : null; it.note = v.note.trim(); put('travel', T); } else addCountry(id, v.y, v.note.trim()); },
    it && (() => { T.items = T.items.filter(i => i.id !== id); put('travel', T); }));
  const b = $('#f .btn.pri'); if (b) b.textContent = it ? 'Speichern' : 'Besucht ✓'; const d = $('#fdel'); if (d) d.textContent = 'Nicht besucht';
}
document.addEventListener('submit', e => {
  if (e.target.id !== 'tradd') return; e.preventDefault(); const q = e.target.c.value, c = findCountry(q), er = $('#trerr');
  if (!c) { er.textContent = `„${q}“ kenne ich nicht. Bitte ein Land aus der Liste wählen.`; return; }
  if (!addCountry(c.id)) { er.textContent = `${c.n} ist schon eingetragen.`; return; }
  e.target.c.value = ''; document.activeElement.blur(); P.render();
  const s = $('#wmap'); s?.querySelector(`[data-cid="${CSS.escape(c.id)}"]`)?.animate?.([{ opacity: .3 }, { opacity: 1 }], { duration: 500 });
});
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || !world) return; const D = b.dataset;
  if (D.trZoom != null) { const f = +D.trZoom; if (!f) setView({ x: 0, y: 0, w: world.w }); else zoomAt(f, view.x + view.w / 2, view.y + view.h / 2); }
  else if (D.trColor != null) { const T = doc('travel', { items: [], color: '' }); T.color = D.trColor; put('travel', T); P.render(); }
  else if (D.trEdit) countryDialog(D.trEdit);
});

/* ======================= Filme & Serien ======================= */
css(`
.mdbar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}
.mdbar .search{width:auto;flex:1 1 180px;margin:0}
.seg2{display:inline-flex;background:var(--card);border-radius:999px;padding:4px;gap:4px}
.seg2 button{padding:9px 18px;border-radius:999px;font-weight:700;font-size:14px;min-height:40px;color:var(--mute)}
.seg2 button[aria-pressed=true]{background:var(--pill);color:var(--pillink)}
.seg2 small{font-weight:600;opacity:.7;margin-left:4px}
.shelf{--wood:#a8703f;--woodd:#6e4322;border-radius:20px;padding:16px 14px 0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.025) 0 2px,transparent 2px 9px),linear-gradient(180deg,#4a2f1d 0%,#3a2416 100%);box-shadow:inset 0 0 0 10px var(--wood),inset 0 0 30px rgba(0,0,0,.25),0 18px 40px -24px rgba(0,0,0,.5);overflow:hidden}
.srow{display:flex;justify-content:flex-start;align-items:flex-end;gap:3px;min-height:196px;padding:0 8px;position:relative;flex-wrap:nowrap;overflow-x:auto;overflow-y:hidden;scrollbar-width:thin}
.plank{height:16px;margin:0 -14px 14px;background:linear-gradient(180deg,var(--wood),var(--woodd));box-shadow:0 6px 10px -4px rgba(0,0,0,.45)}
.sp{flex:none;position:relative;border-radius:3px 3px 2px 2px;color:#fff;writing-mode:vertical-rl;transform:rotate(180deg);display:flex;align-items:center;justify-content:space-between;padding:10px 0;font-weight:700;font-size:12.5px;letter-spacing:.02em;text-shadow:0 1px 1px rgba(0,0,0,.35);box-shadow:inset -3px 0 0 rgba(255,255,255,.18),inset 3px 0 0 rgba(0,0,0,.18),0 2px 3px rgba(0,0,0,.35);transition:transform .15s}
.sp:hover,.sp:focus-visible{transform:rotate(180deg) translateY(10px)}
.sp .t{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-height:100%;padding:0 2px}
.sp .y{font-size:10px;opacity:.85;font-weight:600}
.sp::before,.sp::after{content:"";position:absolute;left:0;right:0;height:7px;background:rgba(0,0,0,.18)}
.sp::before{top:12px}.sp::after{bottom:12px}
.sp.box{border-radius:4px;padding:12px 0}
.sp.box .t{font-size:13.5px}
.sp .badge{writing-mode:horizontal-tb;transform:rotate(180deg);font-size:9px;background:rgba(255,255,255,.9);color:#222;border-radius:4px;padding:1px 4px;text-shadow:none}
.sp.want{opacity:.55;filter:saturate(.6)}
.sp.want::after{background:repeating-linear-gradient(90deg,#fff 0 4px,transparent 4px 8px);opacity:.5}
.sp .seen{position:absolute;bottom:-6px;left:50%;width:8px;height:8px;border-radius:50%;background:#7CF2A0;box-shadow:0 0 0 2px rgba(0,0,0,.25);transform:translateX(-50%)}
.mdempty{color:#f3e3d0;padding:40px 10px 30px;text-align:center;font-weight:600;width:100%;writing-mode:horizontal-tb}
.mdsug{position:absolute;left:0;right:0;top:calc(100% + 6px);z-index:30;list-style:none;margin:0;padding:6px;background:var(--dlg,light-dark(#fff,#26282c));border-radius:16px;box-shadow:0 18px 40px -14px rgba(0,0,0,.4);max-height:min(60vh,420px);overflow:auto}
.mdsug li{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;padding:9px 12px;border-radius:10px;cursor:pointer}
.mdsug li[aria-selected=true],.mdsug li:hover{background:var(--soft)}
.mdsug b{font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.mdsug .yy{font-size:13px;font-weight:700;color:var(--mute)}
.mdsug small{grid-column:1/-1;font-size:12px;color:var(--mute);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.mdsug .hd{display:block;font-size:11px;font-weight:700;color:var(--mute);padding:6px 12px 2px;cursor:default}
.stars{display:flex;gap:4px}.stars button{font-size:24px;line-height:1;color:color-mix(in srgb,var(--ink) 25%,transparent);min-width:36px;min-height:36px}.stars button.on{color:#f2b632}
`);
const PAL = ['#1f3b5b', '#7a2e3a', '#2f5d4e', '#5b3f8c', '#b4532a', '#20647a', '#8a6d1f', '#3c3c46', '#9c3d6b', '#2d6a3e', '#6b3b24', '#304f8f', '#a33b3b', '#475b2b', '#5e2f63'];
const hash = s => { let h = 2166136261; for (const ch of s) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
let md = { kind: 'film', filter: 'alle', sort: 'az', q: '' };
const ST = { film: [['gesehen', 'Gesehen'], ['merken', 'Merkliste']], serie: [['gesehen', 'Durchgeschaut'], ['laufend', 'Schaue ich gerade'], ['merken', 'Merkliste']] };
P.tabs.medien = {
  render(v) {
    if (v.contains(document.activeElement) && document.activeElement.matches('input')) return;
    const M = doc('media', { items: [] }), films = M.items.filter(i => i.kind === 'film'), series = M.items.filter(i => i.kind === 'serie');
    let list = M.items.filter(i => i.kind === md.kind);
    if (md.filter !== 'alle') list = list.filter(i => i.st === md.filter);
    if (md.q) list = list.filter(i => (i.t + ' ' + (i.y || '')).toLowerCase().includes(md.q.toLowerCase()));
    list.sort(md.sort === 'az' ? (a, b) => a.t.localeCompare(b.t, 'de') : md.sort === 'jahr' ? (a, b) => (b.y || 0) - (a.y || 0) : (a, b) => (b.added || '').localeCompare(a.added || ''));
    const isS = md.kind === 'serie', perRow = Math.max(6, Math.floor(Math.min(1240, innerWidth - 60) / (isS ? 58 : 44)));
    const rows = []; for (let i = 0; i < Math.max(list.length, 1); i += perRow) rows.push(list.slice(i, i + perRow));
    while (rows.length < 2) rows.push([]);
    const spine = i => { const h = hash(i.t), col = PAL[h % PAL.length], col2 = PAL[(h >>> 5) % PAL.length], ht = (isS ? 168 : 150) + (h % 28), w = isS ? 50 + (h % 10) : 34 + (h % 10);
      return `<button class="sp ${isS ? 'box' : ''} ${i.st === 'merken' ? 'want' : ''}" data-md="${esc(i.id)}" style="height:${ht}px;width:${w}px;background:linear-gradient(90deg,${col},${col} 70%,${col2})" aria-label="${esc(i.t)}${i.y ? ', ' + i.y : ''}${i.st === 'merken' ? ', auf der Merkliste' : ''}">
        <span class="t">${esc(i.t)}</span><span class="y">${isS && i.sTot ? `<span class="badge">S${i.s || 0}/${i.sTot}</span>` : (i.y || '')}</span>${i.st === 'gesehen' ? '<span class="seen"></span>' : ''}</button>`; };
    v.innerHTML = `<div class="tabhead"><h1>Filme & Serien</h1></div>
    <div class="mdbar"><div class="seg2" role="tablist" aria-label="Regal"><button data-md-kind="film" aria-pressed="${!isS}">Filme<small>${films.length}</small></button><button data-md-kind="serie" aria-pressed="${isS}">Serien<small>${series.length}</small></button></div>
      <form class="inl" id="mdadd" autocomplete="off" style="margin:0;flex:2 1 260px;position:relative"><input name="t" placeholder="${isS ? 'Serie' : 'Film'} suchen oder eintippen …" aria-label="${isS ? 'Serie' : 'Film'} hinzufügen" maxlength="80" role="combobox" aria-autocomplete="list" aria-controls="mdsug" aria-expanded="false"><input name="y" placeholder="Jahr" inputmode="numeric" style="flex:0 0 76px" maxlength="4" aria-label="Jahr"><button>+</button>
        <ul id="mdsug" class="mdsug" role="listbox" hidden></ul></form></div>
    <div class="mdbar"><div class="pillbar">${[['alle', 'Alle'], ...ST[md.kind]].map(([k, l]) => `<button data-md-filter="${k}" aria-pressed="${md.filter === k}">${l}</button>`).join('')}</div>
      <input class="search" id="mdq" placeholder="Im Regal suchen …" value="${esc(md.q)}" aria-label="Im Regal suchen">
      <select id="mdsort" aria-label="Sortieren" style="font-size:15px;padding:9px 10px;border-radius:12px;border:1px solid var(--line);background:var(--card);color:var(--ink)"><option value="az" ${md.sort === 'az' ? 'selected' : ''}>A–Z</option><option value="neu" ${md.sort === 'neu' ? 'selected' : ''}>Zuletzt hinzugefügt</option><option value="jahr" ${md.sort === 'jahr' ? 'selected' : ''}>Erscheinungsjahr</option></select></div>
    <section class="shelf" aria-label="${isS ? 'Serienregal' : 'Filmregal'}">${rows.map((r, ri) => `<div class="srow">${r.map(spine).join('') || (ri === 0 ? `<div class="mdempty">${M.items.some(i => i.kind === md.kind) ? 'Nichts gefunden.' : `Dein ${isS ? 'Serien' : 'Film'}regal ist noch leer – trag oben deinen ersten Titel ein.`}</div>` : '')}</div><div class="plank"></div>`).join('')}</section>
    <p class="ts" style="margin:10px 4px">${isS ? 'Breite Boxen = Serien, die Plakette zeigt gesehene Staffeln.' : ''} Grüner Punkt = gesehen, blass = Merkliste. Titel antippen für Details.</p>
    <label class="ts" style="margin:0 4px 10px;display:flex;gap:8px;align-items:center;cursor:pointer"><input type="checkbox" id="mdwd" ${sugOn() ? 'checked' : ''} style="width:18px;height:18px;flex:none;margin:0"><span>Titel-Vorschläge aus Wikipedia – dabei wird nur der getippte Suchbegriff an Wikipedia/Wikidata gesendet, nichts aus deinem Planer.</span></label>`;
  }
};
function mediaDialog(item) {
  const M = doc('media', { items: [] }), it = M.items.find(i => i.id === item.id); let rating = it.r || 0;
  P.openDlg(`<h3>${esc(it.t)}</h3>${P.fld('Titel', 't', it.t, 'text', 'required maxlength="80"')}${P.fld('Jahr', 'y', it.y || '', 'number', 'min="1880" max="2100"')}
    <label class="fld">Regal<select name="kind"><option value="film" ${it.kind === 'film' ? 'selected' : ''}>Film</option><option value="serie" ${it.kind === 'serie' ? 'selected' : ''}>Serie</option></select></label>
    <label class="fld">Status<select name="st">${[...new Map([...ST.film, ...ST.serie]).entries()].map(([k, l]) => `<option value="${k}" ${it.st === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    ${it.kind === 'serie' ? `<div class="two" style="gap:8px">${P.fld('Staffeln gesehen', 's', it.s || 0, 'number', 'min="0" max="99"')}${P.fld('Staffeln insgesamt', 'sTot', it.sTot || '', 'number', 'min="0" max="99"')}</div>` : ''}
    <div class="fld">Bewertung<div class="stars" id="mdstars">${[1, 2, 3, 4, 5].map(n => `<button type="button" data-star="${n}" class="${n <= rating ? 'on' : ''}" aria-label="${n} Sterne">★</button>`).join('')}</div></div>
    ${P.fld('Notiz', 'note', it.note || '', 'text', 'maxlength="160" placeholder="z. B. mit Lara gesehen, Teil 2 anschauen"')}`,
    v => { if (!v.t.trim()) return false; Object.assign(it, { t: v.t.trim().slice(0, 80), y: v.y ? +v.y : null, kind: v.kind, st: v.st === 'laufend' && v.kind === 'film' ? 'gesehen' : v.st, r: rating, note: v.note.trim() });
      if (v.kind === 'serie') { it.s = +v.s || 0; it.sTot = +v.sTot || null; } md.kind = it.kind; put('media', M); },
    () => { M.items = M.items.filter(i => i.id !== it.id); put('media', M); });
  $('#mdstars').onclick = e => { const b = e.target.closest('[data-star]'); if (!b) return; const n = +b.dataset.star; rating = rating === n ? 0 : n; $('#mdstars').querySelectorAll('button').forEach((x, i) => x.classList.toggle('on', i < rating)); };
}
/* ---- Titel-Vorschläge: eigene Titel + Wikidata (nur der Suchbegriff wird gesendet) ---- */
const sugOn = () => { try { return localStorage.getItem('mp:wdsug') !== '0'; } catch (e) { return true; } };
const FILM_OK = /film/i, FILM_NO = /filmreihe|filmtrilogie|filmregisseur|filmschauspieler|filmproduzent|filmfestival|filmpreis|filmstudio|filmmusik|filmkomponist|filmkritiker|filmgenre|filmverleih|filmfigur|filmförder|filmhochschule|filmtheater|filmfranchise|folge|episode|staffel|soundtrack|filmografie|liste|konzert|album|\blied|\bsingle\b|\broman\b|\bbuch\b|comic\b|computerspiel|videospiel|brettspiel|\bspiel\b|musical\b(?!-)|serie\b/i;
const SER_OK = /serie|sitcom|dramedy|anime|miniserie|seifenoper|telenovela|fernsehshow|realityshow|zeichentrickserie/i, SER_NO = /folge|episode|staffel|episodenliste|buchreihe|filmreihe|comicserie|romanserie|romanreihe|spielserie|computerspiel|videospiel|figur|liste|teil \d|franchise|universum|album|single|lied/i;
const sugCache = new Map(); let sugAbort = null, sugTimer = null, sugItems = [], sugIdx = -1;
function classify(x, kind) {
  const d = x.description || '', l = x.label || ''; if (!l || l.includes('/')) return null;
  if (kind === 'film' ? !(FILM_OK.test(d) && !FILM_NO.test(d)) : !(SER_OK.test(d) && !SER_NO.test(d))) return null;
  const y = (d.match(/\b(18[89]\d|19\d\d|20\d\d)\b/) || [])[1];
  return { t: l, y: y ? +y : null, d: d.replace(/\s*\((18|19|20)\d\d([–-]((19|20)\d\d)?)?\)\s*$/, '') };
}
P.mdClassify = classify;
const WD_API = 'https://www.wikidata.org/w/api.php?format=json&origin=*&uselang=de&';
const WD_TYPES = { film: 'P31=Q11424|P31=Q202866|P31=Q93204|P31=Q24869|P31=Q506240', serie: 'P31=Q5398426|P31=Q1259759|P31=Q63952888|P31=Q526877|P31=Q117467246' };
let wdPauseUntil = 0; // Wikimedia begrenzt anonyme Anfragen (einige hundert pro Stunde); bei 429 kurz pausieren
async function wdGet(params, signal) {
  const r = await fetch(WD_API + params, { signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (r.status === 429) { wdPauseUntil = Date.now() + Math.min(300, +(r.headers.get('retry-after') || 60)) * 1000; throw Object.assign(new Error('busy'), { pause: true }); }
  const j = await r.json(); if (j.error) throw Object.assign(new Error(j.error.code || 'wikidata'), { pause: /busy|ratelimit/i.test(j.error.code || '') });
  return j;
}
const words = q => q.toLowerCase().split(/[\s\-–:,.!?']+/).filter(Boolean);
const cleanD = d => d.replace(/\s*\((18|19|20)\d\d([–-]((19|20)\d\d)?)?\)\s*$/, '');
async function wikidata(q, kind) {
  const key = kind + '|' + q.toLowerCase(); if (sugCache.has(key)) return sugCache.get(key);
  if (Date.now() < wdPauseUntil) throw Object.assign(new Error('busy'), { pause: true });
  sugAbort?.abort(); sugAbort = new AbortController(); const sig = sugAbort.signal;
  const qw = words(q), fits = l => { const lw = words(l); return qw.every(w => lw.some(x => x.startsWith(w))); };
  const seen = new Set(), out = [], push = c => { const k2 = (c.t + '|' + (c.y || '')).toLowerCase(); if (!seen.has(k2) && out.length < 8) { seen.add(k2); out.push(c); } };
  // 1) Titelsuche der deutschen Wikipedia: verzeiht Tippfehler („highschool musical“), beliebte Titel zuerst
  try {
    const r = await fetch('https://de.wikipedia.org/w/rest.php/v1/search/title?limit=20&q=' + encodeURIComponent(q), { signal: sig, credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (r.status === 429) { wdPauseUntil = Date.now() + Math.min(300, +(r.headers.get('retry-after') || 60)) * 1000; throw Object.assign(new Error('busy'), { pause: true }); }
    if (r.ok) for (const pg of (await r.json()).pages || []) {
      const c = classify({ label: String(pg.title || '').replace(/\s*\([^)]*\)$/, ''), description: pg.description || '' }, kind); if (c) push(c);
    }
  } catch (e) { if (e.name === 'AbortError' || e.pause) throw e; }
  if (out.length >= 3) { sugCache.set(key, out); return out; }
  // 2) zu wenig? Suche nur unter Filmen bzw. Serien bei Wikidata
  const b = await wdGet('action=query&generator=search&gsrnamespace=0&gsrlimit=15&prop=entityterms&wbetterms=label|description&wbetlanguage=de&gsrsearch=' +
    encodeURIComponent(qw.map(w => w + '*').join(' ') + ' haswbstatement:' + WD_TYPES[kind]), sig);
  const hits = Object.values(b.query?.pages || {}).sort((x, y) => x.index - y.index).map(pg => ({ l: pg.entityterms?.label?.[0], d: pg.entityterms?.description?.[0] || '' })).filter(h => h.l && !h.l.includes('/') && fits(h.l));
  hits.sort((x, y) => (y.l.toLowerCase().startsWith(q.toLowerCase()) ? 1 : 0) - (x.l.toLowerCase().startsWith(q.toLowerCase()) ? 1 : 0));
  for (const h of hits) { const y = (h.d.match(/\b(18[89]\d|19\d\d|20\d\d)\b/) || [])[1]; push({ t: h.l, y: y ? +y : null, d: cleanD(h.d) }); }
  sugCache.set(key, out); return out;
}
const item = (x, i) => `<li role="option" id="mds${i}" data-sug="${i}" aria-selected="false"><b>${esc(x.t)}</b><span class="yy">${x.y || ''}</span>${x.d ? `<small>${esc(x.d)}</small>` : x.own ? `<small>${x.kind === 'serie' ? 'Schon im Serienregal' : 'Schon im Filmregal'}</small>` : ''}</li>`;
function drawSug(local, remote, loading, note = '') {
  const ul = $('#mdsug'), inp = $('#mdadd input[name=t]'); if (!ul) return;
  sugItems = [...local.map(x => ({ ...x, own: true })), ...remote]; sugIdx = -1;
  if (!sugItems.length && !loading && !note) { ul.hidden = true; inp?.setAttribute('aria-expanded', 'false'); return; }
  ul.innerHTML = local.map((x, i) => item({ ...x, own: true }, i)).join('') + (remote.length && local.length ? '<li class="hd" role="presentation">Vorschläge</li>' : '') +
    remote.map((x, i) => item(x, i + local.length)).join('') + (loading ? '<li class="hd" role="presentation">Suche …</li>' : '') + (note ? `<li class="hd" role="presentation">${esc(note)}</li>` : '') +
    (!loading && !note && remote.length === 0 && local.length && $('#mdadd input[name=t]')?.value.trim().length >= 3 && sugOn() ? '<li class="hd" role="presentation">Keine weiteren Treffer – tipp weiter oder füg den Titel so hinzu.</li>' : '');
  ul.hidden = false; inp?.setAttribute('aria-expanded', 'true');
}
function hideSug() { const ul = $('#mdsug'); if (ul) ul.hidden = true; $('#mdadd input[name=t]')?.setAttribute('aria-expanded', 'false'); sugItems = []; sugIdx = -1; }
function suggest(q) {
  q = q.trim(); clearTimeout(sugTimer); if (q.length < 2) { hideSug(); return; }
  const remoteOk = q.length >= 3;
  const M = doc('media', { items: [] }), ql = q.toLowerCase();
  const local = M.items.filter(i => i.t.toLowerCase().includes(ql)).slice(0, 3).map(i => ({ t: i.t, y: i.y, kind: i.kind }));
  if (!sugOn() || !remoteOk) { drawSug(local, [], false); return; }
  drawSug(local, [], true);
  sugTimer = setTimeout(async () => { try { const r = await wikidata(q, md.kind); if ($('#mdadd input[name=t]')?.value.trim() === q) drawSug(local, r.filter(x => !local.some(l => l.t.toLowerCase() === x.t.toLowerCase() && (l.y || 0) === (x.y || 0))), false); }
    catch (e) { if (e.name !== 'AbortError' && $('#mdadd input[name=t]')?.value.trim() === q) drawSug(local, [], false, e.pause ? 'Wikipedia bremst gerade (zu viele Anfragen). Gleich wieder – eintippen geht trotzdem.' : 'Keine Verbindung zu Wikipedia – eintippen geht trotzdem.'); } }, 400);
}
function addTitle(t, y) {
  const M = doc('media', { items: [] }); t = t.trim(); if (!t) return false;
  if (M.items.some(i => i.kind === md.kind && i.t.toLowerCase() === t.toLowerCase() && (i.y || null) === (y || null))) return false;
  M.items.push({ id: uid(), t: t.slice(0, 80), y: y || null, kind: md.kind, st: 'gesehen', r: 0, added: new Date().toISOString() }); put('media', M); return true;
}
function pickSug(i) {
  const x = sugItems[i]; if (!x) return; hideSug(); const f = $('#mdadd');
  if (x.own) { f.t.value = ''; md.q = x.t; if (x.kind !== md.kind) md.kind = x.kind; document.activeElement?.blur(); P.render(); return; } // schon vorhanden: im Regal zeigen
  addTitle(x.t, x.y); f.t.value = ''; f.y.value = ''; document.activeElement?.blur(); P.render(); $('#mdadd input[name=t]')?.focus();
}
document.addEventListener('input', e => { if (e.target.matches?.('#mdadd input[name=t]')) suggest(e.target.value); });
document.addEventListener('keydown', e => {
  if (!e.target.matches?.('#mdadd input[name=t]') || !sugItems.length || $('#mdsug')?.hidden) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sugIdx = (sugIdx + (e.key === 'ArrowDown' ? 1 : -1) + sugItems.length) % sugItems.length;
    document.querySelectorAll('#mdsug [data-sug]').forEach(li => li.setAttribute('aria-selected', +li.dataset.sug === sugIdx)); e.target.setAttribute('aria-activedescendant', 'mds' + sugIdx); }
  else if (e.key === 'Enter' && sugIdx >= 0) { e.preventDefault(); pickSug(sugIdx); }
  else if (e.key === 'Escape') hideSug();
});
document.addEventListener('pointerdown', e => { const li = e.target.closest?.('#mdsug [data-sug]'); if (li) { e.preventDefault(); pickSug(+li.dataset.sug); } else if (!e.target.closest?.('#mdadd')) hideSug(); });
document.addEventListener('change', e => { if (e.target.id === 'mdwd') { try { localStorage.setItem('mp:wdsug', e.target.checked ? '1' : '0'); } catch (x) {} } });
document.addEventListener('submit', e => {
  if (e.target.id !== 'mdadd') return; e.preventDefault(); const f = e.target, t = f.t.value.trim(); if (!t) return; hideSug();
  const y = /^\d{4}$/.test(f.y.value.trim()) ? +f.y.value.trim() : null;
  if (!addTitle(t, y)) { f.t.select(); return; }
  f.t.value = ''; f.y.value = ''; document.activeElement.blur(); P.render(); $('#mdadd input')?.focus();
});
document.addEventListener('input', e => { if (e.target.id === 'mdq') { md.q = e.target.value; clearTimeout(md.qt); md.qt = setTimeout(() => { const pos = e.target.selectionStart; e.target.blur(); P.render(); const n = $('#mdq'); n?.focus(); n?.setSelectionRange(pos, pos); }, 200); } });
document.addEventListener('change', e => { if (e.target.id === 'mdsort') { md.sort = e.target.value; document.activeElement?.blur(); P.render(); } });
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
  if (D.mdKind) { md.kind = D.mdKind; md.filter = 'alle'; P.render(); }
  else if (D.mdFilter) { md.filter = D.mdFilter; P.render(); }
  else if (D.md) mediaDialog({ id: D.md });
});
}
