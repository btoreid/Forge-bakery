/* PC-oppsettet: meny til venstre, to spalter, fast deigregnskap, installering.
   Kjør: python3 -m http.server 8123 (fra rota), så node test-pc.js */
const { chromium } = require('playwright');
const URL = process.env.FB_URL || 'http://localhost:8123/';
const SKJERMER = ['brodet', 'deigen', 'forferment', 'autolyse', 'tid', 'prosess', 'logg', 'innst', 'oppslag'];
let feil = 0;
const ok = (navn, v, mer) => { if (!v) feil++; console.log((v ? '✓ ' : '✗ ') + navn + (v || mer == null ? '' : ' — ' + JSON.stringify(mer))); };

(async () => {
  const b = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'], executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const jsFeil = []; p.on('pageerror', e => jsFeil.push(e.message));
  await p.addInitScript(() => { window.__FB_TEST_INGEN_PORT = true; });
  await p.goto(URL);
  await p.evaluate(() => { __FB.S.kjokkenOk = true; __FB.oppdater(); });
  const vis = id => p.evaluate(i => { __FB.S.skjerm = i; __FB.oppdater(); }, id);

  for (const [w, h, spalter, felt] of [[390, 844, 0, false], [932, 430, 0, false], [960, 600, 2, false], [1279, 800, 2, false], [1280, 720, 2, true], [1920, 1080, 2, true]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(80);
    const galt = [];
    for (const id of SKJERMER) {
      await vis(id);
      const r = await p.evaluate(() => ({
        ut: [...document.querySelectorAll('#telefon *')].some(e => { if (e.closest('#tidslinje')) return false; const k = e.getBoundingClientRect(); return k.width && (k.right > innerWidth + 1 || k.left < -1); }),
        n: document.querySelectorAll('#innhold .spalte').length,
        felt: !!document.querySelector('#bunnlinje.sidefelt'), meny: document.querySelectorAll('#bunnmeny > button').length }));
      const venterSpalter = ['logg', 'oppslag'].includes(id) ? 0 : spalter;
      const venterFelt = felt && !['logg', 'innst', 'oppslag'].includes(id);
      if (r.ut || r.n !== venterSpalter || r.felt !== venterFelt || r.meny !== 7) galt.push([id, r]);
    }
    ok(w + '×' + h + ': alle skjermene', !galt.length, galt);
  }

  // Tallet i feltet følger oppskriften, og fokus og rulling holder over spaltene.
  await vis('brodet');
  const foer = await p.locator('.nokkeltall b').first().innerText();
  await p.click('#innhold .stepper-blokk button:has-text("+")').catch(async () => p.locator('#innhold button:text-is("+")').first().click());
  ok('deigregnskapet følger valgene', await p.locator('.nokkeltall b').first().innerText() !== foer);
  await p.setViewportSize({ width: 1280, height: 720 }); await p.waitForTimeout(80);
  await vis('deigen');
  await p.evaluate(() => { document.getElementById('innhold').scrollTop = 300; __FB.oppdater(); });
  const rull = () => p.evaluate(() => document.getElementById('innhold').scrollTop);
  ok('rullingen beholdes', await rull() === 300, await rull());

  /* Det man trykker på, skal stå stille, også når teksten under vokser eller krymper. */
  const hopp = [];
  for (const [w, h] of [[390, 844], [960, 600], [1280, 720], [1536, 800], [1920, 1080]]) {
    await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(80);
    for (const id of ['forferment', 'autolyse']) for (const rull of [0, 250]) {
      const ut = await p.evaluate(([id, rull]) => {
        const S = __FB.S, inn = document.getElementById('innhold'), ut = [];
        const navn = e => e.textContent.replace(/\d/g, '').slice(0, 20);
        for (const start of [{ ff: false, autolyseMin: 0 }, { ff: true, ffType: 'poolish', ffTemp: null, autolyseMin: 60 }, { ff: true, ffType: 'biga', ffTemp: 4, autolyseMin: 0 }]) {
          for (let k = 0; ; k++) {
            Object.assign(S, start, { skjerm: 'tid' }); __FB.oppdater(); S.skjerm = id; __FB.oppdater(); inn.scrollTop = rull;
            const e = inn.querySelectorAll('.valgkort, .piller button')[k]; if (!e) break;
            const topp = document.getElementById('topp'), t = topp.getBoundingClientRect().top, f = e.getBoundingClientRect(), n = navn(e); e.click();
            if (Math.abs(topp.getBoundingClientRect().top - t) > 1) ut.push([innerWidth, id, 'hele siden']);
            const flyttet = [...inn.querySelectorAll('.valgkort, .piller button')].filter(x => navn(x) === n).map(x => { const r = x.getBoundingClientRect(); return Math.abs(r.left - f.left) + Math.abs(r.top - f.top); });
            if (!(Math.min(...flyttet) < 2)) ut.push([innerWidth, id, rull, n, flyttet]);
          }
        }
        return ut;
      }, [id, rull]);
      hopp.push(...ut);
    }
  }
  ok('valgene på Forferment og Autolyse står stille når man trykker', !hopp.length, hopp);
  await p.setViewportSize({ width: 1280, height: 720 }); await p.waitForTimeout(80);

  // Tidslinja: hele bredden øverst, menyen begynner under, samme klokkeslett som planen.
  await p.evaluate(() => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(8, 0, 0, 0); __FB.S.ferdigMs = d.getTime(); });   // over midnatt
  await vis('brodet');
  const tl = await p.evaluate(() => {
    const e = document.getElementById('tidslinje'), r = e.getBoundingClientRect(), m = document.getElementById('bunnmeny').getBoundingClientRect();
    return { v: r.left, h: r.right, bredde: innerWidth, topp: r.top, meny: m.top - r.bottom,
      kl: [...e.querySelectorAll('.tl-kl')].map(x => x.textContent), dager: [...e.querySelectorAll('.tl-dag b')].map(x => x.textContent), deler: [...e.querySelectorAll('.tl-del')].map(x => x.title) };
  });
  ok('tidslinja går over hele bredden', tl.v === 0 && tl.topp === 0 && tl.h === tl.bredde, tl);
  ok('menyen begynner under tidslinja', Math.abs(tl.meny) < 1, tl.meny);
  ok('alle stegene har klokkeslett', tl.kl.length >= 6 && tl.kl.every(t => /^\d\d:\d\d$/.test(t)), tl.kl);
  ok('dager og døgndeler er merket', tl.dager.length >= 2 && ['Kveld', 'Natt', 'Morgen'].every(d => tl.deler.includes(d)), tl.dager.concat(tl.deler));
  /* Hvert steg skal stå under den døgndelen klokkeslettet hører til. */
  const feilDel = await p.evaluate(() => [...document.querySelectorAll('.tl-steg li')].map(li => {
    const x = li.getBoundingClientRect().left + .5, t = +li.querySelector('.tl-kl').textContent.slice(0, 2);
    const skal = t < 6 ? 'Natt' : t < 10 ? 'Morgen' : t < 18 ? 'Dag' : 'Kveld';
    const er = [...document.querySelectorAll('.tl-del')].find(d => { const r = d.getBoundingClientRect(); return x >= r.left && x < r.right; });
    return er && er.title === skal ? null : [t, skal, er && er.title];
  }).filter(Boolean));
  ok('stegene står under riktig døgndel', !feilDel.length, feilDel);
  await p.locator('.tl-steg button').nth(2).click();
  ok('trykk på linja går til steget', await p.evaluate(() => __FB.S.skjerm === 'prosess' && document.querySelectorAll('.tl-steg li')[2].classList.contains('paa')));

  // Bare haken som nettopp ble satt, beveger seg. Neste tegning står i ro.
  await p.evaluate(() => { __FB.S.handlelisteOk = true; __FB.S.aktivStegId = null; __FB.S.aktivSteg = 0; __FB.oppdater(); });
  const rader = p.locator('.sjekkrad');
  await rader.nth(0).click(); await rader.nth(1).click();
  ok('bare den siste haken spretter', await p.evaluate(() => { const h = [...document.querySelectorAll('.sjekkrad .hake')]; return h[0].matches('.paa:not(.nettopp)') && h[1].matches('.paa.nettopp') && document.querySelectorAll('.nettopp').length === 1; }));
  await p.emulateMedia({ reducedMotion: 'reduce' });
  ok('redusert bevegelse slår av alt', await p.evaluate(() => getComputedStyle(document.querySelector('.nettopp')).animationName === 'none'));
  await p.emulateMedia({ reducedMotion: 'no-preference' });

  // Tekststørrelse: endres, huskes etter omlasting, og gjelder ikke telefonen.
  const rot = () => p.evaluate(() => getComputedStyle(document.documentElement).fontSize);
  /* Knappene skal stå stille, så man kan trykke flere ganger uten å flytte musa. */
  const plass = () => p.evaluate(() => JSON.stringify([...document.querySelectorAll('.tekstvalg button')].map(e => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; })));
  const plass0 = await plass(), flyttet = [];
  for (const [k, n] of [['A+', 4], ['A−', 4]]) for (let i = 0; i < n; i++) { await p.click('.tekstvalg [data-tekst="' + k + '"]'); if (await plass() !== plass0) flyttet.push(k + i + ' ' + await plass()); }
  ok('tekstknappene står stille når størrelsen endres', !flyttet.length, [plass0].concat(flyttet));
  await p.click('.tekstvalg [data-tekst="A+"]'); await p.click('.tekstvalg [data-tekst="A+"]');
  await p.reload(); await p.waitForTimeout(200);
  ok('tekststørrelsen huskes', await rot() === '20.8px', await rot());
  for (let i = 0; i < 2; i++) await p.click('.tekstvalg [data-tekst="A+"]');
  const bredt = [];
  for (const id of SKJERMER) { await vis(id); if (await p.evaluate(() => ['innhold', 'bunnlinje', 'bunnmeny', 'topp'].some(q => { const e = document.getElementById(q); return e.scrollWidth > e.clientWidth + 1; }))) bredt.push(id); }
  ok('største tekst gir ingen sideveis rulling', !bredt.length, bredt);
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(80);
  ok('telefonen beholder sin størrelse', await rot() === '16px' && await p.locator('.tekstvalg').count() === 0);

  // Smalere vindu: stripa kommer tilbake, arket åpnes og lukkes med Esc.
  await vis('deigen');
  await p.setViewportSize({ width: 1100, height: 800 }); await p.waitForTimeout(80);
  ok('stripa er tilbake uten sidefeltet', await p.locator('#bunnStripe').count() === 1 && await p.locator('.sidefelt').count() === 0);
  await p.click('#bunnStripe');
  ok('arket åpnes', await p.locator('#regnskapArk').count() === 1);
  await p.keyboard.press('Escape');
  ok('Esc lukker arket', await p.locator('#regnskapArk').count() === 0);

  // Installering: knappen kommer med tilbudet fra nettleseren, og går når det er brukt.
  const tilby = () => p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = async () => { window.__spurt = (window.__spurt || 0) + 1; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); return e.defaultPrevented; });
  ok('ingen knapp uten tilbud', await p.locator('.installer').count() === 0);
  await tilby();
  ok('installer-knappen ser ut som en hovedknapp', await p.locator('.installer button').evaluate(e => getComputedStyle(e).backgroundColor) === 'rgb(143, 74, 32)', await p.locator('.installer button').evaluate(e => getComputedStyle(e).backgroundColor));
  await p.click('.installer button'); await p.waitForTimeout(50);
  ok('knappen spør nettleseren og forsvinner', await p.evaluate(() => window.__spurt) === 1 && await p.locator('.installer').count() === 0);
  await p.setViewportSize({ width: 390, height: 844 });
  ok('telefonen beholder nettleserens eget spørsmål', await tilby() === false && await p.locator('.installer').count() === 0);

  ok('ingen JS-feil', !jsFeil.length, jsFeil);
  await b.close();
  console.log(feil ? feil + ' feil' : 'Alt grønt');
  process.exit(feil ? 1 : 0);
})();
