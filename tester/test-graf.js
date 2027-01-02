/* Gjæringsgrafen: eltingen er merket, og fullskjerm virker på telefon og PC.
   Kjør: python3 -m http.server 8123 (fra rota), så node test-graf.js */
const { chromium } = require('playwright');
const URL = process.env.FB_URL || 'http://localhost:8123/';
let feil = 0;
const ok = (navn, v, mer) => { if (!v) feil++; console.log((v ? '✓ ' : '✗ ') + navn + (v || mer == null ? '' : ' — ' + JSON.stringify(mer))); };

(async () => {
  const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  const jsFeil = []; p.on('pageerror', e => jsFeil.push(e.message));
  await p.addInitScript(() => { window.__FB_TEST_INGEN_PORT = true; });
  await p.goto(URL);
  const sett = o => p.evaluate(o => { Object.assign(__FB.S, { kjokkenOk: true, skjerm: 'tid' }, o); __FB.oppdater(); }, o);
  const lag = p.locator('#grafstor');

  for (const [navn, o] of [['uten forferment', { ff: false }], ['med biga', { ff: true, ffType: 'biga' }]]) {
    await sett(o);
    const g = await p.evaluate(() => {
      const svg = document.querySelector('#innhold .graf-flate svg'), e = svg.querySelector('.graf-elt');
      const x = +e.getAttribute('x'), w = +e.getAttribute('width');
      const plan = (() => { __FB.S.skjerm = 'prosess'; __FB.oppdater(); const t = [...document.querySelectorAll('.valgkort')].find(k => /Elt deigen/.test(k.textContent)).textContent.match(/\d\d:\d\d/)[0]; __FB.S.skjerm = 'tid'; __FB.oppdater(); return t; })();
      const hoyre = svg.viewBox.baseVal.width;
      return { x, w, hoyre, merke: (svg.textContent.match(/Elting (\d\d:\d\d)–\d\d:\d\d/) || [])[1], plan };
    });
    ok('eltingen er med ' + navn, g.w >= 4 && g.x >= 31.9 && g.x + g.w <= g.hoyre - 37.9, g);
    ok('klokkeslettet er det samme som i prosessen, ' + navn, g.merke && g.merke === g.plan, g);
  }

  const maal = () => p.evaluate(() => { const k = document.getElementById('grafstor').getBoundingClientRect(); return [k.left, k.top, k.width, k.height].map(Math.round); });
  await p.click('#innhold .graf-knapp');
  ok('fullskjerm dekker telefonen', String(await maal()) === '0,0,390,844', await maal());
  const flate = await p.locator('.gs-flate').boundingBox();
  const les = async andel => { await p.mouse.move(flate.x + flate.width / 2, flate.y + flate.height * andel); return p.locator('.gs-merke').textContent(); };
  const start = await les(0.02), slutt = await les(0.98);
  ok('avlesningen følger fingeren på langs', /Sett biga/.test(start) && /100 % gjæring/.test(slutt), [start, slutt]);
  await p.evaluate(() => history.back()); await p.waitForTimeout(100);
  ok('tilbakeknappen lukker, og appen står på samme skjerm', await lag.count() === 0 && await p.evaluate(() => __FB.S.skjerm) === 'tid');

  await p.click('#bunnStripe');
  await p.click('#regnskapArk .graf-flate');
  ok('åpnes fra deigregnskapet uten å lukke det', await lag.count() === 1 && await p.locator('#regnskapArk').count() === 1);
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);
  ok('Esc lukker bare grafen', await lag.count() === 0 && await p.locator('#regnskapArk').count() === 1);
  await p.keyboard.press('Escape'); await p.waitForTimeout(100);

  await p.setViewportSize({ width: 1440, height: 900 }); await p.waitForTimeout(80);
  await p.click('.sidefelt .graf-flate');
  const tall = () => p.locator('.gs-merke').textContent();
  await p.keyboard.press('ArrowRight'); const t1 = await tall();
  for (let i = 0; i < 10; i++) await p.keyboard.press('ArrowRight');
  ok('piltastene flytter tallene', /°C.*% gjæring/.test(t1) && await tall() !== t1, t1);
  ok('fullskjerm på PC', String(await maal()) === '0,0,1440,900' && await p.locator('.grafstor.snudd').count() === 0, await maal());
  await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(80);
  ok('tilpasser seg når skjermen snus', String(await maal()) === '0,0,844,390', await maal());
  const klippet = await p.evaluate(() => [...document.querySelectorAll('#grafstor svg text')].filter(t => { const k = t.getBoundingClientRect(); return k.left < 0 || k.right > innerWidth; }).map(t => t.textContent));
  ok('ingen tekst utenfor skjermen', !klippet.length, klippet);
  await p.click('.gs-lukk'); await p.waitForTimeout(100);
  ok('krysset lukker', await lag.count() === 0);
  ok('ingen JS-feil', !jsFeil.length, jsFeil);
  await b.close();
  console.log(feil ? feil + ' feil' : 'Alt grønt');
  process.exit(feil ? 1 : 0);
})();
