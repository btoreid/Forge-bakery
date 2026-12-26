/* Varsel på låst telefon: reglene i varsel/kjerne.js mot Firestore-emulatoren, og appen mot en
   etterligning av funksjonen på port 5001. Google-tjenestene (køen og utsendingen) er byttet ut.
   Kjør først  npm run emulator  i verktoy/ og  npm install  i varsel/. */
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
const http = require('http'), { chromium } = require('playwright');
const krev = m => require(require.resolve(m, { paths: [__dirname + '/../varsel'] }));
const { initializeApp } = krev('firebase-admin/app'), { getFirestore } = krev('firebase-admin/firestore');
const { planlegg, send, Feil } = require('../varsel/kjerne');
const PRO = 'demo-forge-bakery', EIER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
const db = getFirestore(initializeApp({ projectId: PRO }));
let feil = 0;
const ok = (n, s, e) => { console.log((s ? '  ✓ ' : '  ✗ ') + n + (e !== undefined && !s ? ' — ' + JSON.stringify(e) : '')); if (!s) feil++; };
const kaster = async (f, kode) => { try { await f(); return false; } catch (e) { return e.kode === kode; } };
const vent = async (f, ms = 10000) => { const t = Date.now(); let v; while (Date.now() - t < ms) { v = await f(); if (v) return v; await new Promise(r => setTimeout(r, 100)); } return v; };

(async () => {
  await fetch('http://127.0.0.1:9099/emulator/v1/projects/' + PRO + '/accounts', { method: 'DELETE', headers: EIER });
  await fetch('http://127.0.0.1:8080/emulator/v1/projects/' + PRO + '/databases/(default)/documents', { method: 'DELETE' });
  for (const e of ['a@test.no', 'kari@test.no']) await db.doc('tilgang/' + e).set({ admin: false, navn: '', lagt: 1 });

  console.log('— Reglene i serverkoden —');
  const T = Date.UTC(2026, 11, 26, 10), A = { uid: 'a', epost: 'A@test.no', bekreftet: true, leverandor: 'google.com' };
  let ko = []; const legg = async (o, tid) => { ko.push(o); };
  const pl = (b, naa = T, hvem = A) => planlegg(hvem, b, { db, ko: legg, naa });
  const T1 = 'enhet00001', T2 = 'enhet00002', post = (id, min) => ({ id, tekst: 'Nå: ' + id, tid: T + min * 60000 });
  ok('uten innlogging: nei', await kaster(() => pl({ enhet: T1 }, T, null), 'unauthenticated'));
  ok('ubekreftet e-post: nei', await kaster(() => pl({ enhet: T1 }, T, { ...A, bekreftet: false }), 'unauthenticated'));
  ok('konto uten tilgang: nei', await kaster(() => pl({ enhet: T1 }, T, { ...A, uid: 'x', epost: 'x@test.no' }), 'permission-denied'));
  ok('over 40 steg: nei', await kaster(() => pl({ enhet: T1, gruppe: 'plan', poster: Array.from({ length: 41 }, (_, i) => post('s' + i, i + 1)) }), 'invalid-argument'));
  ok('rar enhet, gruppe og tekst: nei', await kaster(() => pl({ enhet: '../a' }), 'invalid-argument') && await kaster(() => pl({ enhet: T1, gruppe: 'x', poster: [] }), 'invalid-argument')
    && await kaster(() => pl({ enhet: T1, gruppe: 'plan', poster: [{ id: 'a', tekst: 'x'.repeat(161), tid: T + 1 }] }), 'invalid-argument'));
  await pl({ enhet: T1, token: 'tok1' }); await pl({ enhet: T2, token: 'tok2' }, T + 1);
  await pl({ enhet: T1, gruppe: 'plan', poster: [post('gammel', -5), post('brett', 30), post('form', 60), { ...post('langt', 1), tid: T + 15 * 86400000 }] }, T + 2);
  ok('bare steg som gjenstår innen 14 dager havner i køen', ko.map(o => o.id).join() === 'brett,form', ko);
  const sendt = []; const til = async (tok, d) => { sendt.push(tok + ':' + d.id); };
  const s = (o, naa = o.tid, f = til) => send(o, { db, sendTil: f, naa });
  const [brett, form] = ko;
  await s(brett);
  ok('planen ringer på begge telefonene', sendt.sort().join() === 'tok1:brett,tok2:brett', sendt);
  sendt.length = 0; await pl({ enhet: T2, gruppe: 'plan', poster: [post('form', 90)] }, T + 3);
  ok('endret plan: det gamle varselet gjør ingenting', await s(form) === 'utgått' && !sendt.length);
  ok('for sent varsel sendes ikke', await s(ko[2], ko[2].tid + 46 * 60000) === 'for sent' && !sendt.length);
  await pl({ enhet: T1, gruppe: 'timere', poster: [post('t1', 5)] }, T + 4); await s(ko[3]);
  ok('en timer ringer bare på sin egen telefon', sendt.join() === 'tok1:t1', sendt);
  sendt.length = 0;
  const doed = async (tok, d) => { if (tok === 'tok2') throw Object.assign(new Error('x'), { code: 'messaging/registration-token-not-registered' }); sendt.push(tok); };
  await s(ko[2], ko[2].tid, doed);
  ok('en avinstallert telefon ryddes bort, den andre ringer', sendt.join() === 'tok1' && Object.keys((await db.doc('varsler/a').get()).data().enheter).join() === T1);
  let kastet = false; try { await s(ko[2], ko[2].tid, async () => { throw Object.assign(new Error(), { code: 'messaging/server-unavailable' }); }); } catch (e) { kastet = true; }
  ok('feil hos Google gir nytt forsøk, og telefonen beholdes', kastet && Object.keys((await db.doc('varsler/a').get()).data().enheter).length === 1);
  await pl({ enhet: 'nyenhet001', token: 'tok1' }, T + 5);
  ok('samme telefon meldt inn på nytt ringer ikke dobbelt', Object.keys((await db.doc('varsler/a').get()).data().enheter).join() === 'nyenhet001');
  for (let i = 0; i < 7; i++) await pl({ enhet: 'enhetnr' + i + 'aa', token: 'tk' + i }, T + 10 + i);
  ok('høyst fem telefoner', Object.keys((await db.doc('varsler/a').get()).data().enheter).length === 5);
  const full = Array.from({ length: 40 }, (_, i) => post('s' + i, i + 1)); let stopp = 0;
  for (let i = 0; i < 12 && !stopp; i++) if (await kaster(() => pl({ enhet: T1, gruppe: 'plan', poster: full }, T + 100 + i), 'resource-exhausted')) stopp = i;
  ok('dagens grense stopper misbruk, og ny dag åpner igjen', stopp > 5 && stopp < 11 && !!(await pl({ enhet: T1, gruppe: 'plan', poster: [post('s', 2000)] }, T + 86400000)), stopp);

  console.log('— Appen —');
  const kall = []; let nede = false; ko = [];
  const server = http.createServer((q, r) => {
    const hode = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Content-Type': 'application/json' };
    if (q.method === 'OPTIONS') { r.writeHead(204, hode); return r.end(); }
    let t = ''; q.on('data', x => t += x).on('end', async () => {
      const d = JSON.parse(t).data, c = JSON.parse(Buffer.from(q.headers.authorization.split('.')[1], 'base64url'));
      if (nede) { r.writeHead(503, hode); return r.end('{}'); }
      kall.push(d);
      try { await planlegg({ uid: c.user_id, epost: c.email, bekreftet: c.email_verified, leverandor: c.firebase.sign_in_provider }, d, { db, ko: legg }); r.writeHead(200, hode); r.end('{"result":{}}'); }
      catch (e) { r.writeHead(e instanceof Feil ? 403 : 500, hode); r.end(JSON.stringify({ error: { status: String(e.kode).toUpperCase().replace(/-/g, '_') } })); }
    });
  }).listen(5001);
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' });
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await c.addInitScript(() => {
    window.__FB_EMULATOR = true;
    let t = 'default';
    window.Notification = function () {}; Object.defineProperty(Notification, 'permission', { get: () => t });
    Notification.requestPermission = async () => (t = 'granted');
  });
  const p = await c.newPage(), js = []; p.on('pageerror', e => js.push(String(e)));
  await p.goto('http://localhost:8123/'); await p.waitForSelector('.port');
  await p.evaluate(() => { Sky._testToken = async () => 'telefon1'; return Sky._testInnlogging('kari', 'kari@test.no', 'Kari'); });
  await p.click('button:has-text("Lag oppskriften")');
  await p.click('#bunnmeny button:has-text("Prosess")');
  ok('ingenting sendes før man ber om det', kall.length === 0);
  await p.click('button:has-text("Varsle meg ved hvert steg")');
  const planer = () => kall.filter(k => k.gruppe === 'plan');
  ok('ett trykk melder telefonen inn og sender planen', !!await vent(() => planer().length === 1 && planer()[0].poster.length > 4), kall);
  ok('ferdigtidspunktet er låst', await p.evaluate(() => __FB.S.ferdigMs > Date.now()));
  ok('kortet sier at varslene er på', await p.locator('text=Telefonen varsler deg ved hvert steg').count() === 1);
  const uid = await p.evaluate(() => Sky.bruker().id), n = planer()[0].poster.length;
  await p.evaluate(() => { __FB.oppdater(); __FB.oppdater(); }); await p.waitForTimeout(2200);
  ok('uendret plan sendes ikke på nytt', planer().length === 1);
  const jeg = planer()[0].poster[0].id;
  await p.evaluate(id => { __FB.S.stegKvitt = { [id]: { ok: Date.now() } }; __FB.oppdater(); }, jeg);
  ok('fullført steg varsles ikke', !!await vent(() => planer().length === 2 && planer()[1].poster.length === n - 1 && !planer()[1].poster.some(x => x.id === jeg)));
  nede = true; await p.evaluate(() => { __FB.S.ferdigMs += 3600000; __FB.oppdater(); });
  ok('er tjenesten nede, står det på skjermen', await vent(() => p.locator('text=Varseltjenesten svarer ikke akkurat nå').count()) === 1);
  nede = false; await p.evaluate(() => dispatchEvent(new Event('online')));
  ok('og planen sendes når den er oppe igjen', !!await vent(() => planer().length === 3));
  await p.evaluate(() => __FB.startTimer('Stek', 10));
  ok('en timer legges i køen', !!await vent(() => kall.some(k => k.gruppe === 'timere' && k.poster.length === 1 && /Stek/.test(k.poster[0].tekst))));
  await p.click('button:has-text("Send et prøvevarsel")');
  ok('prøvevarselet sendes', !!await vent(() => kall.some(k => k.gruppe === 'prove')) && await vent(() => p.locator('text=Lås telefonen nå').count()) === 1);
  ok('ingen andre får lese eller skrive varslene', await p.evaluate(async uid => {
    const F = FirebaseSDK, db = F.getFirestore(), r = F.doc(db, 'varsler', uid); let nei = 0;
    for (const f of [() => F.getDoc(r), () => F.setDoc(r, { rev: {} }), () => F.getDoc(F.doc(db, 'varsler', 'a'))]) try { await f(); } catch (e) { nei++; }
    return nei === 3; }, uid));
  await p.click('.info-boks button:has-text("Slå av")');
  ok('slå av tømmer planen', !!await vent(() => planer().length === 4 && planer()[3].poster.length === 0));
  ok('ingen sidelengs rulling på 320 px', await (async () => { await p.setViewportSize({ width: 320, height: 700 }); const r = await p.evaluate(() => { const i = document.getElementById('innhold'); return i.scrollWidth <= i.clientWidth + 1; }); await p.setViewportSize({ width: 390, height: 844 }); return r; })());
  await p.evaluate(() => { Sky._testBekreft = async () => {}; });
  ok('sletting av kontoen fjerner varslene også', (await db.doc('varsler/' + uid).get()).exists && !(await p.evaluate(() => Sky.slettKonto(() => {}))).feil && !(await db.doc('varsler/' + uid).get()).exists);
  ok('ingen JS-feil', js.length === 0, js);
  await b.close(); server.close();
  console.log(feil ? '\n' + feil + ' TESTER RØDE' : '\nALLE TESTER GRØNNE');
  process.exit(feil ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
