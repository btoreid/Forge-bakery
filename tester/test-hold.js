/* Det som sletter noe, skal ikke skje ved et klikk eller et dobbeltklikk, bare når knappen holdes inne.
   Kjør: python3 -m http.server 8123 (fra rota), så node test-hold.js */
const { chromium } = require('playwright');
let feil = 0;
const ok = (n, s, e) => { console.log((s ? '  ✓ ' : '  ✗ ') + n + (e !== undefined && !s ? ' — ' + JSON.stringify(e) : '')); if (!s) feil++; };
const PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC';
(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {}), js = [];
  for (const [navn, mer] of [['PC', { viewport: { width: 1440, height: 900 } }], ['telefon', { viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true }]]) {
    console.log('— ' + navn + ' —');
    const c = await b.newContext({ serviceWorkers: 'block', ...mer }), p = await c.newPage();
    p.setDefaultTimeout(8000); p.on('pageerror', e => js.push(String(e)));
    await p.addInitScript(() => { window.__FB_TEST_INGEN_PORT = true; });
    await p.goto(process.env.FB_URL || 'http://localhost:8123/');
    const post = id => ({ id, laget: +id.slice(1), endret: 1, navn: 'Bak ' + id.slice(-1), kar: 7, dato: '1.1.2027', grov: '0', hyd: '70', loft: 80, dose: '1', bilder: [{ id: 'x1', data: PX }, { id: 'x2', data: PX }], konto: null });
    const sett = s => p.evaluate(s => { Object.assign(__FB.S, s); __FB.oppdater(); }, s);
    const antall = () => p.evaluate(() => __FB.S.loggListe.length), bilder = () => p.evaluate(() => __FB.S.loggListe[0].bilder.length);
    await sett({ kjokkenOk: true, skjerm: 'logg', loggListe: [post('b1000000000001'), post('b1000000000002')], lgSlett: 'b1000000000001' });
    const slett = p.locator('button:has-text("Slett baket")');
    await slett.click(); await slett.dblclick();
    ok('klikk og dobbeltklikk sletter ikke baket', await antall() === 2);
    ok('og det står hva man skal gjøre', await p.waitForSelector('.f-holdtips:has-text("Hold knappen inne")').then(() => true, () => false));
    await slett.click({ delay: 500 }); ok('et kort hold sletter heller ikke', await antall() === 2);
    /* En opptegning midt i holdet, som når en annen enhet har lagret noe. */
    const k = await slett.boundingBox(); await p.mouse.move(k.x + k.width / 2, k.y + k.height / 2); await p.mouse.down(); await p.waitForTimeout(400);
    await p.evaluate(() => { __FB.S.loggListe[1].notat = 'nytt'; __FB.oppdater(); }); await p.waitForTimeout(1100); await p.mouse.up(); await p.waitForTimeout(400);
    ok('holdt inne slettes det, også om noe nytt kommer imens', await antall() === 1);
    ok('og skjermen er tegnet på nytt etterpå', await slett.count() === 0);

    await p.evaluate(() => { __FB.S.lgRediger = __FB.S.loggListe[0].id; __FB.oppdater(); });
    const bilde = p.locator('.bilde-fjern').first();
    await bilde.dblclick(); ok('dobbeltklikk fjerner ikke et bilde', await bilder() === 2);
    await p.waitForTimeout(400); await bilde.click({ delay: 1500 }); await p.waitForTimeout(400); ok('holdt inne fjernes ett bilde', await bilder() === 1, await bilder());

    await sett({ lgRediger: null, skjerm: 'brodet', hyd: 81 });
    await p.click('button:has-text("Start på nytt")');
    const nytt = p.locator('button[data-hold]:has-text("Start på nytt")');
    await nytt.dblclick(); ok('dobbeltklikk starter ikke på nytt', await p.evaluate(() => __FB.S.hyd) === 81);
    await nytt.focus(); await p.keyboard.down('Enter'); await p.waitForTimeout(1500); await p.keyboard.up('Enter'); await p.waitForTimeout(300);
    ok('Enter holdt inne virker', await p.evaluate(() => __FB.S.hyd) !== 81);
    if (process.env.UT) {
      await sett({ skjerm: 'logg', lgSlett: 'b1000000000002' });
      for (const t of ['lys', 'mork']) { await p.evaluate(t => { Tema.velg(t); __FB.oppdater(); }, t); await slett.scrollIntoViewIfNeeded(); const r = await slett.boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.waitForTimeout(700); await p.screenshot({ path: process.env.UT + '/hold-' + navn + '-' + t + '.png' }); await p.mouse.move(2, 2); await p.mouse.up(); await p.waitForTimeout(200); }
      await p.evaluate(() => { __FB.S.lgSlett = null; __FB.S.lgRediger = 'b1000000000002'; __FB.S.loggListe[0].bilder.push({ id: 'x9', data: __FB.S.loggListe[0].bilder[0].data }); __FB.oppdater(); }); await bilde.scrollIntoViewIfNeeded(); const r = await bilde.boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.waitForTimeout(700); await p.screenshot({ path: process.env.UT + '/hold-' + navn + '-bilde.png' }); await p.mouse.move(2, 2); await p.mouse.up();
    }
    await c.close();
  }
  const c = await b.newContext({ serviceWorkers: 'block' }), p = await c.newPage(); p.on('pageerror', e => js.push(String(e)));
  await p.addInitScript(() => { window.__FB_TEST_INGEN_PORT = true; }); await p.route('**/hold.js*', r => r.abort());
  await p.goto(process.env.FB_URL || 'http://localhost:8123/');
  ok('appen åpner også når hold.js ikke ble hentet', await p.locator('#bunnmeny > button').count() === 7 && await p.evaluate(() => !window.Hold));
  ok('ingen JS-feil', !js.length, js);
  await b.close(); console.log(feil ? feil + ' FEIL' : 'Alt grønt'); process.exit(feil ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
