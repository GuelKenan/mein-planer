import { open, assert } from './_h.mjs';
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const { b, p, errs } = await open(w, h);
  const sw = await p.evaluate(() => document.documentElement.scrollWidth);
  assert(sw <= w, `horizontal scroll bei ${w}: ${sw}`);
  for (const t of ['Finanzen', 'Regeln']) { await p.click(`nav.tabs button:has-text("${t}")`); assert(await p.getAttribute(`nav.tabs button:has-text("${t}")`, 'aria-selected') === 'true', 'Tab erreichbar ' + t); }
  await p.click('nav.tabs button:has-text("Heute")');
  await p.screenshot({ path: `/home/claude/planer/tests/shot-${w}.png`, fullPage: true });
  assert(errs.length === 0, 'JS-Fehler ' + errs); await b.close();
}
console.log('responsive verification passed');
