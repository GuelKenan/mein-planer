/* Speicher für Mein Planer: Login per E-Mail (Supabase), alles Ende-zu-Ende verschlüsselt,
   lokale Kopie für den Offline-Betrieb, Warteschlange für Änderungen, Live-Updates zwischen Geräten. */
window.Backend = (() => {
  const CFG = window.PLANER_CONFIG || {};
  const ITER = 310000, $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const S = { sb: null, uid: null, email: '', key: null, cache: {}, ts: {}, pending: new Set(), timers: {}, last: 0, chan: null, onChange: () => {}, fetchedAt: 0, online: navigator.onLine };

  /* ---------- Krypto ---------- */
  const b64 = u8 => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function derive(pw, salt, iter = ITER) {
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function enc(obj, key = S.key) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj))));
    return { v: 1, iv: b64(iv), ct: b64(ct) };
  }
  async function dec(box, key = S.key) {
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct));
    return JSON.parse(new TextDecoder().decode(pt));
  }

  /* ---------- Lokaler Speicher (verschlüsselte Kopie + Schlüssel) ---------- */
  const lsk = k => `mp:${S.uid}:${k}`;
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(lsk(k))); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(lsk(k), JSON.stringify(v)); } catch (e) {} };
  const lsDel = k => { try { localStorage.removeItem(lsk(k)); } catch (e) {} };
  function idb() { return new Promise((ok, no) => { const r = indexedDB.open('mein-planer', 1); r.onupgradeneeded = () => r.result.createObjectStore('keys'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); }); }
  async function keyGet() { try { const db = await idb(); return await new Promise(ok => { const q = db.transaction('keys').objectStore('keys').get(S.uid); q.onsuccess = () => ok(q.result || null); q.onerror = () => ok(null); }); } catch (e) { return null; } }
  async function keyPut(k) { try { const db = await idb(); await new Promise(ok => { const t = db.transaction('keys', 'readwrite'); t.objectStore('keys').put(k, S.uid); t.oncomplete = ok; t.onerror = ok; }); } catch (e) {} }
  async function keyDel() { try { const db = await idb(); await new Promise(ok => { const t = db.transaction('keys', 'readwrite'); t.objectStore('keys').delete(S.uid); t.oncomplete = ok; t.onerror = ok; }); } catch (e) {} }

  /* ---------- Anmelde-Oberfläche ---------- */
  function gate(html) {
    let g = $('#gate'); if (!g) { g = document.createElement('div'); g.id = 'gate'; document.body.appendChild(g); }
    g.innerHTML = `<div class="gcard"><svg viewBox="0 0 120 120" aria-hidden="true" class="gstones"><path d="M18 96c0-12 18-20 42-20s42 8 42 20-18 16-42 16-42-4-42-16z" fill="#b9cbb0"/><path d="M28 74c0-10 14-16 32-16s32 6 32 16-14 14-32 14-32-4-32-14z" fill="#ecdcc6"/><path d="M36 52c0-9 11-14 24-14s24 5 24 14-11 12-24 12-24-3-24-12z" fill="#f1b48b"/><path d="M45 30c0-7 7-11 15-11s15 4 15 11-7 9-15 9-15-2-15-9z" fill="#f3e9df"/></svg>${html}</div>`;
    g.hidden = false; g.querySelector('input')?.focus(); return g;
  }
  const hideGate = () => { const g = $('#gate'); if (g) { g.hidden = true; g.innerHTML = ''; } };
  const err = t => { const e = $('#gerr'); if (e) e.textContent = t; };
  const busy = (f, on, label) => { const b = f.querySelector('button[type=submit],button:not([type])'); if (b) { b.disabled = on; if (label) b.textContent = label; } };

  function askEmail() {
    return new Promise(done => {
      const g = gate(`<h1>Mein Planer</h1><p class="gsub">Melde dich mit deiner E-Mail an. Du bekommst einen Anmelde-Link.</p>
        <form id="gform"><label class="fld">E-Mail<input type="email" name="email" autocomplete="email" required value="${esc(localStorage.getItem('mp:lastEmail') || '')}"></label><div class="err" id="gerr" role="alert"></div><button class="btn pri" style="width:100%">Link anfordern</button></form>`);
      g.querySelector('#gform').onsubmit = async e => { e.preventDefault(); const f = e.target, email = f.email.value.trim(); busy(f, true, 'Wird gesendet …'); err('');
        const { error } = await S.sb.auth.signInWithOtp({ email, options: { emailRedirectTo: location.origin + location.pathname, shouldCreateUser: true } });
        if (error) { busy(f, false, 'Link anfordern'); err(/rate|seconds|limit/i.test(error.message) ? 'Zu viele Versuche. Bitte in ein paar Minuten noch einmal.' : 'Senden fehlgeschlagen: ' + error.message); return; }
        try { localStorage.setItem('mp:lastEmail', email); } catch (x) {} done(askCode(email)); };
    });
  }
  function askCode(email) {
    return new Promise(done => {
      const g = gate(`<h1>E-Mail öffnen</h1><p class="gsub">Wir haben dir an <b>${esc(email)}</b> einen Anmelde-Link geschickt.</p>
        <ol class="gsub" style="padding-left:18px"><li>Im <b>Browser</b>: einfach auf den Link in der Mail tippen.</li><li>In der <b>installierten App</b> (iPhone-Homescreen): den Link in der Mail lange drücken → <b>Link kopieren</b> → hier einfügen.</li></ol>
        <form id="gform"><label class="fld">Link oder Code aus der E-Mail<input name="code" autocomplete="one-time-code" required placeholder="https://… oder 123456"></label><div class="err" id="gerr" role="alert"></div><button class="btn pri" style="width:100%">Anmelden</button></form><button class="lnk" id="gback" style="margin-top:12px">Andere E-Mail / neu senden</button>`);
      g.querySelector('#gback').onclick = () => done(askEmail());
      g.querySelector('#gform').onsubmit = async e => { e.preventDefault(); const f = e.target, v = f.code.value.trim(); busy(f, true, 'Prüfe …'); err('');
        let res;
        try {
          if (/^\d{6,10}$/.test(v)) res = await S.sb.auth.verifyOtp({ email, token: v, type: 'email' });
          else {
            const u = new URL(v), q = new URLSearchParams(u.search), h = new URLSearchParams(u.hash.slice(1));
            if (h.get('access_token') && h.get('refresh_token')) res = await S.sb.auth.setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token') });
            else if (q.get('token')) res = await S.sb.auth.verifyOtp({ token_hash: q.get('token'), type: q.get('type') === 'signup' ? 'signup' : 'email' });
            else if (q.get('token_hash')) res = await S.sb.auth.verifyOtp({ token_hash: q.get('token_hash'), type: q.get('type') || 'email' });
            else throw new Error('kein Token');
          }
        } catch (x) { res = { error: x }; }
        if (res?.error || !res?.data?.session) { busy(f, false, 'Anmelden'); err('Das hat nicht geklappt. Der Link ist nur einmal und kurz gültig – fordere bei Bedarf einen neuen an.'); return; }
        done(res.data.session); };
      const sub = S.sb.auth.onAuthStateChange((ev, session) => { if (session && ev === 'SIGNED_IN') { sub.data.subscription.unsubscribe(); done(session); } });
    });
  }
  function askPassword(meta) {
    return new Promise(done => {
      const isNew = !meta;
      const g = gate(`<h1>${isNew ? 'Planer-Passwort festlegen' : 'Planer entsperren'}</h1>
        <p class="gsub">${isNew ? 'Mit diesem Passwort werden <b>alle</b> deine Daten auf deinem Gerät verschlüsselt, bevor sie gespeichert werden. Niemand sonst kann sie lesen – auch Supabase nicht. <b>Vergisst du es, sind die Daten nicht wiederherstellbar.</b>' : 'Gib dein Planer-Passwort ein. Auf diesem Gerät musst du das nur einmal tun.'}</p>
        <form id="gform"><label class="fld">Planer-Passwort<input type="password" name="pw" autocomplete="${isNew ? 'new-password' : 'current-password'}" required minlength="${isNew ? 10 : 1}"></label>
        ${isNew ? '<label class="fld">Passwort wiederholen<input type="password" name="pw2" autocomplete="new-password" required minlength="10"></label><p class="gsub" style="margin:0 0 8px">Mindestens 10 Zeichen – am besten ein Satz, den nur du kennst.</p>' : ''}
        <div class="err" id="gerr" role="alert"></div><button class="btn pri" style="width:100%">${isNew ? 'Verschlüsselung einrichten' : 'Entsperren'}</button></form>
        <button class="lnk" id="gout" style="margin-top:12px">Abmelden</button>`);
      g.querySelector('#gout').onclick = () => signOut();
      g.querySelector('#gform').onsubmit = async e => { e.preventDefault(); const f = e.target, pw = f.pw.value; err('');
        if (isNew && pw.length < 10) return err('Bitte mindestens 10 Zeichen.');
        if (isNew && pw !== f.pw2.value) return err('Die Passwörter stimmen nicht überein.');
        busy(f, true, 'Einen Moment …');
        try {
          if (isNew) { const salt = crypto.getRandomValues(new Uint8Array(16)), key = await derive(pw, salt);
            const m = { v: 1, alg: 'AES-GCM-256/PBKDF2-SHA256', iter: ITER, salt: b64(salt), check: await enc({ ok: 'mein-planer' }, key) };
            f.pw.value = f.pw2.value = ''; done({ key, meta: m }); }
          else { const key = await derive(pw, unb64(meta.salt), meta.iter || ITER);
            try { const c = await dec(meta.check, key); if (c.ok !== 'mein-planer') throw 0; } catch (x) { busy(f, false, 'Entsperren'); f.pw.select(); return err('Falsches Passwort.'); }
            f.pw.value = ''; done({ key, meta }); }
        } catch (x) { busy(f, false, isNew ? 'Verschlüsselung einrichten' : 'Entsperren'); err('Fehler: ' + (x.message || x)); }
      };
    });
  }

  /* ---------- Server ---------- */
  async function fetchAll() {
    const rows = []; for (let from = 0; ; from += 1000) {
      const { data, error } = await S.sb.from('docs').select('id,box,ts').range(from, from + 999); if (error) throw error;
      rows.push(...data); if (data.length < 1000) break; }
    return rows;
  }
  async function absorb(rows) { // Server-Stände übernehmen, wenn neuer
    let changed = false;
    for (const r of rows) {
      if (r.id === 'meta') { lsSet('meta', r.box); continue; }
      if ((S.ts[r.id] || 0) >= r.ts && r.id in S.cache) continue;
      if (S.pending.has(r.id) && (S.ts[r.id] || 0) >= r.ts) continue;
      try { const v = await dec(r.box); S.cache[r.id] = v; S.ts[r.id] = r.ts; lsSet('b:' + r.id, { box: r.box, ts: r.ts }); changed = true; } catch (e) { console.warn('Dokument nicht lesbar', r.id); }
    }
    return changed;
  }
  async function refresh() {
    if (!S.key || !navigator.onLine) return;
    try { const ch = await absorb(await fetchAll()); S.fetchedAt = Date.now(); setStatus(''); if (ch) S.onChange(); }
    catch (e) { setStatus('offline'); }
  }
  function queue(id) { S.pending.add(id); lsSet('pending', [...S.pending]); }
  async function flush() {
    if (!navigator.onLine || !S.key) { setStatus(S.pending.size ? 'offline' : ''); return; }
    for (const id of [...S.pending]) {
      const loc = lsGet('b:' + id); if (!loc) { S.pending.delete(id); continue; }
      const { error } = await S.sb.rpc('put_doc', { p_id: id, p_box: loc.box, p_ts: loc.ts });
      if (error) { setStatus(/JWT|auth/i.test(error.message) ? 'auth' : 'offline'); return; }
      if (S.ts[id] === loc.ts) S.pending.delete(id);
    }
    lsSet('pending', [...S.pending]); setStatus('');
  }
  function setStatus(s) {
    const b = $('#banner'); if (!b) return;
    if (s === 'offline') { b.textContent = 'Offline: Änderungen werden gespeichert und automatisch hochgeladen, sobald du wieder online bist.'; b.classList.add('on'); }
    else if (s === 'auth') { b.textContent = 'Anmeldung abgelaufen. Bitte Seite neu laden und neu anmelden – deine Änderungen bleiben auf diesem Gerät erhalten.'; b.classList.add('on'); }
    else if (b.dataset.kind !== 'msg') b.classList.remove('on');
  }
  function live() {
    try {
      S.chan = S.sb.channel('docs-' + S.uid).on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'user_id=eq.' + S.uid },
        async p => { const r = p.new; if (!r || !r.id) return; if (await absorb([r])) S.onChange(); }).subscribe();
    } catch (e) {}
  }

  /* ---------- Öffentliche Schnittstelle ---------- */
  async function start(onChange) {
    S.onChange = onChange || S.onChange;
    if (!CFG.url || !CFG.key) { gate('<h1>Nicht eingerichtet</h1><p class="gsub">Es fehlt die Supabase-Konfiguration (js/config.js).</p>'); throw new Error('config'); }
    const factory = window.__sbFactory || ((u, k, o) => window.supabase.createClient(u, k, o));
    S.sb = factory(CFG.url, CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storageKey: 'mp-auth' } });
    let { data: { session } } = await S.sb.auth.getSession();
    if (!session) { if (!navigator.onLine) { gate('<h1>Offline</h1><p class="gsub">Für die erste Anmeldung auf diesem Gerät brauchst du Internet.</p>'); await new Promise(r => addEventListener('online', r, { once: true })); } session = await askEmail(); }
    S.uid = session.user.id; S.email = session.user.email || '';
    try { if (location.hash.includes('access_token')) history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    // Schlüssel: auf diesem Gerät gemerkt (nicht auslesbar) oder per Passwort
    let meta = lsGet('meta');
    if (navigator.onLine) { try { const { data } = await S.sb.from('docs').select('box').eq('id', 'meta').maybeSingle(); if (data?.box) { meta = data.box; lsSet('meta', meta); } } catch (e) {} }
    let key = await keyGet();
    if (key && meta) { try { const c = await dec(meta.check, key); if (c.ok !== 'mein-planer') key = null; } catch (e) { key = null; } } else key = null;
    if (!key) {
      if (!meta && !navigator.onLine) { gate('<h1>Offline</h1><p class="gsub">Bitte einmal mit Internet öffnen, um den Planer einzurichten.</p>'); await new Promise(r => addEventListener('online', r, { once: true })); }
      const r = await askPassword(meta); key = r.key;
      if (!meta) { const { error } = await S.sb.rpc('put_doc', { p_id: 'meta', p_box: r.meta, p_ts: Date.now() }); if (error) { gate(`<h1>Fehler</h1><p class="gsub">${esc(error.message)}</p>`); throw error; } meta = r.meta; lsSet('meta', meta); }
      await keyPut(key);
    }
    S.key = key; hideGate();
    // lokale Kopie laden (sofort nutzbar, auch offline), dann Server
    S.pending = new Set(lsGet('pending') || []);
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); const pre = `mp:${S.uid}:b:`; if (k && k.startsWith(pre)) { const id = k.slice(pre.length), loc = lsGet('b:' + id);
      try { S.cache[id] = await dec(loc.box); S.ts[id] = loc.ts; } catch (e) {} } }
    if (navigator.onLine) { try { await absorb(await fetchAll()); S.fetchedAt = Date.now(); } catch (e) { setStatus('offline'); } } else setStatus('offline');
    await flush(); live();
    addEventListener('online', () => { flush().then(refresh); });
    addEventListener('offline', () => setStatus('offline'));
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - S.fetchedAt > 30000) { flush().then(refresh); } });
    return { uid: S.uid, email: S.email };
  }
  function save(id, val) {
    const t = S.last = Math.max(Date.now(), S.last + 1); val._ts = t;
    S.cache[id] = val; S.ts[id] = t;
    clearTimeout(S.timers[id]);
    S.timers[id] = setTimeout(async () => { const v = S.cache[id], tt = S.ts[id]; const box = await enc(v); lsSet('b:' + id, { box, ts: tt }); queue(id); flush(); }, 250);
  }
  async function lock() { await keyDel(); location.reload(); }
  async function signOut() { await keyDel(); try { for (const k of Object.keys(localStorage)) if (k.startsWith('mp:' + S.uid + ':') || k === 'mp-auth') localStorage.removeItem(k); } catch (e) {} try { await S.sb.auth.signOut(); } catch (e) {} location.reload(); }
  async function backup() { // alle Zeilen verschlüsselt, wie das automatische Backup
    const rows = navigator.onLine ? await S.sb.from('docs').select('id,box,ts').then(r => r.data || []) : [];
    return JSON.stringify({ app: 'mein-planer', v: 1, exported: new Date().toISOString(), note: 'Verschlüsselt. Nur mit deinem Planer-Passwort lesbar.', rows }, null, 0);
  }
  async function restore(text) { // Sicherung einspielen (aus dem Planer oder dem automatischen Backup)
    const j = JSON.parse(text); const rows = Array.isArray(j) ? j : j.rows; if (!Array.isArray(rows)) throw new Error('Keine Sicherung erkannt.');
    const meta = rows.find(r => r.id === 'meta'); if (meta && meta.box?.salt !== lsGet('meta')?.salt) throw new Error('Diese Sicherung gehört zu einem anderen Planer-Passwort.');
    let n = 0; for (const r of rows) { if (r.id === 'meta' || !r.box?.ct) continue; try { await dec(r.box); } catch (e) { continue; }
      const t = Math.max(Date.now(), S.last + 1); S.last = t; lsSet('b:' + r.id, { box: r.box, ts: t }); queue(r.id); S.cache[r.id] = await dec(r.box); S.ts[r.id] = t; n++; }
    await flush(); return n;
  }
  return { start, save, cache: S.cache, lock, signOut, backup, restore, flush, refresh, get email() { return S.email; }, get pendingCount() { return S.pending.size; }, _S: S, _crypto: { enc, dec, derive } };
})();
