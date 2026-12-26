// Offline weiterarbeiten, nach dem Neuladen offline öffnen, später automatisch hochladen
import { makeServer, device, assert, reopen, settle } from './_h.mjs';
const srv = makeServer(); const { b, ctx, p, errs } = await device(srv);
// Offline-Speicher (Service Worker) muss bereit sein – wie nach dem ersten Besuch im echten Browser
await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(async () => (await caches.keys()).length > 0 && (await (await caches.open((await caches.keys())[0])).keys()).length > 15, null, { timeout: 20000 });
await p.click('[data-water="2"]'); await settle(p);
await ctx.setOffline(true); srv.offline.add(ctx);
await p.click('[data-water="4"]'); await p.click('#addPlan'); await p.fill('input[name=title]', 'Offline-Eintrag'); await p.click('#f .btn.pri'); await p.waitForTimeout(700);
assert((await p.textContent('#banner')).includes('Offline'), 'Offline-Hinweis');
const k = await p.evaluate(() => window.__planer.sel);
const before = await p.evaluate(b => Backend._crypto.dec(b), srv.rows.get('d' + k).box);
assert(before.water === 2, 'Server hat noch alten Stand');
await reopen(p); // offline neu laden: aus lokaler Kopie
assert((await p.textContent('#waterTxt')).startsWith('4 von') && (await p.textContent('#planList')).includes('Offline-Eintrag'), 'offline geöffnet mit lokalen Änderungen');
await ctx.setOffline(false); srv.offline.delete(ctx); await p.evaluate(() => dispatchEvent(new Event('online'))); await p.waitForTimeout(800);
const after = await p.evaluate(b => Backend._crypto.dec(b), srv.rows.get('d' + k).box);
assert(after.water === 4 && after.plan.some(x => x.title === 'Offline-Eintrag'), 'nach Online automatisch hochgeladen');
assert(await p.evaluate(() => Backend.pendingCount) === 0, 'Warteschlange leer');
assert(errs.length === 0, 'JS-Fehler ' + errs); await b.close(); console.log('offline verification passed');
