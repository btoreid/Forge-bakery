/* Verifisering av de ti brukertest-punktene i V2, i ekte Chromium. */
const { chromium } = require('playwright');
require('fs').mkdirSync(__dirname + '/skjermbilder', { recursive: true });
const URL = 'http://localhost:8123/';
const SHOT = d => `${__dirname}/skjermbilder/${d}.png`;
let feil = 0;
const ok = (navn, sant, ekstra) => { console.log((sant ? '  ✓ ' : '  ✗ ') + navn + (ekstra ? ' — ' + ekstra : '')); if (!sant) feil++; };

(async () => {
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  /* Innloggingsporten (31.07) står foran hele appen. Denne kroken er den
     eneste veien forbi den, og settes kun her — aldri i produksjonskode. */
  await page.addInitScript(() => { window.__FB_TEST_INGEN_PORT = true; });
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(String(e)));
  await page.goto(URL);
  await page.waitForTimeout(300);

  console.log('— Tid-skjermen —');
  await page.click('#bunnmeny button:has-text("Tid")');
  await page.waitForTimeout(200);

  // 1: dato- og tidsvelger finnes og setter ferdigMs. Kontrollen er nå TO felt
  // (dato-input + klokkeslett-select) i stedet for ett datetime-local — det
  // native hjulet per felt er det som faktisk fungerer på telefon.
  const dato = page.locator('input.dato-inp');
  ok('dato-velger synlig i Ferdig-modus', await dato.count() === 1);
  // Alltid fram i tid: en plan som er over, fornyes av seg selv.
  const iAar = new Date().getFullYear() + 1;
  await dato.fill(iAar + '-08-02');
  await dato.dispatchEvent('change');
  await page.waitForTimeout(200);
  ok('klokkeslett-select synlig i Ferdig-modus', await page.locator('select.dato-inp').count() === 1);
  await page.selectOption('select.dato-inp', '12:30');
  await page.waitForTimeout(200);
  const ferdigTekst = await page.locator('.tid-rad').nth(1).innerText();
  /* Raden er nå fire kolonner — ukedag, dato, klokkeslett — så måneden står
     forkortet («2. aug.») og ukedagen i egen celle. Testen sjekker at datoen og
     klokkeslettet faktisk er DET SOM BLE VALGT, ikke hvordan de er satt sammen. */
  ok('ferdig-oppsummering viser valgt dato', /2\.\s*aug/i.test(ferdigTekst) && /12[:.]30/.test(ferdigTekst),
    ferdigTekst.replace(/\n/g, ' | '));
  ok('ukedagen står i egen kolonne', new RegExp(new Date(iAar, 7, 2).toLocaleDateString('nb-NO', { weekday: 'long' }), 'i').test(ferdigTekst), ferdigTekst.replace(/\n/g, ' | '));

  // 2: luft mellom plankortene
  const mb = await page.locator('.plan-valg').first().evaluate(e => getComputedStyle(e).marginBottom);
  ok('plankort har margin-bottom 8px', mb === '8px', mb);

  // 5: ingen nå-markør i Ferdig-modus
  let svg = await page.locator('.kort:has-text("Gjæringen over tid") svg[width="100%"]').innerHTML();
  ok('ingen nå-markør i Ferdig-modus', !svg.includes('>nå<'));
  // …i Start nå-modus rett etter start er nå fortsatt FØR bulk (elting m.m.
  // først) — heller ingen markør. Midt i gjæringen skal den vises.
  await page.click('.toggle2 button:has-text("Start nå")');
  await page.waitForTimeout(300);
  svg = await page.locator('.kort:has-text("Gjæringen over tid") svg[width="100%"]').innerHTML();
  ok('ingen nå-markør rett etter start (før bulk)', !svg.includes('>nå<'));
  await page.evaluate(() => { window.__FB.S.ferdigMs = Date.now() + 4 * 3600000; window.__FB.render(); });
  await page.waitForTimeout(200);
  svg = await page.locator('.kort:has-text("Gjæringen over tid") svg[width="100%"]').innerHTML();
  ok('nå-markør vises midt i en startet gjæring', svg.includes('>nå<'));
  await page.click('.toggle2 button >> nth=0'); // tilbake til Ferdig
  await page.waitForTimeout(200);
  await page.evaluate(() => { window.__FB.S.ferdigMs = Date.now() + 26 * 3600000; window.__FB.render(); });
  await page.waitForTimeout(200);

  // 3: Ooni Halo Pro + hastighet
  const maskin = await page.locator('.maskin-info').innerText();
  ok('maskinpanelet sier Ooni Halo Pro', maskin.includes('Ooni Halo Pro'));
  /* Hastighet er ikke lenger én prosasetning, men en FASEPLAN med minutter
     regnet av eltetiden — «Lav 5 min · Middels 8 min». Prosaen ligger under. */
  ok('maskinpanelet har hastighetsfaser med minutter',
    /Hastighet — \d+ min fordelt/.test(maskin) && /\d+ min/.test(maskin), maskin.split('\n').find(l => /Hastighet/.test(l)) || '');
  const faser = await page.locator('.fart-fase').count();
  ok('minst to hastighetsfaser på spiralmikseren', faser >= 2, String(faser));
  await page.click('.piller button:has-text("Kjøkkenmaskin")');
  await page.waitForTimeout(200);
  const maskin2 = await page.locator('.maskin-info').innerText();
  ok('planetmaskin har eget hastighetsråd', maskin2.includes('trinn 2'));
  await page.click('.piller button:has-text("Ooni")');
  await page.waitForTimeout(200);

  // 10: romtemp + kjøleskap-pills i heveplanen
  const hp = page.locator('.kort:has-text("Heveplan")').first();
  ok('romtemp-stepper finnes', await hp.locator('text=Romtemp der deigen hever').count() > 0);
  // Etikettene ble kortet ned 01.08 («Kjøleskap 3,5°», «Rommet 22°») så tre
  // knapper får plass på én linje — selektorene følger de nye tekstene.
  ok('kjøleskap-knapp per trinn', await hp.locator('button:has-text("Kjøleskap")').count() >= 2);
  ok('rommet-knapp per trinn', await hp.locator('button:has-text("Rommet")').count() >= 2);
  // Kaldtrinnet står nå på BRUKERENS kjøleskapstemperatur, ikke plantabellens
  // 3,5 — knappen skal derfor være aktiv på det trinnet uten at man har rørt noe.
  ok('kaldheving markert som kjøleskap', await hp.locator('button.paa:has-text("Kjøleskap")').count() >= 1);
  ok('kjøleskaps-stepper finnes', await hp.locator('text=Kjøleskapet ditt').count() > 0);
  // trykk «Rommet» på første trinn og se at miljø-feltet følger med
  await hp.locator('.piller button:has-text("Rommet")').first().click();
  await page.waitForTimeout(200);
  const miljoFelt = await page.locator('.kort:has-text("Heveplan")').first().locator('input[aria-label="Miljø"]').first().inputValue();
  ok('«Rommet ditt» satte miljø til 22', miljoFelt.startsWith('22'), miljoFelt);
  await page.screenshot({ path: SHOT('tid'), fullPage: false });

  console.log('— Deig-skjermen —');
  await page.click('#bunnmeny button:has-text("Deig")');
  await page.waitForTimeout(200);

  /* 8: soner — solsikke på anbefalt dose = grønn, 12 % = gul, 16 % = rød.
     Fabrikkverdiene har ingen tillegg fra 31.07 (kveld), så raden må slås PÅ
     først; finjusteringsfeltene vises bare når tillegget er aktivt. */
  await page.locator('.tillegg-rad:has-text("Solsikkekjerner") .tillegg-toggle').click();
  await page.waitForTimeout(250);
  const sol = page.locator('.tillegg-rad:has-text("Solsikkekjerner")');
  ok('solsikke 6 % er grønn (ingen gul/rød klasse)', (await sol.getAttribute('class')).indexOf('gul') < 0);
  const solInp = sol.locator('input[aria-label="Solsikkekjerner prosent"]');
  await solInp.fill('12'); await solInp.dispatchEvent('blur');
  await page.waitForTimeout(200);
  let solKl = await page.locator('.tillegg-rad:has-text("Solsikkekjerner")').getAttribute('class');
  ok('solsikke 12 % er gul', solKl.includes('gul'), solKl);
  const solInp2 = page.locator('.tillegg-rad:has-text("Solsikkekjerner")').locator('input[aria-label="Solsikkekjerner prosent"]');
  await solInp2.fill('16'); await solInp2.dispatchEvent('blur');
  await page.waitForTimeout(200);
  solKl = await page.locator('.tillegg-rad:has-text("Solsikkekjerner")').getAttribute('class');
  ok('solsikke 16 % er rød', solKl.includes('rod'), solKl);
  ok('statuslinja forklarer sonen', (await page.locator('.tillegg-rad:has-text("Solsikkekjerner")').innerText()).includes('nær maks'));
  await page.screenshot({ path: SHOT('deig-soner') });
  await solInp2.fill('6'); await solInp2.dispatchEvent('blur');
  await page.waitForTimeout(200);

  /* 6: kompensasjonspanelet. Det er INLINE nå (øverst i tillegg-seksjonen), ikke
     en modal som dekket kontrollen man nettopp brukte og poppet opp på nytt for
     hvert +/−. Det står fast og oppdaterer seg mens man justerer. */
  const komp = page.locator('.kort:has-text("Hva vil du gjøre med endringen")');
  ok('kompensasjonen vises inline i tillegg-seksjonen', await komp.count() === 1);
  ok('ingen modal-overlegg dekker skjermen', await page.locator('.modal-ark').count() === 0);
  ok('panelet har riktig spørsmål', /hva vil du gjøre med endringen/i.test(await komp.innerText()));
  const kompTekst = await komp.innerText();
  // Formuleringen er endret; det som skal holde er at tapet oppgis i gram.
  ok('panelet viser meltapet i gram', /faller melet\s+[\d\s ]+ g/.test(kompTekst), kompTekst.split('\n')[1]);
  ok('panelet har «Øk deigen»-knapp', /Øk deigen/.test(kompTekst));
  // trykk «Øk deigen» og sjekk at vekta faktisk økte (Brød-fanen)
  const melFoer = await page.locator('.kort:has-text("2 · Meltypene") .h-meta').innerText();
  await komp.locator('button:has-text("Øk deigen")').click();
  await page.waitForTimeout(250);
  const melEtter = await page.locator('.kort:has-text("2 · Meltypene") .h-meta').innerText();
  ok('melmengden økte etter «Øk deigen»', melFoer !== melEtter, melFoer + ' → ' + melEtter);

  /* Regresjon fra Bjørns runde: «Øk deigen» var en HANDLING som skrev til
     brødvekten, så den nye vekten ble grunnlag for neste utregning og deigen
     vokste for hvert trykk. Nå er den et valg med to tilstander. Tre trykk til
     skal ikke flytte noe. */
  const vektEtter1 = await page.locator('#bunnlinje, .bunnlinje').first().innerText();
  for (let i = 0; i < 3; i++) { await komp.locator('button:has-text("Øk deigen")').click(); await page.waitForTimeout(150); }
  const vektEtter4 = await page.locator('#bunnlinje, .bunnlinje').first().innerText();
  ok('«Øk deigen» akkumulerer IKKE ved gjentatte trykk', vektEtter1 === vektEtter4, vektEtter1.replace(/\n/g, ' ') + ' → ' + vektEtter4.replace(/\n/g, ' '));
  // og den skal kunne slås av igjen
  await komp.locator('button:has-text("Behold brødvekten")').click();
  await page.waitForTimeout(200);
  const melAv = await page.locator('.kort:has-text("2 · Meltypene") .h-meta').innerText();
  ok('«Behold brødvekten» slår kompensasjonen av igjen', melAv === melFoer, melAv);

  // 9: dose–respons som ± mot normalen
  const dr = page.locator('.kort:has-text("Hva valgene koster")');
  const drTekst = await dr.innerText();
  ok('dose–respons viser ± mot brødet uten tillegget',
    /[+−]\d/.test(drTekst) && /uten tillegget/.test(drTekst), drTekst.slice(0, 90));
  await dr.scrollIntoViewIfNeeded();
  await page.screenshot({ path: SHOT('deig-doserespons') });

  // 8b: salt-merke
  const salt = page.locator('.kort:has-text("7 · Salt")');
  ok('salt har sonemerke', (await salt.innerText()).includes('I SONEN'));

  // 7: favoritt — stjernemerk Regal standard i Oppslag, sjekk ramme + pille i Deig
  console.log('— Favoritter —');
  await page.click('#bunnmeny button:has-text("Oppslag")');
  await page.waitForTimeout(200);
  await page.click('.valgkort:has-text("Mel & korn")');
  await page.waitForTimeout(200);
  const regalKort = page.locator('.kort.flat:has-text("Regal Hvetemel standard")').first();
  await regalKort.locator('button[aria-label*="favoritt"]').click();
  await page.waitForTimeout(200);
  const regalKl = await page.locator('.kort:has-text("Regal Hvetemel standard")').first().getAttribute('class');
  ok('favoritt-kort i Oppslag har ramme (.fav)', regalKl.includes('fav'), regalKl);
  await page.screenshot({ path: SHOT('oppslag-fav') });
  await page.click('#bunnmeny button:has-text("Deig")');
  await page.waitForTimeout(200);
  const melrad = await page.locator('.melrad2:has-text("Regal")').first().innerText();
  /* Favoritten vises som ★ BAK melnavnet (Bjørns valg 31.07), ikke som pille.
     Den skal ikke kunne bli dobbel: de hardkodede ★-ene i tre melnavn er ute. */
  ok('Deig viser favorittstjerne bak melnavnet', melrad.includes('★'), melrad.replace(/\n/g, ' | '));
  ok('ingen dobbel stjerne', (melrad.match(/★/g) || []).length === 1, melrad.replace(/\n/g, ' | '));
  ok('ingen «★ Regal…★»-dobling', !/★\s*Regal/.test(melrad), melrad.split('\n')[0]);

  // 4 + 9: deigregnskap — åpne, sjekk avvikseksjonen, lukk ved å trykke PÅ arket
  console.log('— Deigregnskap —');
  await page.click('.bunnlinje .stripe');
  await page.waitForTimeout(300);
  ok('regnskapsarket åpnet', await page.locator('.regnskap-ark').count() === 1);
  const ark = await page.locator('.regnskap-ark').innerText();
  ok('arket har «Hva tilleggene gjør med brødet»', /hva tilleggene gjør med brødet/i.test(ark), ark.replace(/\n/g, ' | ').slice(0, 120));
  await page.screenshot({ path: SHOT('regnskap') });
  await page.locator('.regnskap-ark .ark-tittel').first().click();
  await page.waitForTimeout(300);
  ok('trykk på selve arket lukker det', await page.locator('.regnskap-ark').count() === 0);

  /* Vektoppløsning: 0,01 g er tatt ut (ingen har finvekt på kjøkkenet), og
     mengden styrer presisjonen — «gir ikke mening å måle komma-x over 50 gram»
     (Bjørn 02.08). Grensa testes fra begge sider, på begge trinn. */
  console.log('— Vektoppløsning —');
  await page.click('#bunnmeny button:has-text("Brød")');
  await page.waitForTimeout(300);
  const piller = await page.locator('.piller:near(:text("Kjøkkenvekta di viser"))').first().innerText();
  ok('bare to vektvalg — 0,01 g er borte', !/0,01/.test(piller) && /hele gram/.test(piller) && /0,1 g/.test(piller), piller.replace(/\n/g, ' '));
  const vekt = await page.evaluate(() => {
    const FB = window.__FB, S = FB.S;
    // Lagret finvekt skal migreres bort ved neste oppstart, ikke bli stående.
    S.vektTrinn = 0.01; localStorage.setItem('forgebakery.v2', JSON.stringify(S));
    const les = () => { S.regnskapAapen = true; FB.oppdater();
      const t = document.getElementById('regnskapArk').innerText;
      const m = t.match(/Salt\s*\n?\s*([\d\s,]+?)\s*g/);
      return m ? m[1].trim() : null; };
    const ut = {};
    // Liten deig: saltet ligger under 50 g — der er tidelen ekte informasjon.
    S.antall = 4; S.vekt = 800;
    S.vektTrinn = 1;   ut.heleSmaa = les();
    S.vektTrinn = 0.1; ut.tidelSmaa = les();
    ut.saltSmaa = +regn(S).salt.toFixed(2);
    // Stor deig: saltet over 50 g — tidelen er støy uansett hva vekta viser.
    S.antall = 8; S.vekt = 1000;
    ut.saltStor = +regn(S).salt.toFixed(2);
    ut.tidelStor = les();
    S.regnskapAapen = false; S.antall = 4; S.vekt = 800; FB.oppdater();
    return ut;
  });
  ok('hele gram gir aldri desimaler', vekt.heleSmaa && !/,/.test(vekt.heleSmaa), 'salt ' + vekt.heleSmaa);
  ok('0,1 g gir én desimal under 50 g', vekt.saltSmaa < 50 && /^\d+,\d$/.test(vekt.tidelSmaa || ''),
    vekt.saltSmaa + ' g → «' + vekt.tidelSmaa + '»');
  ok('over 50 g vises uten desimaler', vekt.saltStor > 50 && !/,/.test(vekt.tidelStor || 'x'),
    vekt.saltStor + ' g → «' + vekt.tidelStor + '»');
  await page.reload();
  await page.waitForTimeout(500);
  ok('lagret 0,01 g migreres til 0,1 g', await page.evaluate(() => window.__FB.S.vektTrinn === 0.1),
    String(await page.evaluate(() => window.__FB.S.vektTrinn)));

  ok('ingen JS-feil på siden', pageErrors.length === 0, pageErrors.join(' | '));
  await browser.close();
  console.log(feil === 0 ? '\nALLE TESTER GRØNNE' : '\n' + feil + ' TESTER RØDE');
  process.exit(feil === 0 ? 0 : 1);
})();
