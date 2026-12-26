// Test-Hilfen: echter Chrome, Planer als Datei, Supabase wird im Testprozess nachgebaut
// (ein gemeinsamer "Server" für alle Geräte/Browser-Kontexte, inkl. Live-Updates).
import { createRequire } from 'module';
import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
const require = createRequire(process.env.PLAYWRIGHT_REQUIRE || '/opt/npm-tools/node_modules/');
const { chromium } = require('playwright');
const here = path.dirname(fileURLToPath(import.meta.url));
import http from 'http';
// kleiner Webserver für den Planer (wie GitHub Pages, aber lokal), damit sich Speicher & Co. wie im echten Browser verhalten
const root = path.resolve(here, '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.pdf': 'application/pdf', '.css': 'text/css' };
const server = http.createServer((req, res) => { const u = decodeURIComponent(new URL(req.url, 'http://x').pathname); const f = path.join(root, u.endsWith('/') ? u + 'index.html' : u);
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise(r => server.listen(0, '127.0.0.1', r)); server.unref();
export const URL_ = `http://127.0.0.1:${server.address().port}/index.html`;
export const FIX = f => path.join(here, 'fixtures', f);
export const PW = 'mein geheimer satz 42';
export const bytes = f => [...fs.readFileSync(f)];
export function assert(c, m) { if (!c) { console.error('FAIL: ' + m); process.exit(1); } }

// ---------- nachgebauter Server ----------
export function makeServer() {
  const rows = new Map(); const pages = new Set(); const log = [];
  const srv = {
    rows, log, delay: 20, echoDelay: 0, offline: new Set(),
    async op(page, name, a) {
      log.push(name);
      await new Promise(r => setTimeout(r, srv.delay));
      if (srv.offline.has(page.context())) return { error: { message: 'Failed to fetch' } };
      if (name === 'all') return { data: [...rows.values()].map(r => ({ id: r.id, box: r.box, ts: r.ts })) };
      if (name === 'meta') { const r = rows.get('meta'); return { data: r ? { box: r.box } : null }; }
      if (name === 'put') {
        const cur = rows.get(a.p_id); if (cur && cur.ts >= a.p_ts) return { data: null };
        const row = { id: a.p_id, box: a.p_box, ts: a.p_ts }; rows.set(a.p_id, row);
        // Live-Update an alle Geräte (auch das eigene, wie bei Supabase), optional verzögert
        setTimeout(() => { for (const pg of pages) pg.evaluate(r => window.__fakePush?.(r), row).catch(() => {}); }, srv.echoDelay);
        return { data: a.p_ts };
      }
      return { error: { message: 'unbekannt ' + name } };
    }
  };
  srv.attach = async ctx => {
    await ctx.exposeBinding('__fakeDb', (src, name, a) => { pages.add(src.page); return srv.op(src.page, name, a); });
    await ctx.addInitScript(() => {
      const sess = () => { try { return JSON.parse(localStorage.getItem('fake-session')); } catch (e) { return null; } };
      const listeners = [];
      window.__fakePush = r => listeners.forEach(f => f({ new: r }));
      window.__sbFactory = () => ({
        auth: {
          getSession: async () => ({ data: { session: sess() } }),
          signUp: async ({ email, password }) => { const u = JSON.parse(localStorage.getItem('fake-users') || '{}'); if (u[email]) return { data: {}, error: { message: 'User already registered' } };
            u[email] = password; localStorage.setItem('fake-users', JSON.stringify(u)); const s = { user: { id: 'u1', email } }; localStorage.setItem('fake-session', JSON.stringify(s)); return { data: { session: s }, error: null }; },
          signInWithPassword: async ({ email, password }) => { const u = JSON.parse(localStorage.getItem('fake-users') || '{}'); if (u[email] !== password) return { data: {}, error: { message: 'Invalid login credentials' } };
            const s = { user: { id: 'u1', email } }; localStorage.setItem('fake-session', JSON.stringify(s)); return { data: { session: s }, error: null }; },
          setSession: async ({ access_token }) => { if (access_token !== 'AT') return { data: {}, error: { message: 'bad' } }; const s = { user: { id: 'u1', email: 'kenan@example.org' } }; localStorage.setItem('fake-session', JSON.stringify(s)); return { data: { session: s }, error: null }; },
          verifyOtp: async ({ email, token, token_hash }) => {
            if (token !== '123456' && token_hash !== 'pkce_ok_hash') return { data: {}, error: { message: 'Token has expired or is invalid' } };
            const s = { user: { id: 'u1', email } }; localStorage.setItem('fake-session', JSON.stringify(s)); return { data: { session: s }, error: null };
          },
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
          signOut: async () => { localStorage.removeItem('fake-session'); return {}; }
        },
        from: () => {
          const q = { _meta: false, select() { return q; }, eq() { q._meta = true; return q; },
            maybeSingle: () => window.__fakeDb('meta'), range: () => window.__fakeDb('all'),
            then: (ok, no) => window.__fakeDb('all').then(ok, no) };
          return q;
        },
        rpc: (fn, a) => window.__fakeDb('put', a),
        channel: () => { const ch = { on: (_e, _f, cb) => { listeners.push(cb); return ch; }, subscribe: () => ch }; return ch; }
      });
    });
  };
  return srv;
}

// ---------- Gerät öffnen (eigener Browser-Kontext = eigenes Gerät) ----------
let browser = null;
export async function launch() { if (browser && browser.isConnected()) return browser; return browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); }
export async function device(srv, { w = 1440, h = 900, login = true, setup = true, pw = PW } = {}) {
  const b = await launch();
  const ctx = await b.newContext({ viewport: { width: w, height: h } });
  const p = await ctx.newPage(); const errs = [], reqs = [];
  p.on('pageerror', e => errs.push(String(e)));
  p.on('request', r => { const u = r.url(); if (!/^(file|data|blob):|^http:\/\/127\.0\.0\.1:/.test(u)) reqs.push({ url: u, method: r.method(), body: r.postData() }); });
  await p.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  await srv.attach(ctx);
  if (login) await ctx.addInitScript(() => { if (!localStorage.getItem('fake-session') && !localStorage.getItem('fake-logged-out')) localStorage.setItem('fake-session', JSON.stringify({ user: { id: 'u1', email: 'kenan@example.org' } })); });
  await p.goto(URL_);
  if (setup) await unlock(p, pw);
  return { b, ctx, p, errs, reqs };
}
export async function unlock(p, pw = PW) {
  await p.waitForSelector('#gate input[name=pw]', { timeout: 15000 });
  await p.fill('#gate input[name=pw]', pw);
  if (await p.$('#gate input[name=pw2]')) await p.fill('#gate input[name=pw2]', pw);
  await p.click('#gate button.btn.pri');
  await p.waitForFunction(() => window.__planer && window.__planer.S, null, { timeout: 20000 });
}
export async function reopen(p) { await p.reload(); await p.waitForFunction(() => window.__planer && window.__planer.S, null, { timeout: 20000 }); }
export async function settle(p, ms = 600) { await p.waitForTimeout(ms); await p.evaluate(() => Backend.flush()); await p.waitForTimeout(100); }
// Kompatibilität für ältere Tests: ein Gerät, eingerichtet
export async function open(w = 1440, h = 900) { const srv = makeServer(); const d = await device(srv, { w, h }); return { ...d, srv, b: { close: () => d.b.close() } }; }
