/* Kontrast på alle skjermer, telefon og PC: tekst minst 4,5:1, rammer på knapper
   og felt minst 3:1, dempet tekst minst 7:1. Måles i nettleseren, på flatene
   teksten faktisk står på. Kjør: http.server 8123 fra rota, så node test-kontrast.js. FB_TEMA=mork måler mørk visning. */
const { chromium } = require('playwright');
const URL = process.env.FB_URL || 'http://localhost:8123/';
const VISNINGER = ['brodet', 'deigen', 'forferment', 'autolyse', 'tid', 'prosess', 'logg', 'innst', 'oppslag'].map(i => [i, 'meny'])
  .concat(['mel', 'teknikk', 'steking', 'utstyr', 'ordliste'].map(o => ['oppslag', o]));

/* Kjøres i siden. */
function maal() {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const farge = s => { c.clearRect(0, 0, 1, 1); c.fillStyle = s; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (f, b) => [0, 1, 2].map(i => f[i] * f[3] + b[i] * (1 - f[3])).concat(1);
  const lys = k => { const f = k.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const kontrast = (a, b) => { const x = lys(a), y = lys(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const flate = e => { const lag = []; for (; e; e = e.parentElement) { const k = farge(getComputedStyle(e).backgroundColor); if (k[3] > 0) lag.push(k); if (k[3] === 1) break; } let u = [255, 255, 255, 1]; lag.reverse().forEach(l => { u = over(l, u); }); return u; };
  const dempet = getComputedStyle(document.documentElement).getPropertyValue('--color-neutral-600').trim();
  const dempetRgb = 'rgb(' + farge(dempet).slice(0, 3).join(', ') + ')';
  const ut = [];
  document.querySelectorAll('#telefon *').forEach(e => {
    const s = getComputedStyle(e), r = e.getBoundingClientRect();
    if (!r.width || s.visibility === 'hidden' || e.closest('[disabled]')) return;
    const svg = e.ownerSVGElement;
    if ([...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && !e.classList.contains('sep') && !(svg && /^Elting /.test(e.textContent))) {   // hvit tekst på eget felt i grafen
      const b = flate(svg ? svg.parentElement : e), f = svg ? s.fill : s.color, k = kontrast(over(farge(f), b), b);
      if (k < (f === dempetRgb ? 7 : 4.5)) ut.push('tekst ' + k.toFixed(1) + ' «' + e.textContent.trim().slice(0, 25) + '»');
    }
    if (/BUTTON|INPUT|SELECT|TEXTAREA/.test(e.tagName) && parseFloat(s.borderTopWidth) > 0 && s.borderTopStyle !== 'none') {
      const u = flate(e.parentElement), k = Math.max(kontrast(over(farge(s.borderTopColor), u), u), kontrast(flate(e), u));
      if (k < 3) ut.push('ramme ' + k.toFixed(1) + ' .' + e.className);
    }
  });
  return [...new Set(ut)];
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' });
  const p = await b.newPage({ colorScheme: process.env.FB_TEMA === 'mork' ? 'dark' : 'light' });
  await p.addInitScript(() => { window.__FB_TEST_INGEN_PORT = true; });
  await p.goto(URL);
  let feil = 0;
  for (const w of [390, 1440]) {
    await p.setViewportSize({ width: w, height: 900 });
    for (const [skjerm, oppslag] of VISNINGER) {
      await p.evaluate(([skjerm, oppslag]) => { Object.assign(__FB.S, { kjokkenOk: true, ff: true, ffType: 'biga', skjerm, oppslag, regnskapAapen: skjerm === 'tid' }); __FB.oppdater(); }, [skjerm, oppslag]);
      await p.waitForTimeout(250);
      const funn = await p.evaluate(maal);
      if (funn.length) feil++;
      console.log((funn.length ? '✗ ' : '✓ ') + w + ' px ' + skjerm + (oppslag === 'meny' ? '' : ' · ' + oppslag) + (funn.length ? '\n   ' + funn.join('\n   ') : ''));
    }
  }
  await b.close();
  console.log(feil ? feil + ' feil' : 'Alt grønt');
  process.exit(feil ? 1 : 0);
})();
