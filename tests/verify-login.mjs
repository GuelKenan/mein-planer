import { makeServer, device, assert, unlock } from './_h.mjs';
const srv = makeServer(); const { b, p, errs } = await device(srv, { login: false, setup: false });
await p.waitForSelector('#gate input[name=email]');
assert((await p.textContent('#gate')).includes('Login-Passwort'), 'Login-Schritt');
// Konto erstellen
await p.click('#gswitch'); await p.waitForSelector('#gate input[name=pw2]');
await p.fill('#gate input[name=email]', 'kenan@example.org');
await p.fill('#gate input[name=pw]', 'login passwort 123'); await p.fill('#gate input[name=pw2]', 'anders 1234567');
await p.click('#gate button.btn.pri'); assert((await p.textContent('#gerr')).includes('stimmen nicht'), 'Wiederholung geprüft');
await p.fill('#gate input[name=pw]', 'login passwort 123'); await p.fill('#gate input[name=pw2]', 'login passwort 123'); await p.click('#gate button.btn.pri');
await p.waitForFunction(() => document.querySelector('#gate h1')?.textContent.includes('Planer-Passwort'), null, { timeout: 15000 });
assert((await p.textContent('#gate')).includes('Planer-Passwort festlegen'), 'danach Planer-Passwort');
await unlock(p);
assert(srv.rows.has('meta') && !(await p.isVisible('#gate')), 'Planer offen');
// Abmelden, falsches Login-Passwort, richtiges Login-Passwort, dann Planer-Passwort
await p.evaluate(() => localStorage.setItem('fake-logged-out', '1')); await p.evaluate(() => Backend.signOut());
await p.waitForSelector('#gate input[name=email]', { timeout: 15000 });
assert(await p.inputValue('#gate input[name=email]') === 'kenan@example.org', 'E-Mail vorausgefüllt');
await p.fill('#gate input[name=pw]', 'falsch falsch'); await p.click('#gate button.btn.pri');
await p.waitForFunction(() => document.querySelector('#gerr')?.textContent.includes('falsch'));
await p.fill('#gate input[name=pw]', 'login passwort 123'); await p.click('#gate button.btn.pri');
await p.waitForFunction(() => document.querySelector('#gate h1')?.textContent.includes('entsperren'), null, { timeout: 15000 });
await unlock(p); assert(!(await p.isVisible('#gate')), 'wieder drin');
assert(errs.length === 0, 'JS-Fehler ' + errs); await b.close(); console.log('login verification passed');
