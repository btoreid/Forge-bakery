/* En gammel plan skal ikke se ut som dagens, og ingen tekst er under 12 px.
   Kjør: python3 -m http.server 8123 (fra rota), så node test-plan.js */
const { chromium } = require('playwright');
let feil = 0;
const ok = (navn, v, info) => { if (!v) feil++; console.log((v ? 'OK   ' : 'FEIL ') + navn + (v || info === undefined ? '' : ' → ' + JSON.stringify(info))); };
const DOGN = 86400000;
(async () => {
  const b = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
  const aapne = async (endr, viewport) => {
    const p = await b.newPage({ viewport: viewport || { width: 1440, height: 900 } });
    p.on('pageerror', e => ok('ingen JS-feil', false, String(e)));
    await p.addInitScript(() => { window.__FB_TEST_INGEN_PORT = true; });
    await p.goto(process.env.FB_URL || 'http://localhost:8123/');
    await p.evaluate(e => { localStorage.setItem('forgebakery.v2', JSON.stringify(Object.assign({}, __FB.S, { kjokkenOk: true, skjerm: 'tid', oppdatert: 5 }, e))); }, endr);
    await p.reload(); await p.waitForTimeout(150);
    return p;
  };
  const stripe = p => p.locator('#tidslinje .tl-dager').innerText();
  const kl = ms => new Date(ms).toTimeString().slice(0, 5);

  console.log('— Plan fra forrige uke —');
  let p = await aapne({ tidModus: 'start', ferdigMs: Date.now() - 6 * DOGN, varselPlan: true });
  ok('«Start nå» betyr nå', /I dag/.test(await stripe(p)) && Math.abs(await p.evaluate(() => __FB.planStart() - Date.now())) < 60000, await stripe(p));
  ok('knappen sier Start nå', await p.locator('.toggle2 .paa').innerText() === 'Start nå');
  ok('den gamle planen varsler ikke om den nye', await p.evaluate(() => __FB.S.varselPlan) === false);
  await p.click('#bunnmeny button:has-text("Prosess")');
  ok('fornyelsen teller ikke som en endring ved synk', await p.evaluate(() => JSON.parse(localStorage.getItem('forgebakery.v2')).oppdatert) === 5);
  await p.close();

  p = await aapne({ tidModus: 'start', ferdigMs: Date.now() - 6 * DOGN, stegKvitt: { elt: { ing: { Honning: false }, ok: null, hoppet: false, notat: '', avvikOk: false } } });
  ok('avhukinger som er tatt bort igjen, holder ikke på den gamle planen', /I dag/.test(await stripe(p)), await stripe(p));
  await p.close();

  const ferdig = new Date(Date.now() - 6 * DOGN); ferdig.setHours(15, 30, 0, 0);
  p = await aapne({ tidModus: 'ferdig', ferdigMs: ferdig.getTime() });
  let t = await p.evaluate(() => [__FB.S.ferdigMs, __FB.planStart()]);
  ok('ferdigtid: samme klokkeslett, og starten er ikke passert', kl(t[0]) === '15:30' && t[1] >= Date.now() - 60000 && t[1] < Date.now() + DOGN + 3600000, t.map(x => new Date(x)));
  await p.close();

  p = await aapne({ tidModus: 'vindu', vinduStart: ferdig.getTime() - DOGN, ferdigMs: ferdig.getTime() });
  t = await p.evaluate(() => [__FB.S.vinduStart, __FB.S.ferdigMs]);
  ok('eget vindu beholder lengden', Math.abs(t[1] - t[0] - DOGN) <= 3600000 && t[0] >= Date.now() - 60000, t.map(x => new Date(x)));
  await p.close();

  console.log('— Baking med avhukede steg —');
  const gammel = Date.now() - 6 * DOGN;
  p = await aapne({ tidModus: 'start', ferdigMs: gammel, stegKvitt: { elt: { ing: {}, ok: gammel, notat: 'seig' } } });
  ok('planen røres ikke, og skjermen sier at den er gammel', await p.evaluate(() => __FB.S.ferdigMs) === gammel && /Gammel plan/.test(await p.locator('#topp').innerText()));
  ok('knappen sier når den startet', /^Startet/.test(await p.locator('.toggle2 .paa').innerText()), await p.locator('.toggle2 .paa').innerText());
  await p.click('.gammel-plan button');
  ok('ny plan når man ber om det', await p.locator('.gammel-plan').count() === 0 && /I dag/.test(await stripe(p)));
  await p.close();

  console.log('— Plan som pågår —');
  const snart = Date.now() + 2 * 3600000;
  p = await aapne({ tidModus: 'start', ferdigMs: snart });
  ok('røres ikke', await p.evaluate(() => __FB.S.ferdigMs) === snart && /^Startet/.test(await p.locator('.toggle2 .paa').innerText()));
  await p.click('button:has-text("Sett starten til nå")');
  ok('«Sett starten til nå» flytter den', Math.abs(await p.evaluate(() => __FB.planStart() - Date.now())) < 60000 && await p.locator('button:has-text("Sett starten til nå")').count() === 0);
  await p.close();

  for (const [navn, viewport] of [['PC', { width: 1440, height: 900 }], ['telefon', { width: 412, height: 915 }], ['liten telefon', { width: 320, height: 640 }]]) {
    console.log('— Skrift på ' + navn + ' —');
    for (const ff of [false, true]) {
      p = await aapne({ ff, tid: ff ? 'lang' : 'dag' }, viewport);
      const maal = () => p.evaluate(() => {
        const ut = [], w = document.createTreeWalker(document.getElementById('telefon'), NodeFilter.SHOW_TEXT);
        for (let n; (n = w.nextNode());) {
          const e = n.parentElement; if (!n.textContent.trim() || !e.getClientRects().length) continue;
          const svg = e.closest('svg'), k = svg && e.ownerSVGElement ? e.getScreenCTM().a : 1, px = parseFloat(getComputedStyle(e).fontSize) * k;
          if (px < 11.95) ut.push(px.toFixed(1) + ' ' + n.textContent.trim().slice(0, 30));
        }
        // Tekster i grafen som går inn i hverandre eller ut av kortet.
        document.querySelectorAll('.graf-flate').forEach(f => {
          const r = [...f.querySelectorAll('text')].map(x => [x.textContent, x.getBoundingClientRect()]), k = f.getBoundingClientRect();
          r.forEach(([n, a], i) => { if (a.left < k.left - 4 || a.right > k.right + 4) ut.push('utenfor: ' + n);
            r.slice(i + 1).forEach(([m, c]) => { if (!/halvveis|Elting/.test(n + m) && Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 5) ut.push('overlapp: ' + n + ' / ' + m); }); });
        });
        const bm = document.getElementById('bunnmeny'); if (bm.scrollWidth > bm.clientWidth + 1) ut.push('menyen er for bred');
        return ut;
      });
      const funn = new Set();
      for (const id of ['brodet', 'deigen', 'forferment', 'autolyse', 'tid', 'prosess', 'oppslag', 'logg', 'innst']) {
        await p.evaluate(i => { __FB.S.skjerm = i; __FB.S.regnskapAapen = false; __FB.oppdater(); }, id); (await maal()).forEach(x => funn.add(id + ': ' + x));
      }
      if (viewport.width < 1280) { await p.evaluate(() => { __FB.S.skjerm = 'deigen'; __FB.S.regnskapAapen = true; __FB.oppdater(); }); await p.waitForTimeout(350); (await maal()).forEach(x => funn.add('ark: ' + x)); }
      ok('ingenting under 12 px, og grafen er ryddig' + (ff ? ' med forferment' : ''), !funn.size, [...funn].slice(0, 25));
      await p.close();
    }
  }
  await b.close();
  console.log(feil ? feil + ' FEIL' : 'ALT GRØNT'); process.exit(feil ? 1 : 0);
})();
