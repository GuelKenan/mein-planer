/* Farbschemata. Wird im <head> geladen, damit beim Start nichts aufblitzt.
   Jedes Schema setzt die gleichen CSS-Variablen, die der ganze Planer benutzt. */
window.Themes = (() => {
  const T = [
    // id, Name, Stimmung, dunkel?, Farben
    { id: 'klassisch', name: 'Klassisch', mood: 'Hell/Dunkel nach System', auto: true },
    { id: 'salbei', name: 'Salbei', mood: 'Entspannend', dark: false, bg: '#e6eee6', bg2: '#f4f8f1', card: 'rgba(255,255,255,.72)', ink: '#1d2a22', mute: '#6b7d70', soft: '#eef3ec', line: '#dbe5da', pill: '#3d6b51', pillink: '#ffffff', acc: '#d9895a', ok: '#3e9a62' },
    { id: 'lavendel', name: 'Lavendel', mood: 'Pastell', dark: false, bg: '#eee8f7', bg2: '#fbf7ff', card: 'rgba(255,255,255,.72)', ink: '#26203a', mute: '#7a7192', soft: '#f3eefa', line: '#e3dbef', pill: '#6a58b0', pillink: '#ffffff', acc: '#ec8fb3', ok: '#4fa77b' },
    { id: 'pfirsich', name: 'Pfirsich', mood: 'Pastell, warm', dark: false, bg: '#fbe9df', bg2: '#fff7f1', card: 'rgba(255,255,255,.74)', ink: '#3a241b', mute: '#8f6f62', soft: '#fdf1ea', line: '#f2ddd2', pill: '#b44d31', pillink: '#ffffff', acc: '#f0a45d', ok: '#4f9a6c' },
    { id: 'minze', name: 'Minze', mood: 'Pastell, frisch', dark: false, bg: '#e3f4ee', bg2: '#f5fcf9', card: 'rgba(255,255,255,.74)', ink: '#163029', mute: '#5f8077', soft: '#ecf8f3', line: '#d3ebe2', pill: '#21765f', pillink: '#ffffff', acc: '#f29a8a', ok: '#2a9a6b' },
    { id: 'ozean', name: 'Ozean', mood: 'Ruhig', dark: false, bg: '#e2eef4', bg2: '#f4f9fc', card: 'rgba(255,255,255,.74)', ink: '#14303d', mute: '#5c7a88', soft: '#ebf4f8', line: '#d2e3ec', pill: '#1f5f7a', pillink: '#ffffff', acc: '#36b3a8', ok: '#2f9a74' },
    { id: 'zuckerwatte', name: 'Zuckerwatte', mood: 'Pastell, verspielt', dark: false, bg: '#fde3f0', bg2: '#dff0ff', grad: true, card: 'rgba(255,255,255,.66)', ink: '#2f2236', mute: '#866f8f', soft: 'rgba(255,255,255,.55)', line: '#f0d9ea', pill: '#b8437a', pillink: '#ffffff', acc: '#6aa8f0', ok: '#43a77d' },
    { id: 'sonnenuntergang', name: 'Sonnenuntergang', mood: 'Modern, warm', dark: false, bg: '#ffe1cc', bg2: '#f6d2e6', grad: true, card: 'rgba(255,255,255,.64)', ink: '#3a1d24', mute: '#8c6068', soft: 'rgba(255,255,255,.5)', line: '#f2cfd3', pill: '#b23a5e', pillink: '#ffffff', acc: '#ff8a4c', ok: '#3f9a6a' },
    { id: 'latte', name: 'Latte', mood: 'Gemütlich', dark: false, bg: '#f1e9de', bg2: '#faf6f0', card: 'rgba(255,255,255,.7)', ink: '#2e2219', mute: '#86735f', soft: '#f6f0e8', line: '#e6dacb', pill: '#5a4232', pillink: '#fff8ef', acc: '#c98a4e', ok: '#5c9a5e' },
    { id: 'mitternacht', name: 'Mitternacht', mood: 'Dunkel, modern', dark: true, bg: '#0f1224', bg2: '#1b1840', card: 'rgba(32,35,64,.78)', ink: '#eef0ff', mute: '#9da2c7', soft: 'rgba(255,255,255,.06)', line: 'rgba(255,255,255,.08)', pill: '#8f7dff', pillink: '#0f1224', acc: '#ff9fb4', ok: '#5ad69b' },
    { id: 'wald', name: 'Waldnacht', mood: 'Dunkel, entspannend', dark: true, bg: '#0f1d18', bg2: '#16302a', card: 'rgba(26,48,40,.8)', ink: '#e8f3ec', mute: '#93ab9e', soft: 'rgba(255,255,255,.06)', line: 'rgba(255,255,255,.08)', pill: '#9fd6b2', pillink: '#0f1d18', acc: '#f2c27a', ok: '#7ad9a0' },
    { id: 'aurora', name: 'Aurora', mood: 'Dunkel, leuchtend', dark: true, bg: '#0b1020', bg2: '#0e2a33', grad: true, card: 'rgba(20,30,52,.72)', ink: '#e9fbff', mute: '#8fb0bd', soft: 'rgba(255,255,255,.06)', line: 'rgba(255,255,255,.08)', pill: '#4be3c1', pillink: '#062019', acc: '#c58cff', ok: '#4be3a0' },
    { id: 'neon', name: 'Neon', mood: 'Modern, kräftig', dark: true, bg: '#0d0d12', bg2: '#17171f', card: 'rgba(28,28,38,.82)', ink: '#f5f5f7', mute: '#9a9aab', soft: 'rgba(255,255,255,.06)', line: 'rgba(255,255,255,.08)', pill: '#c8ff3d', pillink: '#111111', acc: '#ff5fa2', ok: '#c8ff3d' }
  ];
  const css = T.filter(t => !t.auto).map(t => `:root[data-skin=${t.id}]{color-scheme:${t.dark ? 'dark' : 'light'};--bg:${t.bg};--card:${t.card};--line:${t.line};--ink:${t.ink};--mute:${t.mute};--soft:${t.soft};--pill:${t.pill};--pillink:${t.pillink};--ok:${t.ok};--acc:${t.acc};--warn:${t.dark ? '#ff9a7a' : '#b4532a'};--dlg:${t.dark ? `color-mix(in srgb,${t.bg} 55%,#2b2f45)` : `color-mix(in srgb,${t.bg} 22%,#ffffff)`};--bgimg:${t.grad ? `linear-gradient(160deg,${t.bg} 0%,${t.bg2} 100%)` : `radial-gradient(1200px 600px at 80% -10%,${t.bg2},transparent)`}}`).join('\n') +
    `\n:root[data-skin] body,:root[data-skin] #gate{background:var(--bgimg),var(--bg);background-attachment:fixed}
:root[data-skin] .card{border-color:color-mix(in srgb,var(--ink) 6%,transparent)}
:root[data-skin] .chart .b{fill:var(--pill)}`;
  const st = document.createElement('style'); st.id = 'theme-css'; st.textContent = css; document.head.appendChild(st);
  const get = () => { try { return localStorage.getItem('mp:skin') || 'klassisch'; } catch (e) { return 'klassisch'; } };
  function apply(id, save = true) {
    const t = T.find(x => x.id === id) || T[0];
    if (t.auto) document.documentElement.removeAttribute('data-skin'); else document.documentElement.dataset.skin = t.id;
    const tc = t.auto ? null : t.bg; document.querySelectorAll('meta[name=theme-color]').forEach(m => { if (tc) { m.dataset.orig ??= m.content; m.content = tc; } else if (m.dataset.orig) m.content = m.dataset.orig; });
    if (save) { try { localStorage.setItem('mp:skin', t.id); } catch (e) {} }
    return t.id;
  }
  apply(get(), false);
  return { list: T, apply, get current() { return get(); } };
})();
