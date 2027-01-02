/* Felles innlogging gjennom forgeas.no. Her er forgeas.no en liten etterligning. Selve sidene der testes i btoreid/forgeas.
   Kjør først  npm run emulator  i verktoy/, så denne. Den har sin egen server, med de samme sikkerhetshodene som siden har ute. */
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const ROT = path.resolve(__dirname, '..'), A = 'http://localhost:8127', F = 'http://localhost:8128', PRO = 'demo-forge-bakery', R = Date.now().toString(36);
const EIER = { Authorization: 'Bearer owner', 'Content-Type': 'application/json' };
let feil = 0, nede = false;
const ok = (n, s, e) => { console.log((s ? '  ✓ ' : '  ✗ ') + n + (e !== undefined && !s ? ' — ' + JSON.stringify(e) : '')); if (!s) feil++; };
const TYP = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const CSP = /Content-Security-Policy", "value": "([^"]+)/.exec(fs.readFileSync(path.join(ROT, 'firebase.json'), 'utf8'))[1]
  .replace("frame-src 'self' https://forgeas.no", "frame-src 'self' http://127.0.0.1:9099 " + F).replace('connect-src', 'connect-src http://127.0.0.1:9099 http://127.0.0.1:8080 http://127.0.0.1:9199');
const app = http.createServer((q, r) => {
  const f = path.join(ROT, q.url.split('?')[0].replace(/\/$/, '/index.html'));
  if (!f.startsWith(ROT) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-security-policy', CSP); r.setHeader('content-type', TYP[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f));
}).listen(8127);
const SIDE = {
  '/bro.html': `<script>addEventListener('message',e=>{if(e.origin!=='${A}'||e.data.forge!==1)return;if(e.data.glem)localStorage.clear();parent.postMessage({forge:1,nr:e.data.nr,bevis:JSON.parse(localStorage.bevis||'null')},'${A}')})</script>`,
  '/inn.html': `<script>window.testInn=t=>{localStorage.bevis=JSON.stringify({token:t,laget:Date.now()});close()}</script>`
};
const forge = http.createServer((q, r) => { r.statusCode = nede ? 503 : 200; r.setHeader('content-type', 'text/html'); r.end(nede ? '' : SIDE[q.url] || ''); }).listen(8128);
const D = 'http://127.0.0.1:8080/v1/projects/' + PRO + '/databases/(default)/documents/', adr = id => id + R + '@test.no', bevis = id => JSON.stringify({ sub: id + R, email: adr(id), email_verified: true, name: 'Vera' });
const kontoer = async id => ((await (await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/projects/' + PRO + '/accounts:query', { method: 'POST', headers: EIER, body: '{}' })).json()).userInfo || []).filter(k => k.email === adr(id)).length;
const sokt = async id => JSON.stringify(await (await fetch(D + 'foresporsler?pageSize=300', { headers: EIER })).json()).includes(adr(id));
const rad = id => fetch(D + 'tilgang/' + adr(id), { method: 'PATCH', headers: EIER, body: JSON.stringify({ fields: { admin: { booleanValue: false }, navn: { stringValue: 'Vera' }, lagt: { integerValue: '1' } } }) });
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || '/opt/pw-browsers/chromium' });
  const ny = async () => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await c.addInitScript(f => { window.__FB_EMULATOR = true; window.__FB_DOR = f; }, F);
    const p = await c.newPage(); p.setDefaultTimeout(10000);
    p.on('pageerror', e => ok('sidefeil ' + e.message, false));
    p.on('console', m => /Content Security/.test(m.text()) && !/google/.test(m.text()) && ok('CSP ' + m.text().slice(0, 200), false));
    return p;
  };
  const KNAPP = '.g-knapp', INNE = '.oppsett-valg, #bunnmeny > button', ser = (p, s) => p.waitForSelector(s).then(() => true, () => false), uid = p => p.evaluate(() => Sky.bruker() && Sky.bruker().id);
  /* Logger inn på forgeas.no først, som om man kommer fra en annen app. */
  const innom = async (p, id) => { const q = await p.context().newPage(); await q.goto(F + '/inn.html'); await q.evaluate(t => { window.testInn(t); }, id ? bevis(id) : 'tull').catch(() => {}); if (!q.isClosed()) await q.close(); await p.goto(A + '/'); };
  const aapnet = async p => { await p.evaluate(() => { window.open = u => { window.aapnet = String(u); return null; }; }); await p.click(KNAPP); await p.waitForTimeout(600); return p.evaluate(() => window.aapnet || ''); };
  const borte = async p => { await p.waitForSelector(KNAPP); await p.reload(); await p.waitForSelector(KNAPP); await p.waitForTimeout(700); return !!await p.$(KNAPP); };

  /* Den som har konto fra før, beholder den. */
  await rad('a'); let p = await ny(); await p.goto(A + '/'); await p.waitForSelector(KNAPP);
  await p.evaluate(a => Sky._testInnlogging(...a), ['a' + R, adr('a'), 'Vera']); ok('inne med appens egen innlogging', await ser(p, INNE)); const foer = await uid(p);
  await p.evaluate(() => { Sky.loggUt(); }); await p.waitForSelector(KNAPP);
  let [v] = await Promise.all([p.waitForEvent('popup'), p.click(KNAPP)]); await v.waitForFunction(() => window.testInn);
  await p.waitForTimeout(5400); ok('knappen kan brukes igjen når vinduet blir stående', await p.isEnabled(KNAPP)); await v.close();
  [v] = await Promise.all([p.waitForEvent('popup'), p.click(KNAPP)]); await v.waitForFunction(() => window.testInn); ok('nytt trykk gir ingen feilmelding', !await p.$('.varsel.fare'));
  await v.evaluate(t => { window.testInn(t); }, bevis('a')).catch(() => {});
  ok('inne med felles innlogging', await ser(p, INNE)); ok('samme bruker som før', foer && await uid(p) === foer); ok('bare én konto', await kontoer('a') === 1); ok('vinduet lukker seg selv', v.isClosed() || await v.waitForEvent('close', { timeout: 5000 }).then(() => true, () => false));
  await p.reload(); ok('fortsatt inne etter ny lasting', await ser(p, INNE));
  await p.evaluate(() => { Sky.loggUt(); }); ok('utlogging holder, også når siden lastes på nytt', await borte(p)); await p.context().close();

  /* Har man nettopp logget inn på forgeas.no, kommer man rett inn, og slettet konto lages ikke på nytt. */
  await rad('b'); p = await ny(); await innom(p, 'b'); ok('rett inn uten å trykke', await ser(p, INNE));
  const svar = await p.evaluate(() => { Sky._testBekreft = async () => {}; return Sky.slettKonto(() => {}); }); ok('kontoen slettes', !svar.feil, svar); await borte(p); ok('og lages ikke på nytt', !await kontoer('b')); await p.context().close();

  /* Uten tilgang sendes ingen forespørsel før man ber om det, heller ikke etter et avbrutt trykk på innloggingen. */
  p = await ny(); await p.goto(A + '/'); await p.waitForSelector(KNAPP); await aapnet(p); await innom(p, 'c');
  ok('får spørsmålet om å be om tilgang', await ser(p, 'button:has-text("Be om tilgang")')); await p.waitForTimeout(500); ok('ingen forespørsel uten at man ber om det', !await sokt('c'));
  await p.click('button:has-text("Be om tilgang")'); await p.waitForSelector('button:has-text("Slett forespørselen")'); ok('forespørselen sendes når man trykker', await sokt('c'));
  await p.click('button:has-text("Slett forespørselen")'); await borte(p); ok('slettet forespørsel sletter også kontoen', !await kontoer('c') && !await sokt('c')); await p.context().close();

  /* Et ubrukelig bevis, eller forgeas.no nede: appens egen innlogging. */
  p = await ny(); await innom(p, ''); await p.waitForSelector(KNAPP); ok('virker ikke beviset, brukes appens egen', !/inn\.html/.test(await aapnet(p))); await p.context().close();
  nede = true; p = await ny(); await p.goto(A + '/'); ok('forsiden kommer når forgeas.no er nede', await ser(p, KNAPP)); ok('og appens egen innlogging brukes', !/inn\.html/.test(await aapnet(p)));
  await b.close(); app.close(); forge.close(); console.log(feil ? feil + ' feil' : 'Alt grønt'); process.exit(feil ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
