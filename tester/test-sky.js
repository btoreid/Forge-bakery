/* Innlogging, synk, bilder, tilgangsregler, sletting, overføring og deling, mot Firebase-emulatorene.
   Kjør først  npm run emulator  i verktoy/ (Auth 9099, Firestore 8080, Storage 9199), så denne.
   Ligger en ekte eksport i FB_EKSPORT, brukes den.
   Henger bildeopplastingen, er det Storage-emulatoren som har låst seg etter en avbrutt kjøring: start emulatorene på nytt. */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const B = 'http://localhost:8123/', PRO = 'demo-forge-bakery';
const FS = 'http://127.0.0.1:8080/v1/projects/' + PRO + '/databases/(default)/documents/';
const EIER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
let feil = 0;
const ok = (n, s, e) => { console.log((s ? '  ✓ ' : '  ✗ ') + n + (e !== undefined && !s ? ' — ' + JSON.stringify(e) : '')); if (!s) feil++; };
const vent = async (f, ms = 12000) => { const t = Date.now(); let v; while (Date.now() - t < ms) { try { v = await f(); if (v) return v; } catch (e) {} await new Promise(r => setTimeout(r, 120)); } return v; };
const dok = async s => { const r = await fetch(FS + s, { headers: EIER }); return r.ok ? r.json() : null; };
const liste = async s => ((await dok(s + '?pageSize=300')) || {}).documents || [];
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAoAAAAKCAYAAACNMs+9AAAAFUlEQVR42mNk+M9Qz0AEYBxVSF+FABJADveWkH6oAAAAAElFTkSuQmCC', 'base64');

(async () => {
  await fetch('http://127.0.0.1:9099/emulator/v1/projects/' + PRO + '/accounts', { method: 'DELETE', headers: EIER });
  await fetch('http://127.0.0.1:8080/emulator/v1/projects/' + PRO + '/databases/(default)/documents', { method: 'DELETE' });
  await fetch(FS + 'tilgang?documentId=eier@test.no', { method: 'POST', headers: EIER, body: JSON.stringify({ fields: { admin: { booleanValue: true }, navn: { stringValue: 'Eier' }, lagt: { integerValue: '1' } } }) });
  const browser = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const jsFeil = [];
  const bilde = (p, n) => process.env.UT ? p.screenshot({ path: process.env.UT + '/b-' + n + '.png' }) : null;
  const enhet = async (sti = '') => {
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await c.addInitScript(() => { window.__FB_EMULATOR = true; });
    const p = await c.newPage();
    p.on('pageerror', e => jsFeil.push(String(e)));
    await p.goto(B + sti); await p.waitForSelector('.port');
    return p;
  };
  const inn = (p, id, epost, navn) => p.evaluate(a => Sky._testInnlogging(...a), [id, epost, navn]);
  /* Som en bruker: knappen på forsiden, uten Googles vindu. */
  const trykkInn = async (p, id) => { await S(p, id => { Sky.loggInnGoogle = async () => { await Sky._testInnlogging(id, id + '@test.no', id); return {}; }; }, id); await p.click('button:has-text("Logg inn med Google")'); };
  const meny = async (p, navn) => { await p.click('#kontoknapp'); await p.click('.km-rad:has-text("' + navn + '")'); };
  const logg = p => meny(p, 'Bakelogg'), valg = p => meny(p, 'Innstillinger');
  const ro = p => vent(() => p.evaluate(() => Sky.status().tilstand === 'lagret' || Sky.status().tilstand === 'klar'));
  const S = (p, f, a) => p.evaluate(f, a);
  const fram = p => p.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

  console.log('— Innlogging og tilgang —');
  const a = await enhet();
  ok('uten konto vises innloggingen', await a.locator('button:has-text("Logg inn med Google")').count() === 1);
  ok('og ikke appen', await a.locator('#bunnmeny > button').count() === 0);
  const g = await enhet();
  await inn(g, 'gjest', 'gjest@test.no', 'Gjest');
  await g.waitForSelector('text=bare for inviterte');
  ok('uten trykk på forsiden sendes ingen forespørsel', !(await liste('foresporsler')).length);
  await g.click('button:has-text("Be om tilgang")');
  await g.waitForSelector('text=Venter på svar');
  ok('ukjent konto slipper ikke inn', await g.locator('#bunnmeny > button').count() === 0);
  ok('forespørselen er registrert', !!await vent(async () => (await liste('foresporsler')).length === 1));
  await inn(a, 'eier', 'Eier@test.no', 'Eier');
  ok('godkjent konto kommer inn, og blir spurt om kjøkkenet', !!await vent(() => a.locator('h1:has-text("Velkommen, Eier")').count()));
  for (const v of ['3', 'For hånd', 'Bakestein', 'Avlang kurv']) await a.click('.oppsett-valg button:text-is("' + v + '")');
  await a.click('button:has-text("Lag oppskriften min")');
  ok('svarene styrer oppskriften', await S(a, () => { const s = __FB.S; return s.antall === 3 && s.maskin === 'hand' && s.utstyr === 'apen' && s.form === 'avlang' && s.standardBrod.antall === 3; }));
  ok('og appen er åpen', await a.locator('#bunnmeny > button').count() === 7);
  const uid = await S(a, () => Sky.bruker().id);

  console.log('— Bak, bilder og synk mellom to enheter —');
  await vent(() => dok('brukere/' + uid));
  await S(a, () => { __FB.S.loggListe = [{ id: 'b1000000000001', laget: 1000000000001, endret: 1, navn: 'Første', kar: 7, dato: '1.1.2026', grov: '0', hyd: '75', loft: 80, dose: '1', bilder: [], konto: Sky.bruker().id, oppskrift: __FB.oppskriftAvtrykk() }]; __FB.oppdater(); });
  ok('baket ligger som eget dokument', !!await vent(async () => (await liste('brukere/' + uid + '/bak')).length === 1));
  await logg(a);
  await a.click('button:has-text("Rediger")');
  await a.setInputFiles('input[aria-label="Velg bilde"]', { name: 'x.png', mimeType: 'image/png', buffer: PNG });
  const sti = await vent(() => S(a, () => (__FB.S.loggListe[0].bilder[0] || {}).sti));
  ok('bildet er lastet opp', !!sti, sti);
  ok('bildedata ligger ikke i databasen', !!await vent(async () => { const t = (await liste('brukere/' + uid + '/bak'))[0].fields.json.stringValue; return t.includes(sti) && !t.includes('data:'); }));
  await a.click('button:has-text("Ferdig")');

  const b = await enhet();
  await inn(b, 'eier', 'eier@test.no', 'Eier'); await b.waitForSelector('#bunnmeny button'); ok('enhet to spør ikke om kjøkkenet igjen', await S(b, () => __FB.S.antall) === 3); await logg(b);
  ok('enhet to får baket', !!await vent(() => b.locator('.kort:has-text("Første")').count()));
  ok('og bildet', !!await vent(() => S(b, () => { const i = document.querySelector('.logg-bilde img'); return i && i.src.startsWith('data:image/jpeg'); })));
  /* Begge loggfører hvert sitt uten å ha sett den andres. */
  const legg = (p, id, navn) => S(p, ([id, navn]) => { __FB.S.loggListe = __FB.S.loggListe.concat([{ id, laget: +id.slice(1), endret: Date.now(), navn, kar: 5, dato: '2.1.2026', grov: '0', hyd: '70', loft: 80, dose: '1', bilder: [], konto: Sky.bruker().id }]); __FB.oppdater(); }, [id, navn]);
  await Promise.all([legg(a, 'b1000000000002', 'Fra A'), legg(b, 'b1000000000003', 'Fra B')]);
  ok('samtidige bak overlever begge', !!await vent(async () => (await liste('brukere/' + uid + '/bak')).length === 3));
  await ro(a); await ro(b); await fram(a); await fram(b);
  ok('begge enhetene viser alle tre', !!await vent(async () => await S(a, () => __FB.S.loggListe.length) === 3 && await S(b, () => __FB.S.loggListe.length) === 3));
  /* Begge står synlige hele tiden, som en PC på benken mens telefonen brukes. */
  await S(b, () => { window._tegnet = 0; new MutationObserver(() => window._tegnet++).observe(document.getElementById('innhold'), { childList: true }); });
  await S(a, () => { __FB.S.loggListe = __FB.S.loggListe.map(x => x.navn === 'Fra B' ? { ...x, notat: 'fra telefonen', endret: Date.now() } : x); __FB.S.hyd = 77; __FB.oppdater(); });
  ok('en åpen skjerm får nye data uten å lastes på nytt', !!await vent(() => S(b, () => __FB.S.hyd === 77 && __FB.S.loggListe.some(x => x.notat === 'fra telefonen')), 30000));
  await ro(a); await ro(b); await b.waitForTimeout(2000);
  const tegnet = await S(b, () => window._tegnet); await b.waitForTimeout(22000);
  ok('og tegnes ikke på nytt når det ikke er noe nytt', tegnet === await S(b, () => window._tegnet));
  await b.click('.kort:has-text("Fra B") button:has-text("Rediger")');
  await b.locator('#innhold textarea:visible').first().focus();
  await S(a, () => { __FB.S.hyd = 75; __FB.oppdater(); }); await ro(a); await b.waitForTimeout(23000);
  ok('den som skriver i et felt, blir ikke forstyrret', await S(b, () => __FB.S.hyd === 77 && document.activeElement.tagName === 'TEXTAREA'));
  await S(b, () => document.activeElement.blur());
  ok('men får det nye etterpå', !!await vent(() => S(b, () => __FB.S.hyd === 75), 30000));
  await b.click('button:has-text("Ferdig")');
  const stempel = async () => (await dok('brukere/' + uid)).fields.oppdatert.integerValue;
  await a.waitForTimeout(3500);
  const s1 = await stempel();
  for (let i = 0; i < 2; i++) { await fram(a); await fram(b); await a.waitForTimeout(1600); }
  ok('to enheter i ro skriver ikke til hverandre', s1 === await stempel(), [s1, await stempel()]);
  /* En eldre utgave av samme post skal ikke vinne over en nyere i skyen. */
  await S(a, () => { __FB.S.loggListe = __FB.S.loggListe.map(x => x.navn === 'Fra A' ? { ...x, notat: 'nyest', endret: Date.now() + 5000 } : x); __FB.oppdater(); });
  await vent(async () => JSON.stringify(await liste('brukere/' + uid + '/bak')).includes('nyest'));
  await S(b, () => { __FB.S.loggListe = __FB.S.loggListe.map(x => x.navn === 'Fra A' ? { ...x, notat: 'gammel', endret: Date.now() } : x); __FB.oppdater(); });
  ok('nyeste redigering vinner, også på enheten som tapte', !!await vent(() => S(b, () => __FB.S.loggListe.find(x => x.navn === 'Fra A').notat === 'nyest')));

  console.log('— Uten nett —');
  await b.context().setOffline(true);
  await legg(b, 'b1000000000004', 'Uten nett');
  ok('appen sier fra at skyen mangler', !!await vent(() => S(b, () => Sky.status().tilstand === 'feil')));
  await meny(b, 'Logg ut');
  ok('utlogging stoppes når loggen ikke er trygg', !!await vent(() => b.locator('text=Du er fortsatt innlogget').count()) && await S(b, () => __FB.S.loggListe.length) === 4);
  await b.context().setOffline(false);
  ok('sendes når nettet er tilbake', !!await vent(async () => (await liste('brukere/' + uid + '/bak')).length === 4, 25000));

  console.log('— Slette og hente tilbake —');
  await fram(a); await vent(() => S(a, () => __FB.S.loggListe.length === 4)); await ro(a);
  const kortF = a.locator('.kort:has-text("Første")').first();
  await kortF.locator('button:has-text("Slett")').click();
  await a.click('button:has-text("Slett baket")', { delay: 1500 });
  ok('slettet bak får gravstein, innholdet ligger', !!await vent(async () => { const d = await dok('brukere/' + uid + '/bak/b1000000000001'); return d.fields.slettet.integerValue && d.fields.json.stringValue.includes('Første'); }));
  await ro(b); await fram(b);
  ok('borte på den andre enheten', !!await vent(() => S(b, () => !__FB.S.loggListe.some(x => x.navn === 'Første'))));
  await a.click('button:has-text("Nylig slettet")'); await a.click('button:has-text("Hent tilbake")');
  ok('hentet tilbake med bildet', !!await vent(() => S(a, () => { const x = __FB.S.loggListe.find(x => x.navn === 'Første'); return x && x.bilder[0].sti; })));
  const bildeFinnes = () => S(a, async s => { await caches.delete('forgebakery-bilder'); return !!(await Sky.lastNedBilde(s)); }, sti);
  ok('bildefila finnes fortsatt', await bildeFinnes());
  await vent(async () => (await liste('brukere/' + uid + '/bak')).length === 5); await fram(b);
  ok('og på den andre enheten', !!await vent(() => S(b, () => __FB.S.loggListe.some(x => x.navn === 'Første'))));

  console.log('— Reglene: direkte forsøk utenom appen —');
  const token = p => p.evaluate(() => new Promise(r => { const q = indexedDB.open('firebaseLocalStorageDb'); q.onsuccess = () => { const g = q.result.transaction('firebaseLocalStorage').objectStore('firebaseLocalStorage').getAll(); g.onsuccess = () => r(g.result[0].value.stsTokenManager.accessToken); }; }));
  const [tA, tG] = [await token(a), await token(g)];
  const gjestUid = await S(g, () => JSON.parse(atob(''.concat('e30='))) && null) || JSON.parse(Buffer.from(tG.split('.')[1], 'base64url')).user_id;
  const kall = (t, m, s, felt) => fetch(FS + s, { method: m, headers: { Authorization: 'Bearer ' + t, 'Content-Type': 'application/json' }, body: felt ? JSON.stringify({ fields: felt }) : undefined }).then(r => r.status);
  const innst = { json: { stringValue: '{}' }, oppdatert: { integerValue: '1' } };
  ok('gjest leser ikke andres data', await kall(tG, 'GET', 'brukere/' + uid) === 403);
  ok('gjest lister ikke andres bak', await kall(tG, 'GET', 'brukere/' + uid + '/bak') === 403);
  ok('gjest skriver ikke, heller ikke hos seg selv', await kall(tG, 'PATCH', 'brukere/' + gjestUid, innst) === 403);
  ok('gjest gir ikke seg selv tilgang', await kall(tG, 'PATCH', 'tilgang/gjest@test.no', { admin: { booleanValue: false }, navn: { stringValue: '' }, lagt: { integerValue: '1' } }) === 403);
  ok('gjest ser ikke hvem som har tilgang', await kall(tG, 'GET', 'tilgang') === 403);
  const soknad = 'foresporsler/' + gjestUid;
  ok('gjest avslår ikke og endrer ikke søknaden', await kall(tG, 'PATCH', soknad + '?updateMask.fieldPaths=varslet', { varslet: { booleanValue: true } }) === 403);
  ok('gjest ser bare sin egen søknad', await kall(tG, 'GET', soknad) === 200 && await kall(tG, 'GET', 'foresporsler') === 403);
  ok('uten innlogging: ingenting', (await fetch(FS + 'brukere/' + uid)).status === 403);
  ok('eieren kan ikke slette baket for godt', await kall(tA, 'DELETE', 'brukere/' + uid + '/bak/b1000000000002') === 403);
  ok('eieren kan ikke vekke en gravstein', await kall(tA, 'PATCH', 'brukere/' + uid + '/bak/b1000000000001', { json: { stringValue: '{}' }, endret: { integerValue: '9' }, slettet: { nullValue: null } }) === 403);
  ok('eller tømme den før 30 dager', await kall(tA, 'PATCH', 'brukere/' + uid + '/bak/b1000000000001?updateMask.fieldPaths=json', { json: { stringValue: '' } }) === 403);
  ok('ukjente felt avvises', await kall(tA, 'PATCH', 'brukere/' + uid, { ...innst, x: { stringValue: 'y' } }) === 403);
  ok('for store tekster avvises', await kall(tA, 'PATCH', 'brukere/' + uid, { ...innst, json: { stringValue: 'x'.repeat(500001) } }) === 403);
  const lag = (t, s, type, n) => fetch('http://127.0.0.1:9199/v0/b/' + PRO + '.appspot.com/o?uploadType=media&name=' + encodeURIComponent(s), { method: 'POST', headers: { Authorization: 'Firebase ' + t, 'Content-Type': type }, body: Buffer.alloc(n) }).then(r => r.status);
  ok('gjest laster ikke opp bilder', await lag(tG, 'brukere/' + gjestUid + '/x.jpg', 'image/jpeg', 10) === 403);
  ok('eieren laster ikke opp til andre', await lag(tA, 'brukere/' + gjestUid + '/x.jpg', 'image/jpeg', 10) === 403);
  ok('bare JPEG', await lag(tA, 'brukere/' + uid + '/x.jpg', 'text/html', 10) === 403);
  ok('maks 3 MB', await lag(tA, 'brukere/' + uid + '/x.jpg', 'image/jpeg', 3 * 1024 * 1024 + 1) === 403);
  ok('gjest leser ikke andres bilder', (await fetch('http://127.0.0.1:9199/v0/b/' + PRO + '.appspot.com/o/' + encodeURIComponent('brukere/' + sti) + '?alt=media', { headers: { Authorization: 'Firebase ' + tG } })).status === 403);

  console.log('— Slippe inn og stenge ute —');
  /* Styres i Admin på forgeas.no. Her gjøres det samme direkte, med eierens egne rettigheter. */
  await a.route('https://forgeas.no/**', x => x.fulfill({ contentType: 'text/html', body: 'Admin' }));
  await meny(a, 'Hvem har tilgang');
  ok('«Hvem har tilgang» går til Admin på forgeas.no', !!await vent(() => a.url() === 'https://forgeas.no/#admin'));
  await a.goto(B + '#tilgang').catch(() => {});
  ok('den gamle lenka også', !!await vent(() => a.url() === 'https://forgeas.no/#admin'));
  await a.goto(B);
  const gi = { admin: { booleanValue: false }, navn: { stringValue: '' }, lagt: { integerValue: '1' } };
  ok('eieren kan slippe inn', await kall(tA, 'PATCH', 'tilgang/gjest@test.no', gi) === 200 && await kall(tA, 'DELETE', soknad) === 200);
  await vent(async () => (await liste('tilgang')).length === 2);
  ok('den som venter, slippes inn uten å gjøre noe', !!await vent(() => g.locator('button:has-text("Hopp over")').count(), 30000));
  ok('nye brukere får ikke se importen fra den gamle appen', await g.locator('text=den gamle appen').count() === 0);
  await g.click('button:has-text("Hopp over")');
  ok('gjesten er inne', !!await vent(() => g.locator('#bunnmeny > button').count().then(n => n === 7)));
  ok('med egen, tom logg', await S(g, () => __FB.S.loggListe.length) === 0);
  ok('gjesten styrer ikke tilgangen', await S(g, () => Sky.erAdmin()) === false);
  await kall(tA, 'DELETE', 'tilgang/gjest@test.no');
  ok('tilgangen er fjernet', !!await vent(async () => (await liste('tilgang')).length === 1));
  await g.reload();
  ok('og gjesten er ute igjen', !!await vent(() => g.locator('text=bare for inviterte').count()));

  console.log('— Sikkerhetskopi inn —');
  const rot = process.env.FB_EKSPORT;
  let gammel, gUid, bildeFil;
  if (rot) {
    const e = JSON.parse(fs.readFileSync(path.join(rot, 'supabase.json')));
    gammel = e.bakerstate[0].state; gUid = e.bakerstate[0].bruker_id; bildeFil = s => fs.readFileSync(path.join(rot, 'b/bakebilder', s));
  } else {
    gUid = 'gammel-uid';
    gammel = { brotype: 'grovbrod', antall: 4, vekt: 800, hyd: 76, favoritter: ['mel:x'], loggSlettet: ['b5'], oppdatert: 5,
      loggListe: [{ id: 'b1785597300000', navn: 'Gammelt bak', kar: 8, dato: '1.8.2026', grov: '0', hyd: '76', loft: 80, dose: '1', konto: gUid, bilder: [{ id: 'i1', sti: gUid + '/i1.jpg' }], brod: [{ metode: 'x', kommentar: '', bilder: [{ id: 'i2', sti: gUid + '/i2.jpg' }] }] }] };
    bildeFil = () => PNG;
  }
  const gBilder = new Set(); JSON.stringify(gammel.loggListe, (k, v) => { if (v && v.sti) gBilder.add(v.sti); return v; });
  const n = await enhet();
  await fetch(FS + 'tilgang?documentId=ny@test.no', { method: 'POST', headers: EIER, body: JSON.stringify({ fields: { admin: { booleanValue: true }, navn: { stringValue: '' }, lagt: { integerValue: '1' } } }) });
  await inn(n, 'ny', 'ny@test.no');
  ok('styreren ser heller ikke noen henting fra den gamle appen', await n.locator('text=den gamle appen').count() === 0);
  await n.click('button:has-text("Hopp over")'); await valg(n);
  const _bilder = {}; JSON.stringify(gammel.loggListe, (k, v) => { if (v && v.sti) _bilder[v.id] = 'data:image/jpeg;base64,' + bildeFil(v.sti).toString('base64'); return v; });
  const inne = path.join(require('os').tmpdir(), 'fb-inn.json'); fs.writeFileSync(inne, JSON.stringify({ ...gammel, _bilder }));
  await n.setInputFiles('input[aria-label="Velg sikkerhetskopi"]', inne);
  await n.click('.knapperad button:text-is("Alt")'); fs.unlinkSync(inne);   // leses av nettleseren i bakgrunnen
  await vent(() => S(n, a => __FB.S.loggListe.length === a, gammel.loggListe.length), 30000); await ro(n);
  const nUid = await S(n, () => Sky.bruker().id);
  const nBak = await vent(async () => { const l = await liste('brukere/' + nUid + '/bak'); return l.length && l; });
  const levende = nBak.filter(d => !d.fields.slettet.integerValue).map(d => JSON.parse(d.fields.json.stringValue));
  const nBilder = new Set(); JSON.stringify(levende, (k, v) => { if (v && v.sti) nBilder.add(v.sti); return v; });
  ok('bak: ' + gammel.loggListe.length + ' før, ' + levende.length + ' etter', levende.length === gammel.loggListe.length);
  ok('bilder: ' + gBilder.size + ' før, ' + nBilder.size + ' etter', nBilder.size === gBilder.size);
  const like = await S(n, async par => { let l = 0; await caches.delete('forgebakery-bilder'); for (const [s, str] of par) { const b = await Sky.lastNedBilde(s); if (b && btoa(String.fromCharCode(...new Uint8Array(await b.arrayBuffer()).slice(0, 5e4))) === str) l++; } return l; },
    [...gBilder].map(s => [nUid + '/' + s.split('/')[1], bildeFil(s).subarray(0, 5e4).toString('base64')]));
  ok('bildeinnholdet er likt byte for byte: ' + like, like === gBilder.size);
  const nS = await S(n, () => JSON.parse(JSON.stringify(__FB.S)));
  ok('favorittene er med: ' + nS.favoritter.length, gammel.favoritter.every(f => nS.favoritter.includes(f.includes(':') ? f : 'mel:' + f)));
  ok('innstillingene er med', nS.hyd === gammel.hyd && nS.antall === gammel.antall);
  const uten = p => { const { bilder, brod, konto, ...r } = p; return JSON.stringify(Object.entries(r).sort()); };
  ok('bakene er ellers uendret', gammel.loggListe.every(p => levende.some(q => uten(p) === uten(q))));

  console.log('— Sikkerhetskopi med bilder —');
  const [ned] = await Promise.all([n.waitForEvent('download'), n.click('button:has-text("Last ned kopi")')]);
  const fil = path.join(require('os').tmpdir(), 'fb-kopi.json'); await ned.saveAs(fil);
  const kopi = JSON.parse(fs.readFileSync(fil));
  ok('kopien har alle bildene', Object.keys(kopi._bilder).length === gBilder.size, Object.keys(kopi._bilder).length);
  await valg(a);
  await a.setInputFiles('input[aria-label="Velg sikkerhetskopi"]', fil); await a.click('button:has-text("Bare bakene")');
  ok('hentet inn på en annen konto, med bilder', !!await vent(() => S(a, u => { const l = __FB.S.loggListe; return l.length >= 5 && JSON.stringify(l).split('"sti":"' + u).length > 2 && !JSON.stringify(l).includes('"data":'); }, uid)));
  ok('bakene som var der, er der fortsatt', await S(a, () => ['Første', 'Fra A', 'Fra B', 'Uten nett'].every(x => __FB.S.loggListe.some(p => p.navn === x))));

  console.log('— Dele en oppskrift —');
  const lenke = await S(a, () => __FB.lagDelelenke('Søndagsbrød', { ...__FB.oppskriftAvtrykk(), hyd: 81, antall: 3 }));
  ok('lenka er kort nok til en melding', lenke.length < 900, lenke.length);
  const d = await enhet(); await d.goto(lenke); await d.reload();
  ok('kan leses uten innlogging', !!await vent(() => d.locator('h2:has-text("Søndagsbrød")').count()) && await d.locator('text=Mel totalt').count() === 1);
  await a.goto(lenke); await a.reload(); await a.waitForSelector('button:has-text("Bak denne")'); await a.click('button:has-text("Bak denne")');
  ok('«Bak denne» legger den inn', await S(a, () => __FB.S.hyd === 81 && __FB.S.antall === 3) && !a.url().includes('#'));
  await d.goto(B + '#oppskrift=zabcdef'); await d.reload();
  ok('ødelagt lenke gir beskjed', !!await vent(() => d.locator('text=Lenka er ufullstendig').count()));
  const ren = await S(d, () => __FB.rensOppskrift({ brotype: 'grovbrod', antall: 2, vekt: 1e9, hyd: 70, loggListe: [1], stekeProfil: '<img src=x>', heveplan: [{ navn: 'x', timer: 'a', miljo: 1 }] }));
  ok('ugyldige verdier slipper ikke inn', ren === null);

  console.log('— Avslag, og sletting før godkjenning —');
  const soker = async id => { const p = await enhet(); await trykkInn(p, id); await p.waitForSelector('text=Forespørselen er sendt fra ' + id); await vent(async () => (await liste('foresporsler')).some(d => d.fields.epost.stringValue === id + '@test.no')); return p; };
  const av = await soker('avslag'), an = await soker('angrer');
  const avs = (await liste('foresporsler')).find(d => d.fields.epost.stringValue === 'avslag@test.no');
  ok('eieren kan avslå', await kall(await token(a), 'PATCH', 'foresporsler/' + avs.name.split('/').pop() + '?updateMask.fieldPaths=avslatt', { avslatt: { booleanValue: true } }) === 200);
  await fram(av);
  ok('søkeren får vite det', !!await vent(() => av.locator('text=Du fikk ikke tilgang').count()));
  await bilde(an, 'venter'); await bilde(av, 'nei');
  await an.click('button:has-text("Slett forespørselen")');
  ok('den som venter, kan slette forespørselen og kontoen', !!await vent(async () => await an.locator('button:has-text("Logg inn med Google")').count() && !(await liste('foresporsler')).some(d => d.fields.epost.stringValue === 'angrer@test.no')));

  console.log('— Invitasjon til alle appene fra forgeas.no —');
  const legg1 = (kode, ms, brukt) => fetch(FS + 'invitasjoner?documentId=' + kode, { method: 'POST', headers: EIER, body: JSON.stringify({ fields: { utlop: { integerValue: String(Date.now() + ms) }, brukt: { integerValue: String(brukt || 0) } } }) });
  const k1 = Math.floor(Date.now() / 1e3 + 12096e2 - 3600).toString(16) + 'a'.repeat(24), gml = '60000000' + 'b'.repeat(24), full = 'f'.repeat(32);
  await legg1(k1, 9e8); await legg1(gml, -1e3); await legg1(full, 9e8, 10);
  const i = await enhet('#inn=' + k1);
  ok('forsiden sier hvem som inviterte, og koden er borte fra adressen', await i.locator('text=Bjørn har invitert deg').count() === 1 && !i.url().includes('inn='));
  await bilde(i, 'invitert');
  await trykkInn(i, 'invitert');
  ok('den inviterte kommer rett inn', !!await vent(() => i.locator('h1:has-text("Velkommen, invitert")').count()));
  await bilde(i, 'velkommen');
  const oppf = (await dok('tilgang/invitert@test.no')).fields;
  ok('uten admin, og koden er brukt én gang', oppf.admin.booleanValue === false && (await dok('invitasjoner/' + k1)).fields.brukt.integerValue === '1');
  ok('ingen forespørsel ligger igjen', !(await liste('foresporsler')).some(d => d.fields.epost.stringValue === 'invitert@test.no'));
  ok('samme person teller ikke to ganger', (await S(i, k => Sky.medKode(k), k1)).ugyldig === true);
  const u = await enhet('#inn=' + gml);
  ok('gammel invitasjon sier fra', await u.locator('text=Invitasjonen gjelder ikke lenger').count() === 1);
  await trykkInn(u, 'sen');
  ok('da blir det en vanlig forespørsel', !!await vent(() => u.locator('text=Venter på svar').count()) && !await dok('tilgang/sen@test.no'));
  for (const [navn, kode] of [['ukjent', 'd'.repeat(32)], ['utløpt', gml], ['oppbrukt', full]]) ok(navn + ' kode slipper ingen inn', (await S(u, k => Sky.medKode(k), kode)).ugyldig === true);
  const mc = await browser.newContext({ viewport: { width: 390, height: 844 }, userAgent: 'Mozilla/5.0 (Linux; Android 14; wv) Messenger', serviceWorkers: 'block' }), mp = await mc.newPage();
  await mc.addInitScript(() => { window.__FB_EMULATOR = true; }); await mp.goto(B + '#inn=' + k1); await mp.waitForSelector('text=Åpne i nettleseren');
  ok('i Messenger: åpne i nettleseren, med invitasjonen', (await mp.locator('a.btn-primary').getAttribute('href')).startsWith('intent://localhost:8123/#inn=' + k1 + '#Intent'));

  console.log('— Slette kontoen —');
  const k = await enhet();
  await fetch(FS + 'tilgang?documentId=kunde@test.no', { method: 'POST', headers: EIER, body: JSON.stringify({ fields: { admin: { booleanValue: false }, navn: { stringValue: '' }, lagt: { integerValue: '1' } } }) });
  await inn(k, 'kunde', 'kunde@test.no', 'Kunde'); await k.click('button:has-text("Hopp over")');
  const kUid = await S(k, () => Sky.bruker().id);
  await legg(k, 'b1000000000007', 'Kundens bak'); await legg(k, 'b1000000000008', 'Kundens andre');
  await logg(k); await k.locator('button:has-text("Rediger")').first().click();
  await k.setInputFiles('input[aria-label="Velg bilde"]', { name: 'x.png', mimeType: 'image/png', buffer: PNG });
  const kSti = await vent(() => S(k, () => (__FB.S.loggListe.map(x => x.bilder[0]).find(Boolean) || {}).sti));
  await vent(async () => (await liste('brukere/' + kUid + '/bak')).length === 2); await ro(k);
  const kBilde = () => fetch('http://127.0.0.1:9199/v0/b/' + PRO + '.appspot.com/o/' + encodeURIComponent('brukere/' + kSti), { headers: EIER }).then(r => r.status);
  ok('kunden har bak og bilde i skyen', (await liste('brukere/' + kUid + '/bak')).length === 2 && await kBilde() === 200);
  /* En økt fra i går skal ikke kunne slette noe, heller ikke utenom appen. */
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url'), tK = JSON.parse(Buffer.from((await token(k)).split('.')[1], 'base64url'));
  const medTid = min => b64({ alg: 'none', typ: 'JWT' }) + '.' + b64({ ...tK, auth_time: Math.floor(Date.now() / 1000) - min * 60 }) + '.';
  ok('gammel innlogging sletter ikke', await kall(medTid(30), 'DELETE', 'brukere/' + kUid + '/bak/b1000000000007') === 403);
  ok('fersk innlogging sletter ikke hos andre', await kall(medTid(1), 'DELETE', 'brukere/' + uid + '/bak/b1000000000002') === 403);
  ok('og ikke andres tilgang', await kall(medTid(1), 'DELETE', 'tilgang/eier@test.no') === 403);
  const eierFoer = (await liste('brukere/' + uid + '/bak')).length;
  await valg(k); await k.click('button:has-text("Slett kontoen")');
  await S(k, () => { Sky._testBekreft = async () => { throw { code: 'auth/popup-closed-by-user' }; }; });
  await k.click('.btn-fare', { delay: 1500 }); await k.waitForTimeout(500);
  ok('avbrutt bekreftelse sletter ingenting', (await liste('brukere/' + kUid + '/bak')).length === 2 && await k.locator('.btn-fare').count() === 1);
  await S(k, () => { Sky._testBekreft = () => Sky._testInnlogging('kunde', 'kunde@test.no', 'Kunde'); });
  await k.click('.btn-fare', { delay: 1500 });
  ok('kunden får bekreftet slettingen', !!await vent(() => k.locator('text=Kontoen og alt innholdet er slettet').count()), await k.locator('body').innerText().then(t => t.slice(-400)));
  ok('bakene, innstillingene og tilgangen er borte', !(await liste('brukere/' + kUid + '/bak')).length && !await dok('brukere/' + kUid) && !await dok('tilgang/kunde@test.no'));
  ok('bildet er borte', await kBilde() === 404);
  ok('ingenting ligger igjen på enheten', await S(k, () => !JSON.stringify(localStorage).includes('Kundens') && !__FB.S.loggListe.length));
  ok('ingen andres bak er rørt', (await liste('brukere/' + uid + '/bak')).length === eierFoer);
  await a.goto(B); await a.waitForSelector('#bunnmeny button'); await valg(a);
  ok('den som styrer appen, får ikke slettevalget', await a.locator('button:has-text("Slett kontoen")').count() === 0);

  console.log('— Utlogging —');
  await ro(a); await meny(a, 'Logg ut');
  ok('loggen er borte fra enheten', !!await vent(() => a.locator('button:has-text("Logg inn med Google")').count()) && await S(a, () => __FB.S.loggListe.length) === 0);
  ok('og bildene i mellomlageret', await S(a, () => caches.has('forgebakery-bilder')) === false);

  console.log('— To brukere på samme enhet —');
  {
  const gi = e => fetch(FS + 'tilgang?documentId=' + e, { method: 'POST', headers: EIER, body: JSON.stringify({ fields: { admin: { booleanValue: false }, navn: { stringValue: e }, lagt: { integerValue: '1' } } }) });
  for (const e of ['kari@test.no', 'ola@test.no', 'nils@test.no']) await gi(e);
  const sett = (p, hyd, fav, utkast) => S(p, ([hyd, fav, utkast]) => { Object.assign(__FB.S, { hyd, favoritter: [fav], kjokkenOk: true, lgNavn: utkast }); __FB.oppdater(); }, [hyd, fav, utkast]);
  const innstAv = async u => { const d = await dok('brukere/' + u); return d ? JSON.parse(d.fields.json.stringValue) : null; };
  const klarSom = (p, id) => vent(() => S(p, e => { const b = Sky.bruker(); return b && b.email === e && !localStorage.getItem('forgebakery.v2.uhentet') && ['lagret', 'klar'].includes(Sky.status().tilstand) && b.id; }, id + '@test.no'));
  const inne = async (p, id) => { await inn(p, id, id + '@test.no', id); return klarSom(p, id); };
  const utAv = async p => { await ro(p); await meny(p, 'Logg ut'); await p.waitForSelector('button:has-text("Logg inn med Google")'); };
  const tilstand = p => S(p, () => [__FB.S.hyd, __FB.S.favoritter.join(), __FB.S.lgNavn || '', __FB.S.loggListe.map(x => x.navn).join()].join('|'));

  const annen = await enhet();
  const ola = await inne(annen, 'ola'); await sett(annen, 68, 'mel:ola', ''); await vent(async () => (await innstAv(ola) || {}).hyd === 68);
  const d = await enhet();
  const kari = await inne(d, 'kari'); await sett(d, 81, 'mel:kari', 'Karis utkast'); await legg(d, 'b1000000000021', 'Karis bak');
  await utAv(d);
  const kariSky = await innstAv(kari);
  ok('innstillingene er sendt før utlogging, også rett etter en endring', kariSky && kariSky.hyd === 81 && kariSky.favoritter[0] === 'mel:kari');
  ok('og ligger ikke igjen på enheten', !(await S(d, () => localStorage.getItem('forgebakery.v2'))).includes('kari'));
  await inne(d, 'ola');
  ok('neste bruker får sine egne innstillinger', await tilstand(d) === '68|mel:ola||', await tilstand(d));
  await d.waitForTimeout(2500);
  const olaSky = await innstAv(ola);
  ok('og de er uendret i skyen', olaSky.hyd === 68 && olaSky.favoritter.join() === 'mel:ola' && !JSON.stringify(olaSky).includes('Karis') && !(await liste('brukere/' + ola + '/bak')).length, olaSky);
  await utAv(d);
  const nils = await inne(d, 'nils'); await d.waitForTimeout(2000);
  ok('en ny bruker starter fra standard', !JSON.stringify(await innstAv(nils) || {}).match(/mel:|Karis/) && await S(d, () => !__FB.S.favoritter.length && !__FB.S.loggListe.length));
  await S(d, () => { __FB.S.kjokkenOk = true; __FB.oppdater(); }); await utAv(d);
  await inne(d, 'kari');
  ok('den første får alt sitt tilbake', await tilstand(d) === '81|mel:kari|Karis utkast|Karis bak', await tilstand(d));

  /* Kontoen byttes uten utlogging, med endringer som ikke er sendt. */
  await ro(d);
  await S(d, () => { Sky.lagreOpp = () => {}; __FB.S.hyd = 83; __FB.S.loggListe = __FB.S.loggListe.concat([{ id: 'b1000000000022', laget: 1000000000022, endret: Date.now(), navn: 'Ikke sendt', kar: 5, dato: '2.1.2026', grov: '0', hyd: '70', loft: 80, dose: '1', bilder: [], konto: Sky.bruker().id }]); __FB.oppdater(); });
  await d.reload({ waitUntil: 'commit' }).catch(() => {});
  await d.waitForSelector('#bunnmeny button');
  ok('usendte endringer sendes ved neste oppstart', !!await vent(async () => (await innstAv(kari)).hyd === 83 && (await liste('brukere/' + kari + '/bak')).length === 2));
  await ro(d); await S(d, () => { Sky.lagreOpp = () => {}; __FB.S.hyd = 85; __FB.S.loggListe = __FB.S.loggListe.map(x => x.navn === 'Ikke sendt' ? { ...x, notat: 'usendt', endret: Date.now() + 1000 } : x); __FB.oppdater(); });
  await inne(d, 'ola');
  ok('bytte uten utlogging blander heller ikke', await tilstand(d) === '68|mel:ola||' && (await innstAv(ola)).hyd === 68, await tilstand(d));
  await d.reload(); await d.waitForSelector('#bunnmeny button'); await ro(d);
  ok('det som ikke var sendt, ligger ikke hos neste bruker', await tilstand(d) === '68|mel:ola||' && !(await liste('brukere/' + ola + '/bak')).length, await tilstand(d));
  await utAv(d); await inne(d, 'kari');
  ok('og sendes når eieren kommer tilbake', !!await vent(async () => (await innstAv(kari)).hyd === 85 && JSON.stringify(await liste('brukere/' + kari + '/bak')).includes('usendt')), await tilstand(d));

  /* Enheter uten stempel. */
  await gi('siri@test.no');
  const ny = await enhet();
  await sett(ny, 72, 'mel:uten', '');
  const siri = await inne(ny, 'siri');
  ok('oppsett gjort uten konto følger med inn i en ny konto', await tilstand(ny) === '72|mel:uten||' && !!await vent(async () => (await innstAv(siri) || {}).hyd === 72), await tilstand(ny));
  const arv = await enhet();
  await sett(arv, 90, 'mel:fremmed', ''); await S(arv, () => localStorage.setItem('forgebakery.v2.logg.annen', '{"poster":[],"slettet":[]}'));
  await inne(arv, 'ola'); await arv.waitForTimeout(2000);
  ok('en enhet der en annen har logget ut før, gjør ikke det', await tilstand(arv) === '68|mel:ola||' && (await innstAv(ola)).hyd === 68, await tilstand(arv));
  }

  ok('ingen JS-feil', !jsFeil.length, jsFeil);
  await browser.close();
  console.log(feil ? '\n' + feil + ' TESTER RØDE' : '\nALLE TESTER GRØNNE');
  process.exit(feil ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
