import { FIX } from './_h.mjs';
export async function setup(p) {
  await p.click('nav.tabs button:has-text("Finanzen")');
  await p.waitForSelector('#finfile', { state: 'attached', timeout: 20000 });
}
export async function importPdf(p, f = 'synth-dkb-giro.pdf') {
  await p.setInputFiles('#finfile', FIX(f)); await p.waitForSelector('#f .btn.pri', { timeout: 20000 });
  const txt = await p.textContent('#dlg'); await p.click('#f .btn.pri'); await p.waitForTimeout(400); return txt;
}
