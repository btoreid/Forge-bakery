/* Appvelgeren: knappen med ni prikker vises bare for den som har mer enn én app, og toppen får plass.
   Kjør først  npm run emulator  i verktoy/ og http.server 8123 fra rota, så denne. */
const { chromium } = require('playwright');
const fs = require('fs'), B = process.env.FB_URL || 'http://localhost:8123/', PRO = 'demo-forge-bakery', R = Date.now().toString(36);
const EIER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
let feil = 0;
const ok = (n, s, e) => { console.log((s ? '  ✓ ' : '  ✗ ') + n + (e !== undefined && !s ? ' — ' + JSON.stringify(e) : '')); if (!s) feil++; };
const IKON = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"><rect width="8" height="8" rx="1.6" fill="#F9A800"/></svg>').toString('base64');
const KATALOG = process.env.KATALOG ? fs.readFileSync(process.env.KATALOG, 'utf8') : JSON.stringify(['gavelista', 'bakery', 'fradrag', 'reise', 'games'].map(id => ({ id, navn: 'Forge ' + id[0].toUpperCase() + id.slice(1), url: 'https://' + id + '.forgeas.no/', ikon: IKON })));
const rad = (id, apper, admin) => fetch('http://127.0.0.1:8080/v1/projects/' + PRO + '/databases/(default)/documents/tilgang/' + id + '@test.no', { method: 'PATCH', headers: EIER, body: JSON.stringify({ fields: { admin: { booleanValue: !!admin }, navn: { stringValue: 'V' }, lagt: { integerValue: '1' }, apper: { stringValue: apper } } }) });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' }), js = [];
  const inne = async (id, mer) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', ...mer });
    await c.addInitScript(() => { window.__FB_EMULATOR = true; });
    await c.route('https://forgeas.no/apper.json', r => r.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: KATALOG }));
    const p = await c.newPage(); p.setDefaultTimeout(10000); p.on('pageerror', e => js.push(String(e)));
    await p.goto(B); await p.waitForSelector('.port'); await p.evaluate(a => Sky._testInnlogging(...a), [id, id + '@test.no', 'Vera']);
    await p.waitForSelector('.oppsett-valg, #bunnmeny > button');
    for (const v of ['3', 'For hånd', 'Bakestein', 'Avlang kurv']) if (await p.locator('.oppsett-valg').count()) await p.click('.oppsett-valg button:text-is("' + v + '")');
    if (await p.locator('button:has-text("Lag oppskriften min")').count()) await p.click('button:has-text("Lag oppskriften min")');
    await p.waitForSelector('#kontoknapp'); return p;
  };
  const plass = p => p.evaluate(() => { const l = [innerWidth < 960 ? '.topp-rad h1' : '.bunnmeny', '#temaknapp', '.f-apper', '#kontoknapp'].map(s => document.querySelector(s)).filter(Boolean).map(e => e.getBoundingClientRect()); return document.documentElement.scrollWidth <= innerWidth && l.slice(1).every((r, i) => r.width >= 44 && r.right <= innerWidth && (!i || r.left >= l[i].right - 1) && (innerWidth < 960 || r.right <= l[0].right && r.bottom <= innerHeight)) ? '' : l.map(r => [Math.round(r.left), Math.round(r.right)]).join(' '); });
  await rad('en' + R, ''); let p = await inne('en' + R); await p.waitForTimeout(500); ok('med én app vises ikke knappen', await p.isHidden('.f-apper'));
  await rad('en' + R, 'bakery,games'); await p.reload(); ok('knappen kommer neste gang appen åpnes når man får en app til', await p.waitForSelector('.f-apper', { state: 'visible' }).then(() => true, () => false));
  await p.click('.f-apper'); ok('bare egne apper', (await p.locator('.f-velger li a').allInnerTexts()).join() === 'Forge Bakery,Forge Games');
  await p.click('#kontoknapp'); ok('bare én meny er åpen om gangen', !await p.locator('.f-velger').count() && await p.locator('.km-panel').count() === 1); ok('«Flere apper» er borte fra menyen', !/Flere apper/.test(await p.innerText('.km-panel')));
  await p.keyboard.press('Escape'); await p.click('.f-apper'); await p.keyboard.press('Escape'); ok('Esc lukker', !await p.locator('.f-velger').count()); await p.context().close();
  await rad('sjef' + R, '', true);
  for (const [n, mer] of [['tlf-lys', { colorScheme: 'light' }], ['tlf-mork', { colorScheme: 'dark' }], ['smal', { viewport: { width: 320, height: 640 } }], ['pc', { viewport: { width: 1440, height: 900 } }]]) {
    p = await inne('sjef' + R, { deviceScaleFactor: process.env.KATALOG ? 2 : 1, ...mer }); await p.waitForSelector('.f-apper', { state: 'visible' });
    const f = await p.evaluate(() => ['brodet', 'deigen', 'tid', 'prosess', 'logg', 'innst'].map(i => { __FB.S.skjerm = i; __FB.oppdater(); return i; }).length) && await plass(p); ok('toppen får plass: ' + n, !f, f);
    await p.evaluate(() => { __FB.S.skjerm = 'deigen'; __FB.oppdater(); }); const f2 = await plass(p); ok('også med lang tittel: ' + n, !f2, f2);
    await p.click('.f-apper'); ok('den som styrer appene, ser alle: ' + n, await p.locator('.f-velger li').count() === 5); await p.waitForTimeout(300); if (process.env.UT) await p.screenshot({ path: process.env.UT + '/velger-' + n + '.png' }); await p.context().close();
  }
  ok('ingen JS-feil', !js.length, js);
  await b.close(); console.log(feil ? feil + ' feil' : 'Alt grønt'); process.exit(feil ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
