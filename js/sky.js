/* ============================================================
   FORGE BAKERY — SKY (innlogging + synk mot Firebase)
   ============================================================
   Prinsippet er «lokalt først»:
     - localStorage er sannheten mens appen brukes. Alt virker uten nett.
     - Er man innlogget, speiles endringene til Firestore, og hentes ned
       ved innlogging, når appen hentes fram igjen, og innen et halvt minutt
       når en annen enhet har lagret noe (se harNytt).

   Slik ligger dataene:
     brukere/{uid}               innstillingene (JSON-tekst) + `oppdatert`
     brukere/{uid}/bak/{id}      ETT dokument per bak: json, endret, slettet
     maskinkalibrering/{maskin}  delte målinger
     tilgang/{epost}             hvem som får bruke appen ({admin, navn})
     invitasjoner/{kode}         invitasjon fra forgeas.no, legges inn av skriptet ({utlop, brukt})
     foresporsler/{uid}          noen har bedt om tilgang ({epost, navn, laget, varslet, avslatt})
     varsler/{uid}               telefonene som skal varsles (bare serverkoden i varsel/ skriver)
     Storage: brukere/{uid}/{bilde}.jpg

   Hver bak er et eget dokument med vilje: to enheter som logger hvert sitt bak
   skriver da aldri over hverandre, og et bak kan ikke forsvinne fordi en annen
   enhet mangler det. Fravær sletter ingenting. Bare en gravstein
   (`loggSlettet`) gjør det, og da ligger innholdet igjen i 30 dager.

   Hvem som får lese og skrive hva, avgjøres av firestore.rules og
   storage.rules. Det som står her er bare til visning.
   ============================================================ */
(function () {
'use strict';

const F = window.FirebaseSDK;
const ANGREFRIST = 30 * 24 * 3600 * 1000;
const BILDECACHE = 'forgebakery-bilder';
const TILGANG_LAGER = 'forgebakery.v2.tilgang';

let auth = null, db = null, lager = null;
let inn = null;                 // felles innlogging gjennom forgeas.no
let konto = null;               // innlogget hos Google (kan mangle tilgang)
let tilgang = null;             // null = ukjent | {ok, admin, sendt, avslatt}
let sesjonSjekket = false;
let sisteFeil = null;
let synkStatus = 'av';          // av | klar | synker | lagret | feil
const lyttere = [], foreldetLyttere = [];

/* Det vi vet ligger i skyen: brukes til å sende bare det som er endret. */
let kjentInnst = null, kjentBak = new Map();

function varsle() { lyttere.forEach(f => { try { f(); } catch (e) {} }); }
const epostId = e => String(e || '').trim().toLowerCase();

function init() {
  if (!F || !window.FB_CONFIG) return;
  const lokalt = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const emu = lokalt && window.__FB_EMULATOR;
  if (location.protocol === 'file:') return;
  try {
    const app = F.initializeApp(emu ? Object.assign({}, window.FB_CONFIG, { projectId: 'demo-forge-bakery', storageBucket: 'demo-forge-bakery.appspot.com' }) : window.FB_CONFIG);
    fbApp = app;
    if (emu) varselUrl = 'http://127.0.0.1:5001/varselPlan';
    auth = F.initializeAuth(app, {
      persistence: [F.indexedDBLocalPersistence, F.browserLocalPersistence],
      popupRedirectResolver: F.browserPopupRedirectResolver
    });
    /* Virker den ikke, brukes appens egen innlogging. Lokalt er den av, så testene ikke spør forgeas.no. */
    inn = F.dorInn(lokalt ? window.__FB_DOR : window.FB_CONFIG.dor, { inne: () => auth.currentUser, medBevis: t => F.signInWithCredential(auth, F.GoogleAuthProvider.credential(t)) });
    db = F.getFirestore(app);
    lager = F.getStorage(app);
    lager.maxOperationRetryTime = lager.maxUploadRetryTime = 20000;
    if (emu) {
      F.connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      F.connectFirestoreEmulator(db, '127.0.0.1', 8080);
      F.connectStorageEmulator(lager, '127.0.0.1', 9199);
      window.Sky._testInnlogging = (sub, email, navn) => F.signInWithCredential(auth,
        F.GoogleAuthProvider.credential(JSON.stringify({ sub, email, name: navn || sub, email_verified: true })));
    }
  } catch (e) { auth = null; sesjonSjekket = true; return; }

  /* Henger nettet, skal ingen bli stående på oppstartsbildet. */
  setTimeout(() => { if (!sesjonSjekket) { sesjonSjekket = true; varsle(); } }, 6000);
  let hadde = false;
  F.onAuthStateChanged(auth, async u => {
    /* Har man nettopp logget inn på forgeas.no eller i en annen app, kommer man rett inn. */
    if (u) hadde = true; else if (!hadde && await inn.rett()) return;
    const foer = konto && konto.uid;
    konto = u || null;
    if (!konto || konto.uid !== foer) { kjentInnst = null; kjentBak = new Map(); tilgang = null; stoppKo(); }
    if (!konto) { synkStatus = 'av'; sesjonSjekket = true; varsle(); return; }
    synkStatus = 'klar';
    /* Tilgangen huskes, så appen åpner uten nett. Den sjekkes likevel hver gang. */
    const husket = lesTilgang(konto.uid);
    if (husket) { tilgang = husket; sesjonSjekket = true; varsle(); }
    await sjekkTilgang();
    sesjonSjekket = true;
    varsle();
  });
}

/* ---------- Tilgang ---------- */
function lesTilgang(uid) {
  try { const o = JSON.parse(localStorage.getItem(TILGANG_LAGER)); return o && o.uid === uid && o.ok ? { ok: true, admin: !!o.admin } : null; }
  catch (e) { return null; }
}
/* `stille` = sjekken appen gjør av seg selv: tegner bare på nytt når svaret er nytt. */
async function sjekkTilgang(stille) {
  if (!konto) return;
  const uid = konto.uid, foer = JSON.stringify(tilgang);
  try {
    const d = await F.getDoc(F.doc(db, 'tilgang', epostId(konto.email)));
    if (!konto || konto.uid !== uid) return;
    const f = d.exists() ? null : (await F.getDoc(F.doc(db, 'foresporsler', uid))).data();
    if (!konto || konto.uid !== uid) return;
    sisteFeil = null;
    tilgang = { ok: d.exists(), admin: d.exists() && d.data().admin === true, sendt: !!f, avslatt: !!(f && f.avslatt), apper: String((d.exists() && d.data().apper) || '') };
    try {
      if (tilgang.ok) localStorage.setItem(TILGANG_LAGER, JSON.stringify({ uid, ok: true, admin: tilgang.admin, apper: tilgang.apper }));
      else localStorage.removeItem(TILGANG_LAGER);
    } catch (e) {}
  } catch (e) {
    /* Bare et vellykket oppslag kan ta tilgangen fra noen. Nettglipp og en
       midlertidig stengt sky skal ikke låse folk ute av sine egne data. */
    if (!tilgang) sisteFeil = norsk(e);
  }
  if (!stille || JSON.stringify(tilgang) !== foer) varsle();
}
async function beOmTilgang() {
  if (!konto) return { feil: 'Du må være logget inn.' };
  inn.selv();
  try {
    await F.setDoc(F.doc(db, 'foresporsler', konto.uid),
      { epost: epostId(konto.email), navn: String(konto.displayName || '').slice(0, 100), laget: Date.now(), varslet: false });
  } catch (e) { return { feil: norsk(e) }; }
  await sjekkTilgang();
  return {};
}
/* Invitasjon fra forgeas.no: den som har koden, legger seg selv inn. Reglene teller og sjekker fristen. */
async function medKode(kode) {
  if (!konto) return { feil: 'Du må være logget inn.' };
  const uid = konto.uid;
  try {
    await F.runTransaction(db, async t => {
      const r = F.doc(db, 'invitasjoner', kode), d = await t.get(r);
      if (!d.exists()) throw { code: 'permission-denied' };
      t.set(F.doc(db, 'tilgang', epostId(konto.email)), { admin: false, navn: String(konto.displayName || '').slice(0, 100), lagt: Date.now(), inn: kode });
      t.update(r, { brukt: d.data().brukt + 1 });
    });
  } catch (e) { return { feil: norsk(e), ugyldig: /permission-denied/.test((e && e.code) || '') }; }
  await F.deleteDoc(F.doc(db, 'foresporsler', uid)).catch(() => {});
  await sjekkTilgang();
  return {};
}
/* Kontoen er tom, og slettes også når Google tillater det uten ny innlogging. */
async function trekk() {
  const u = auth && auth.currentUser;
  if (!u) return {};
  try { await F.deleteDoc(F.doc(db, 'foresporsler', u.uid)); } catch (e) { return { feil: norsk(e) }; }
  await inn.ut();
  await F.deleteUser(u).catch(loggUt);
  return {};
}
async function proevIgjen() { sisteFeil = null; await sjekkTilgang(); }
const erAdmin = () => !!(bruker() && tilgang.admin);
async function hentTilganger() {
  if (!erAdmin()) return { feil: 'Bare den som styrer appen kan se dette.' };
  try {
    const [t, f] = await Promise.all([F.getDocs(F.collection(db, 'tilgang')), F.getDocs(F.collection(db, 'foresporsler'))]);
    const godkjente = t.docs.map(d => ({ epost: d.id, navn: d.data().navn || '', admin: d.data().admin === true }));
    const har = new Set(godkjente.map(g => g.epost));
    return { godkjente, venter: f.docs.map(d => Object.assign({ id: d.id }, d.data())).filter(x => !har.has(x.epost)) };
  } catch (e) { return { feil: norsk(e) }; }
}
async function giTilgang(epost, navn, sporsmalId) {
  const id = epostId(epost);
  if (!/^[^\s@\/]+@[^\s@\/]+\.[^\s@\/]+$/.test(id)) return { feil: 'Skriv en gyldig e-postadresse.' };
  try {
    await F.setDoc(F.doc(db, 'tilgang', id), { admin: false, navn: String(navn || '').slice(0, 100), lagt: Date.now() });
    if (sporsmalId) await F.deleteDoc(F.doc(db, 'foresporsler', sporsmalId)).catch(() => {});
    return {};
  } catch (e) { return { feil: norsk(e) }; }
}
/* Kontoen og søknaden slettes av skriptet på eierens konto, innen noen minutter. */
async function avslaa(sporsmalId) {
  try { await F.setDoc(F.doc(db, 'foresporsler', sporsmalId), { avslatt: true }, { merge: true }); return {}; } catch (e) { return { feil: norsk(e) }; }
}
/* Dataene til personen røres ikke: får hen tilgang igjen, er alt der. */
async function fjernTilgang(epost) {
  try { await F.deleteDoc(F.doc(db, 'tilgang', epostId(epost))); return {}; } catch (e) { return { feil: norsk(e) }; }
}

/* ---------- Slette kontoen ----------
   Reglene krever en fersk innlogging (10 minutter), så verken et feiltrykk
   eller en gammel økt på en glemt enhet kan slette noe. Tilgangen fjernes nest
   sist: stopper det underveis, kan man prøve igjen. */
async function slettKonto(si) {
  const u = auth && auth.currentUser;
  if (!konto || !tilgang || !u) return { feil: 'Du må være logget inn.' };
  if (erAdmin()) return { feil: 'Den som styrer appen, kan ikke slette kontoen sin herfra.' };
  try {
    if (window.Sky._testBekreft) await window.Sky._testBekreft();
    else {
      const p = new F.GoogleAuthProvider();
      p.setCustomParameters({ login_hint: u.email });
      await F.reauthenticateWithPopup(u, p);
    }
    await u.getIdToken(true);
  } catch (e) { return { feil: norsk(e) }; }
  const uid = u.uid, bolker = async (liste, jobb) => { for (let i = 0; i < liste.length; i += 10) await Promise.all(liste.slice(i, i + 10).map(jobb)); };
  stoppKo(); if (paaGang) await paaGang;
  try {
    si('Sletter bildene …');
    await bolker((await F.listAll(F.ref(lager, 'brukere/' + uid))).items, r => F.deleteObject(r));
    si('Sletter bakeloggen …');
    await bolker((await F.getDocs(F.collection(db, 'brukere', uid, 'bak'))).docs, d => F.deleteDoc(d.ref));
    await F.deleteDoc(F.doc(db, 'varsler', uid));
    if (!window.Sky._testToken) try { if (localStorage.getItem('forgebakery.v2.varsel')) await F.deleteToken(F.getMessaging(fbApp)); } catch (e) {}
    try { localStorage.removeItem('forgebakery.v2.varsel'); } catch (e) {}
    await F.deleteDoc(innstRef());
    await F.deleteDoc(F.doc(db, 'foresporsler', uid));
    await F.deleteDoc(F.doc(db, 'tilgang', epostId(u.email)));
    si('Sletter kontoen …');
    await inn.ut();
    await F.deleteUser(u);
  } catch (e) { return { feil: 'Ikke alt ble slettet. ' + norsk(e) }; }
  try { localStorage.removeItem(TILGANG_LAGER); await caches.delete(BILDECACHE); } catch (e) {}
  return {};
}

/* ---------- Feilmeldinger på norsk ---------- */
function norsk(feil) {
  const k = String((feil && feil.code) || ''), m = String((feil && feil.message) || feil || '');
  if (/popup-closed|cancelled-popup|user-cancelled/.test(k)) return 'Innloggingen ble avbrutt.';
  if (/popup-blocked/.test(k)) return 'Nettleseren stoppet innloggingsvinduet. Tillat sprettoppvinduer for denne siden, og prøv igjen.';
  if (/unauthorized-domain/.test(k)) return 'Denne nettadressen er ikke godkjent for innlogging.';
  if (/too-many-requests/.test(k)) return 'For mange forsøk. Vent litt og prøv igjen.';
  if (/network|unavailable|retry-limit|deadline|cancelled$/.test(k) || /failed to fetch|networkerror|load failed/i.test(m) || navigator.onLine === false)
    return 'Det gikk ikke. Sjekk nettet og prøv igjen. Alt du gjør, er lagret på denne enheten og sendes når du har nett.';
  if (/permission-denied|unauthorized$|unauthenticated/.test(k)) return 'Det har du ikke lov til. Alt du gjør, er lagret på denne enheten.';
  if (/resource-exhausted|quota/.test(k)) return 'Det gikk ikke akkurat nå. Alt du gjør, er lagret på denne enheten og sendes senere.';
  if (k) console.warn('Forge Bakery:', k);
  return /^auth\//.test(k) ? 'Innloggingen virket ikke. Prøv igjen.' : 'Det gikk ikke. Prøv igjen.';
}

/* ---------- Konto ---------- */
async function loggInnGoogle() {
  if (!auth) return { feil: 'Innlogging virker ikke i denne nettleseren.' };
  try {
    const felles = inn.fraKlikk();
    if (felles) { await felles; return {}; }
    const p = new F.GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    await F.signInWithPopup(auth, p);
    return {};
  } catch (e) { return { feil: norsk(e), avbrutt: /popup-closed|cancelled-popup|user-cancelled/.test((e && e.code) || '') }; }
}
async function loggUt() {
  stoppKo();
  await Promise.race([glemVarsel(), new Promise(f => setTimeout(f, 4000))]);
  try { localStorage.removeItem(TILGANG_LAGER); } catch (e) {}
  try { await caches.delete(BILDECACHE); } catch (e) {}
  if (auth) { await inn.ut(); await F.signOut(auth); }
}

/* ---------- Delt maskinkalibrering ----------
   Friksjonstallene i appen er klasseanslag. Én ekte måling skal komme alle med
   samme maskin til gode. Alle med tilgang leser, bare admin skriver (reglene). */
async function hentKalibreringer() {
  if (!bruker()) return null;
  try {
    const s = await F.getDocs(F.collection(db, 'maskinkalibrering'));
    const ut = {};
    s.docs.forEach(d => { const x = d.data(); ut[d.id] = { maskin_id: d.id, friksjon: x.friksjon, deigvekt: x.deigvekt, oppdatert: x.oppdatert }; });
    return ut;
  } catch (e) { return null; }
}
async function lagreKalibrering(maskinId, friksjon, deigvekt) {
  if (!bruker()) return { feil: 'Ikke innlogget.' };
  try {
    await F.setDoc(F.doc(db, 'maskinkalibrering', maskinId), { friksjon: +friksjon, deigvekt: deigvekt == null ? null : +deigvekt, oppdatert: Date.now() });
    return { melding: 'Kalibreringen er delt.' };
  } catch (e) { return { feil: norsk(e) }; }
}

/* ---------- Bilder ----------
   `sti` er «uid/bilde.jpg». Hentede bilder legges i nettleserens Cache Storage,
   så loggen viser dem uten nett og uten å laste dem ned på nytt. */
const fil = sti => F.ref(lager, 'brukere/' + sti);
const cacheNokkel = sti => location.origin + '/_bilder/' + sti;
async function huskBilde(sti, blob) {
  try { const c = await caches.open(BILDECACHE); await c.put(cacheNokkel(sti), new Response(blob, { headers: { 'Content-Type': 'image/jpeg' } })); } catch (e) {}
}
async function lastOppBilde(sti, blob) {
  if (!bruker()) return { feil: 'Ikke innlogget.' };
  try {
    const svar = await F.uploadBytes(fil(sti), blob, { contentType: 'image/jpeg', cacheControl: 'private, max-age=31536000' });
    await huskBilde(sti, blob);
    return { bytes: svar.metadata.size };
  } catch (e) { return { feil: norsk(e) }; }
}
async function lastNedBilde(sti) {
  if (!bruker()) return null;
  try { const t = await (await caches.open(BILDECACHE)).match(cacheNokkel(sti)); if (t) return await t.blob(); } catch (e) {}
  try {
    const b = await F.getBlob(fil(sti));
    await huskBilde(sti, b);
    return b;
  } catch (e) { return null; }
}
/* Beste forsøk: feiler det, ligger fila igjen. Bøtta tar vare på slettede
   filer i 30 dager (versjonering), så et feiltrykk kan rettes. */
async function slettBilder(stier) {
  if (!bruker() || !Array.isArray(stier)) return;
  for (const s of stier) {
    try { await F.deleteObject(fil(s)); } catch (e) {}
    try { await (await caches.open(BILDECACHE)).delete(cacheNokkel(s)); } catch (e) {}
  }
}

/* ---------- Varsler til låst telefon ----------
   Telefonen får en adresse (token) hos Google, og serverkoden i varsel/ sender
   til den når et steg er klart. Se varsel/kjerne.js for grensene. */
const VARSEL_ER_UTE = true;    // false skjuler knappen, for eksempel hvis varsel/ må tas ned
const ENHET_LAGER = 'forgebakery.v2.enhet';
let fbApp = null, varselUrl = 'https://europe-west1-forge-bakery.cloudfunctions.net/varselPlan';
function enhetId() {
  let id = null;
  try { id = localStorage.getItem(ENHET_LAGER); } catch (e) {}
  if (!id) {
    id = [...crypto.getRandomValues(new Uint8Array(10))].map(b => b.toString(16).padStart(2, '0')).join('');
    try { localStorage.setItem(ENHET_LAGER, id); } catch (e) {}
  }
  return id;
}
async function varselStottes() {
  if (window.Sky._testToken) return true;
  if (!VARSEL_ER_UTE) return false;
  try { return !!fbApp && await F.isSupported(); } catch (e) { return false; }
}
async function varselToken() {
  if (window.Sky._testToken) return window.Sky._testToken();
  return F.getToken(F.getMessaging(fbApp), { serviceWorkerRegistration: await navigator.serviceWorker.ready });
}
async function sendVarsel(innhold) {
  if (!bruker()) return { feil: 'Ikke innlogget.' };
  try {
    const svar = await fetch(varselUrl, {
      method: 'POST', keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await auth.currentUser.getIdToken() },
      body: JSON.stringify({ data: Object.assign({ enhet: enhetId() }, innhold) })
    });
    const j = await svar.json().catch(() => ({}));
    if (svar.ok) return {};
    const st = (j.error && j.error.status) || '';
    return { feil: st === 'RESOURCE_EXHAUSTED' ? 'Du har nådd dagens grense for varsler.' : 'Varseltjenesten svarer ikke akkurat nå.', midlertidig: st !== 'RESOURCE_EXHAUSTED' };
  } catch (e) { return { feil: 'Får ikke kontakt med varseltjenesten. Prøver igjen når du har nett.', midlertidig: true }; }
}
/* Telefonen skal slutte å ringe for en konto som er logget ut av den. */
async function glemVarsel() {
  let harBrukt = false;
  try { harBrukt = !!localStorage.getItem('forgebakery.v2.varsel'); localStorage.removeItem('forgebakery.v2.varsel'); } catch (e) {}
  if (!harBrukt) return;
  await sendVarsel({ token: null });
  if (!window.Sky._testToken) try { await F.deleteToken(F.getMessaging(fbApp)); } catch (e) {}
}

/* ---------- Data ned ---------- */
const bakRef = id => F.doc(db, 'brukere', konto.uid, 'bak', encodeURIComponent(id));
const innstRef = () => F.doc(db, 'brukere', konto.uid);
function lesJson(t) { try { return JSON.parse(t); } catch (e) { return null; } }

/* Svarer {state, oppdatert}, null når skyen er tom, eller {feil}. Et mislykket
   leseforsøk må aldri se ut som en tom sky. */
async function hentNed() {
  if (!bruker()) return null;
  const uid = konto.uid;
  try {
    const [inn, bak] = await Promise.all([F.getDoc(innstRef()), F.getDocs(F.collection(db, 'brukere', uid, 'bak'))]);
    if (!konto || konto.uid !== uid) return { feil: 'Kontoen ble byttet.' };
    kjentBak = new Map();
    const loggListe = [], loggSlettet = [];
    bak.docs.forEach(d => {
      const x = d.data(), id = decodeURIComponent(d.id);
      kjentBak.set(id, x);
      if (x.slettet) { loggSlettet.push(id); return; }
      const post = lesJson(x.json);
      if (post) loggListe.push(post);
    });
    kjentInnst = inn.exists() ? inn.data() : null;
    if (synkStatus === 'feil') synkStatus = 'klar';
    sisteFeil = null;
    if (!kjentInnst && !kjentBak.size) return null;
    return { state: Object.assign({}, kjentInnst && lesJson(kjentInnst.json), { loggListe, loggSlettet }),
      oppdatert: kjentInnst ? kjentInnst.oppdatert : 0 };
  } catch (e) { sisteFeil = norsk(e); synkStatus = 'feil'; varsle(); return { feil: sisteFeil }; }
}

/* Har en annen enhet lagret noe siden sist? Koster én lesing: innstillingene
   får nytt tidsstempel ved hver endring, også når det er et bak som er endret.
   Har vi selv noe på vei opp, er det opplastingen som avgjør. */
async function harNytt() {
  if (!bruker() || venterState || paaGang) return false;
  const uid = konto.uid;
  try {
    const d = await F.getDoc(innstRef());
    if (!konto || konto.uid !== uid || venterState || paaGang) return false;
    return d.exists() && d.data().oppdatert !== (kjentInnst && kjentInnst.oppdatert);
  } catch (e) { return false; }
}

/* Slettede bak som fortsatt kan hentes tilbake. */
function slettede() {
  const ut = [];
  kjentBak.forEach((x, id) => {
    if (!x.slettet || !x.json || Date.now() - x.slettet > ANGREFRIST) return;
    const post = lesJson(x.json);
    if (post) ut.push({ id, post, slettet: x.slettet, dagerIgjen: Math.max(1, Math.ceil((x.slettet + ANGREFRIST - Date.now()) / 86400000)) });
  });
  return ut.sort((a, b) => b.slettet - a.slettet);
}
/* Etter 30 dager tømmes innholdet. Gravsteinen blir stående, ellers kunne en
   enhet som har ligget i skuffen gjenopplive posten. Svarer med postene som
   ble tømt, så appen kan rydde bilder ingen andre poster bruker. */
async function ryddSlettede() {
  if (!bruker()) return [];
  const tomt = [];
  for (const [id, x] of kjentBak) {
    if (!x.slettet || !x.json || Date.now() - x.slettet <= ANGREFRIST) continue;
    const ny = Object.assign({}, x, { json: '' });
    try { await F.setDoc(bakRef(id), ny); tomt.push(lesJson(x.json)); kjentBak.set(id, ny); } catch (e) { break; }
  }
  return tomt.filter(Boolean);
}

/* ---------- Data opp ---------- */
let tidsavbrudd = null, venterState = null, paaGang = null;
function stoppKo() { if (tidsavbrudd) clearTimeout(tidsavbrudd); tidsavbrudd = null; venterState = null; }
function lagreOpp(S) {
  if (!bruker()) return;
  venterState = S;
  if (tidsavbrudd) clearTimeout(tidsavbrudd);
  tidsavbrudd = setTimeout(skyv, 1200);
}
function endringer(S) {
  const inn = {};
  Object.keys(S).forEach(k => { if (k !== 'loggListe' && k !== 'loggSlettet') inn[k] = S[k]; });
  const ut = [], json = JSON.stringify(inn);
  if (!kjentInnst || kjentInnst.json !== json) ut.push({ innst: { json, oppdatert: +S.oppdatert || Date.now() } });
  const doed = new Set(S.loggSlettet || []);
  (S.loggListe || []).forEach(p => {
    if (!p || !p.id || doed.has(p.id)) return;
    const j = JSON.stringify(p), k = kjentBak.get(p.id);
    if (k && (k.slettet || k.json === j)) return;
    ut.push({ id: p.id, bak: { json: j, endret: +p.endret || 0, slettet: null } });
  });
  doed.forEach(id => {
    const k = kjentBak.get(id);
    if (!k || !k.slettet) ut.push({ id, bak: { json: (k && k.json) || '', endret: (k && k.endret) || 0, slettet: Date.now() } });
  });
  return ut;
}
/* Hvert dokument leses og skrives i samme transaksjon, og en nyere utgave i
   skyen blir aldri overskrevet. Finnes en, får appen beskjed om å hente ned. */
async function sendBolk(bolk) {
  const refs = bolk.map(e => e.innst ? innstRef() : bakRef(e.id));
  return F.runTransaction(db, async t => {
    const naa = await Promise.all(refs.map(r => t.get(r)));
    const skrevet = []; let foreldet = false;
    bolk.forEach((e, i) => {
      const x = naa[i].exists() ? naa[i].data() : null;
      if (e.innst) {
        if (x && x.oppdatert > e.innst.oppdatert) { foreldet = true; return; }
        t.set(refs[i], e.innst); skrevet.push(e); return;
      }
      let ny = e.bak;
      if (x && x.slettet) { foreldet = !ny.slettet; return; }
      if (ny.slettet) ny = Object.assign({}, x || ny, { slettet: ny.slettet });
      else if (x && x.endret > ny.endret) { foreldet = true; return; }
      t.set(refs[i], ny); skrevet.push({ id: e.id, bak: ny });
    });
    return { skrevet, foreldet };
  });
}
async function skyv() {
  tidsavbrudd = null;
  if (paaGang) { await paaGang; if (!venterState) return; }
  if (!bruker() || !venterState) return;
  const S = venterState; venterState = null;
  paaGang = (async () => {
    const uid = konto.uid;
    synkStatus = 'synker'; varsle();
    try {
      const alt = endringer(S);
      let foreldet = false;
      for (let i = 0; i < alt.length; i += 50) {
        const svar = await sendBolk(alt.slice(i, i + 50));
        if (!konto || konto.uid !== uid) return;
        svar.skrevet.forEach(e => { if (e.innst) kjentInnst = e.innst; else kjentBak.set(e.id, e.bak); });
        foreldet = foreldet || svar.foreldet;
      }
      sisteFeil = null; synkStatus = 'lagret';
      if (foreldet) setTimeout(() => foreldetLyttere.forEach(f => { try { f(); } catch (e) {} }), 0);
    } catch (e) {
      if (!konto || konto.uid !== uid) return;
      sisteFeil = norsk(e); synkStatus = 'feil';
      // Køen mistes ikke: prøv igjen om litt.
      if (!venterState) { venterState = S; tidsavbrudd = setTimeout(skyv, 15000); }
    }
  })();
  await paaGang; paaGang = null;
  varsle();
}
/* Tvungen lagring som kan ventes på: før utlogging og ved «Synk nå». */
async function skyvNaa(S) {
  if (S) venterState = S;
  if (tidsavbrudd) { clearTimeout(tidsavbrudd); tidsavbrudd = null; }
  await skyv();
}
/* Telefonen legges bort rett etter en endring: send det som venter nå. */
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && venterState && tidsavbrudd) { clearTimeout(tidsavbrudd); skyv(); }
});
addEventListener('online', () => {
  if (venterState) { if (tidsavbrudd) clearTimeout(tidsavbrudd); skyv(); }
});

function bruker() {
  return konto && tilgang && tilgang.ok ? { id: konto.uid, email: konto.email, navn: konto.displayName || '', bilde: konto.photoURL || null, admin: tilgang.admin, apper: tilgang.admin ? 'alle' : (tilgang.apper || '').split(',') } : null;
}
function status() {
  if (!auth) return { tilstand: 'ukonfigurert', tekst: 'Skyen er ikke tilgjengelig i denne nettleseren.' };
  if (!konto) return { tilstand: 'utlogget', tekst: 'Ikke innlogget.' };
  if (!bruker()) return tilgang ? { tilstand: tilgang.avslatt ? 'avslatt' : tilgang.sendt ? 'venter' : 'stengt', tekst: tilgang.sendt ? 'Venter på svar' : 'Uten tilgang', epost: konto.email, uid: konto.uid }
    : { tilstand: 'ukjent', tekst: sisteFeil || 'Sjekker tilgangen …', epost: konto.email };
  const t = { klar: 'Synkes til skyen', synker: 'Lagrer …', lagret: 'Lagret i skyen', feil: sisteFeil || 'Synken feilet.', av: 'Av' }[synkStatus];
  return { tilstand: synkStatus, tekst: t, epost: konto.email, navn: konto.displayName || '' };
}

window.Sky = {
  klar: () => !!auth, bruker, status, erAdmin, proevIgjen, beOmTilgang, medKode, trekk,
  sesjonSjekket: () => sesjonSjekket,
  paaEndring: cb => lyttere.push(cb), paaForeldet: cb => foreldetLyttere.push(cb),
  loggInnGoogle, loggUt, slettKonto,
  avSegSelv: () => !!inn && inn.avSegSelv,   // kom rett inn uten å trykke: da sendes ingen forespørsel av seg selv
  hentTilganger, giTilgang, avslaa, fjernTilgang,
  kanPublisere: erAdmin, hentKalibreringer, lagreKalibrering,
  sjekkTilgang, hentNed, harNytt, lagreOpp, skyvNaa, slettede, ryddSlettede,
  lastOppBilde, lastNedBilde, slettBilder,
  varselErUte: () => VARSEL_ER_UTE, varselStottes, varselToken, sendVarsel, glemVarsel
};
init();
})();
