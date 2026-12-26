import { makeServer, device, assert, unlock } from './_h.mjs';
const srv = makeServer(); const { b, p, errs } = await device(srv, { login: false, setup: false });
await p.waitForSelector('#gate input[name=email]');
assert((await p.textContent('#gate')).includes('Link anfordern'), 'E-Mail-Schritt');
await p.fill('#gate input[name=email]', 'kenan@example.org'); await p.click('#gate button.btn.pri');
await p.waitForSelector('#gate input[name=code]');
await p.fill('#gate input[name=code]', 'https://lmlflhdkxfgyysigssjb.supabase.co/auth/v1/verify?token=falsch&type=magiclink&redirect_to=x'); await p.click('#gate button.btn.pri');
await p.waitForFunction(() => document.querySelector('#gerr')?.textContent.includes('nicht geklappt'));
await p.fill('#gate input[name=code]', 'hallo'); await p.click('#gate button.btn.pri');
await p.waitForFunction(() => document.querySelector('#gerr')?.textContent.includes('nicht geklappt'));
// kopierter Link aus der Mail (wie in der iPhone-App)
await p.fill('#gate input[name=code]', 'https://lmlflhdkxfgyysigssjb.supabase.co/auth/v1/verify?token=pkce_ok_hash&type=magiclink&redirect_to=https://guelkenan.github.io/mein-planer/'); await p.click('#gate button.btn.pri');
await p.waitForSelector('#gate input[name=pw2]', { timeout: 15000 });
// zu kurz / ungleich
await p.fill('#gate input[name=pw]', 'kurz'); await p.fill('#gate input[name=pw2]', 'kurz');
await p.evaluate(() => document.querySelectorAll('#gate input').forEach(i => i.removeAttribute('minlength'))); await p.click('#gate button.btn.pri');
assert((await p.textContent('#gerr')).includes('10 Zeichen'), 'Mindestlänge');
await p.fill('#gate input[name=pw]', 'mein geheimer satz 42'); await p.fill('#gate input[name=pw2]', 'anderer satz 4242'); await p.click('#gate button.btn.pri');
assert((await p.textContent('#gerr')).includes('stimmen nicht'), 'Wiederholung');
await unlock(p);
assert(srv.rows.has('meta'), 'Meta auf dem Server');
assert(!(await p.isVisible('#gate')), 'Planer offen');
// Abmelden: zurück zum E-Mail-Schritt, lokale Daten weg
await p.evaluate(() => localStorage.setItem('fake-logged-out', '1'));
await p.evaluate(() => Backend.signOut()); await p.waitForSelector('#gate input[name=email]', { timeout: 15000 });
assert(await p.evaluate(() => !Object.keys(localStorage).some(k => k.startsWith('mp:u1:'))), 'lokale Kopie gelöscht');
assert(errs.length === 0, 'JS-Fehler ' + errs); await b.close(); console.log('login verification passed');
