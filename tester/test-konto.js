/* Kontobildet, menyen bak det og innstillingene, på telefon og PC. Kjør: http.server 8123 fra rota, så denne. */
const { chromium } = require('playwright');
let feil = 0;
const ok = (n, s, e) => { console.log((s ? '  ✓ ' : '  ✗ ') + n + (e !== undefined && !s ? ' — ' + JSON.stringify(e) : '')); if (!s) feil++; };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' });
  for (const [navn, viewport] of [['telefon', { width: 390, height: 844 }], ['smal telefon', { width: 320, height: 640 }], ['PC', { width: 1440, height: 900 }], ['liten PC', { width: 960, height: 600 }]]) {
    console.log('— ' + navn + ' —');
    const p = await b.newPage({ viewport }), js = [];
    p.on('pageerror', e => js.push(String(e)));
    await p.addInitScript(() => {
      window.__FB_TEST_INGEN_PORT = true; window._laas = 0;
      Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: async () => { window._laas++; const e = new EventTarget(); e.release = async () => { window._laas--; e.dispatchEvent(new Event('release')); }; return e; } } });
    });
    await p.goto(process.env.FB_URL || 'http://localhost:8123/');
    const plasser = await p.evaluate(() => ['brodet', 'deigen', 'tid', 'prosess', 'oppslag', 'logg', 'innst'].map(i => {
      __FB.S.skjerm = i; __FB.oppdater();
      const r = document.getElementById('kontoknapp').getBoundingClientRect();
      return [Math.round(innerWidth - r.right), Math.round(r.top), r.width, r.height].join();
    }));
    ok('kontobildet står på samme sted på alle skjermer', new Set(plasser).size === 1, plasser);
    if (viewport.width < 960) ok('trykkflaten er 44 px, øverst til høyre', /,44,44$/.test(plasser[0]) && +plasser[0].split(',')[0] < 40, plasser[0]);
    else ok('trykkflaten er 44 px, nederst i menyen til venstre', /,44,44$/.test(plasser[0]) && viewport.width - plasser[0].split(',')[0] < 224 && viewport.height - plasser[0].split(',')[1] < 80, plasser[0]);
    await p.evaluate(() => { __FB.S.skjerm = 'deigen'; __FB.oppdater(); });
    await p.click('#kontoknapp');
    const m = await p.evaluate(() => { const r = document.querySelector('.km-panel').getBoundingClientRect(); return { v: r.left, h: innerWidth - r.right, b: innerHeight - r.bottom, rader: [...document.querySelectorAll('.km-rad')].map(e => e.innerText) }; });
    ok('menyen er innenfor skjermen', m.v >= 0 && m.h >= 0 && m.b >= 0, m);
    ok('bakelogg, innstillinger og personvern', m.rader.join() === 'Bakelogg,Innstillinger,Personvern,Vilkår', m.rader);
    await p.keyboard.press('Escape');
    ok('Esc lukker, og fokus er tilbake på bildet', await p.locator('#kontomeny').count() === 0 && await p.evaluate(() => document.activeElement.id === 'kontoknapp'));
    await p.click('#kontoknapp'); await p.mouse.click(5, viewport.height - 5);
    ok('trykk utenfor lukker, og treffer ingenting annet', await p.locator('#kontomeny').count() === 0 && await p.evaluate(() => __FB.S.skjerm === 'deigen'));
    await p.click('#kontoknapp'); await p.click('.km-rad:has-text("Innstillinger")');
    const bryter = p.locator('[role=switch]');
    ok('«Hold skjermen på» er av fra start', await bryter.getAttribute('aria-checked') === 'false' && await p.evaluate(() => window._laas) === 0);
    await bryter.click(); await p.waitForTimeout(100);
    ok('slått på holdes skjermen på', await bryter.getAttribute('aria-checked') === 'true' && await p.evaluate(() => window._laas) === 1);
    await p.click('.topp-tilbake'); await p.waitForTimeout(100);
    ok('også på de andre skjermene, og pila går tilbake', await p.evaluate(() => __FB.S.skjerm === 'deigen' && window._laas === 1));
    await p.reload(); await p.waitForTimeout(200);
    ok('valget huskes', await p.evaluate(() => window._laas) === 1);
    await p.click('#kontoknapp'); await p.click('.km-rad:has-text("Innstillinger")'); await bryter.click(); await p.waitForTimeout(100);
    ok('slått av slippes den', await p.evaluate(() => window._laas) === 0);
    await p.evaluate(() => { navigator.wakeLock.request = async () => { throw new Error('nei'); }; });
    await bryter.click(); await p.waitForTimeout(100);
    ok('sier fra når enheten nekter', await p.locator('text=Enheten tillot det ikke').count() === 1);
    await p.click('#kontoknapp'); await p.goBack(); 
    ok('tilbake lukker menyen først', await p.locator('#kontomeny').count() === 0 && await p.evaluate(() => __FB.S.skjerm === 'innst'));
    ok('ingen JS-feil', !js.length, js);
    await p.close();
  }
  await b.close();
  console.log(feil ? feil + ' feil' : 'Alt grønt'); process.exit(feil ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
