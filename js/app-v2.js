/* ============================================================
   FORGE BAKERY — MOBIL V2 · render
   All utregning ligger i regn(state)/kjede(state,r) i engine.js.
   Denne fila gjør INGEN bakematematikk — den leser bare resultatet
   og tegner. Skjermrekkefølge: Brød → Deig → Tid → Prosess → Logg → Oppslag.
   ============================================================ */
(function () {
'use strict';

/* ---------- Tilstand ---------- */
const LAGER = 'forgebakery.v2';
/* Vektoppløsningene appen tilbyr. MÅ stå her og ikke ved veiG() lenger nede:
   last() bruker den til å migrere lagret tilstand, og last() kjøres under
   oppstart — en `const` deklarert etterpå ville vært i dødsonen og kastet. */
const VEKT_TRINN = [1, 0.1];
const STANDARD = {
  skjerm: 'brodet',
  /* Førstegangsverdier: et enkelt brød uten tillegg.
     Sto på 40 % grovt med solsikke og linfrø — altså en ferdig oppfatning om hva
     brukeren skulle bake, servert som «standard». Nå starter appen nøytralt, og
     den som har bakt før får uansett sin egen siste tilstand tilbake gjennom
     synken (eller et lagret standardbrød). */
  brotype: 'grovbrod', grov: 0, hyd: 75, tid: 'lang',
  ff: false, ffType: 'poolish',
  tillegg: {},
  antall: 4, vekt: 800,
  startTemp: 24, melTemp: 21, maskin: 'spiralHjemme', eltMin: 13, romTemp: 22,
  stekeProfil: 'brod_kloke', stekeProfilManuell: false, lokk: true, fulltKjol: false,
  form: 'rund', utstyr: 'stal15', vektTrinn: 1, egenFriksjon: 0.4, pyrexIOvn: false,
  saltPct: null, ferdigMs: null, tidModus: 'ferdig',
  vinduStart: null,               // egendefinert vindu: når du kan sette deigen
  heveplan: null,                 // null = planens standard; array = redigert
  paramInfo: null, tilleggInfo: null, melInfo: null, meltallInfo: null,
  aktivSteg: 0, aktivStegId: null, regnskapAapen: false, byttBekreft: null,
  nyStartBekreft: false,      // «Start på nytt» venter på bekreftelse (visning)
  varselPlan: false,          // «varsle meg ved hvert steg» for baket som pågår
  gjaerJuster: 1,             // kjøkkenfaktoren på gjæren, lært av loggen (1 = modellen)
  loggListe: [], lgNavn: '', lgKar: 8, lgHev: null, lgBilder: [], lgBrod: [], oppdatert: 0,
  lgLaas: null,               // låst oppskriftsavtrykk til NESTE loggpost: {nar, grov, hyd, loft, dose, oppskrift}
  lgRediger: null, lgSlett: null, bildeVis: null,
  lgRegnskap: null,           // loggpost-id med historisk deigregnskap/hevekurve åpen
  // Gravsteiner: id-ene til slettede loggposter. Uten dem ville sammenfletningen
  // ved synk gjenopplivet hver post man har slettet på en annen enhet.
  loggSlettet: [],
  favoritter: [], oppslag: 'meny', oppslagSok: '',
  melOverstyr: null,          // brukerens egen melblanding; null = følg grovheten
  standardBrod: null,         // oppskriften appen åpner på når ingenting er påbegynt
  okDeig: false,              // kompenser tilleggenes plass ved å øke deigvekten
  brodInfo: null,             // hvilken brødtype som har ⓘ-utfellingen åpen
  melEndring: null,           // ventende gramendring på mel: {i, gram, fra}
  kompSporsmal: false,        // kompensasjonsmodalen er reist av en endring
  melVelger: false,           // meltype-velgeren er åpen
  kjokkenOk: false,           // «Kjøkkenet ditt» er besvart eller hoppet over
  ffTemp: null,               // forfermentens temperatur; null = planens forslag
  ffRomTemp: null,            // romtemp der forfermenten står/blandes; null = følg romTemp
  ffRomTid: null,             // timer i romtemp før kjøl (kald-start); null = motorens standard
  autolyseMin: 0,             // autolyse i minutter; 0 = av
  handlelisteOk: false,       // «dette må være i huset» er kvittert bort
  krukkeStart: null,          // startnivået du merker av i målekrukka (valgfritt)
  stegKvitt: {},              // per steg-id: {ing:{navn:true}, ok:ts, hoppet, notat, avvikOk}
  stegNotatRediger: null,     // steg-id med åpent kommentarfelt (visning, synkes ikke)
  timere: [],                 // aktive baketimere [{id, navn, slutt, stegId, ringt}]
  friksjonKalibrert: false,   // kalibreringsboksen er besvart eller avvist
  kalib: {},                  // {foer, etter, min} — målingene fra kalibreringen
  kurvMaal: {},               // brukerens kurvstørrelser i cm, per form-id
  kjolTemp: 3.5,              // kaldeste vann du får ut av kranen/kjøleskapet
  kjolskapTemp: 4,            // lufta i kjøleskapet — kaldhevingen skjer i den
  svalTemp: 16,               // det svale stedet (kjeller/bod) — mellom skap og rom
  ffTimer: null,              // egen modningstid på forfermenten; null = planens
  delteKalib: null,           // delte maskinmålinger hentet fra skyen
  kalibFor: null,             // hvilken maskin din egen måling gjelder
  kalibVekt: null,            // deigvekten målingen ble gjort på
  kalibDelt: null,            // kvittering etter deling (visning)
  kompVist: false             // kompensasjonspanelet er åpnet av en endring
};
/* Er oppskriften fortsatt akkurat som den kom fra fabrikken? Brukes til å avgjøre
   om standardbrødet kan legges på uten å overkjøre noe brukeren har begynt på.
   Sammenligner bare oppskriftsfeltene — skjerm, utstyr og logg er uvedkommende. */
const FABRIKK_FELT = ['brotype', 'grov', 'hyd', 'tid', 'ff', 'ffType', 'tillegg', 'antall',
  'vekt', 'saltPct', 'heveplan', 'melOverstyr', 'okDeig'];
function erFabrikkOppskrift(s) {
  return FABRIKK_FELT.every(k => JSON.stringify(s[k]) === JSON.stringify(STANDARD[k]));
}

/* sti → data-URL for denne økten. Deklareres HER og ikke nede ved bildekoden:
   `last()` slipper opplastede bilder ned i dette minnet, og `let S = last()`
   kjører paa linja under — en const lenger nede i fila ville staatt i sin
   temporale doedsone og kastet ReferenceError foer appen rakk aa starte. */
const _bildeMinne = {};

let S = last();

function nyStandard() {
  const s = Object.assign({}, STANDARD);
  s.tillegg = Object.assign({}, STANDARD.tillegg);   // bryt delt referanse med STANDARD
  s.loggListe = []; s.favoritter = []; s.lgBilder = []; s.lgBrod = []; s.loggSlettet = [];
  return s;
}
function last() {
  let s = null;
  try {
    const raw = localStorage.getItem(LAGER);
    if (raw) s = Object.assign(nyStandard(), JSON.parse(raw));
  } catch (e) {}
  return normTilstand(s || nyStandard());
}
function normTilstand(s) {
  // Normaliser typer så korrupt lagret tilstand ikke velter appen (teknisk #4/#10)
  if (!Array.isArray(s.loggListe)) s.loggListe = [];
  if (!Array.isArray(s.favoritter)) s.favoritter = [];
  // Bildene normaliseres til objektformen {id, data?, sti?} — gamle poster
  // hadde rene base64-strenger, og skyen kan levere referanser uten data.
  s.lgBilder = normBilder(s.lgBilder);
  if (!Array.isArray(s.lgBrod)) s.lgBrod = [];
  s.lgBrod = s.lgBrod.filter(x => x && typeof x === 'object')
    .map(x => ({ metode: typeof x.metode === 'string' ? x.metode : '',
      kommentar: typeof x.kommentar === 'string' ? x.kommentar : '',
      bilder: normBilder(x.bilder) }));
  if (!Array.isArray(s.loggSlettet)) s.loggSlettet = [];
  if (s.lgLaas && (typeof s.lgLaas !== 'object' || !s.lgLaas.oppskrift)) s.lgLaas = null;
  // Favorittene het før bare meltype-id-en. Nå kan også stekeutstyr og
  // stekeprofiler merkes, så id-ene er navnerom-prefikset for å unngå at to
  // lister med samme id kolliderer. Gamle, uprefiksede id-er er meltyper.
  s.favoritter = s.favoritter.filter(x => typeof x === 'string')
    .map(x => x.indexOf(':') > 0 ? x : 'mel:' + x);
  if (s.melOverstyr != null && !Array.isArray(s.melOverstyr)) s.melOverstyr = null;
  if (!s.stegKvitt || typeof s.stegKvitt !== 'object' || Array.isArray(s.stegKvitt)) s.stegKvitt = {};
  // Tidsplanen «kort» (Ettermiddag) er slått sammen med «dag» (Samme dag).
  // Uten denne linja ville lagret tilstand falt tilbake på første plan i lista.
  if (s.tid === 'kort') s.tid = 'dag';
  // Finvekt-trinnet 0,01 g er tatt ut. Har man det lagret, er 0,1 g nærmeste
  // ekte alternativ — uten denne linja ville valget blitt stående usynlig og
  // gitt oppskrifter med desimaler ingen pille lenger viser.
  if (VEKT_TRINN.indexOf(+s.vektTrinn) < 0) s.vektTrinn = (+s.vektTrinn > 0 && +s.vektTrinn < 1) ? 0.1 : 1;
  /* Standardbrødet legges på når oppskriften ennå er fabrikkinnstillingen —
     altså «dersom det ikke ligger noe annet der fra før av». Har man begynt på
     noe, skal appen ikke overkjøre det. */
  if (s.standardBrod && typeof s.standardBrod === 'object' && erFabrikkOppskrift(s)) {
    Object.keys(s.standardBrod).forEach(k => { s[k] = s.standardBrod[k]; });
  }
  // Hver loggpost trenger en stabil id, ellers ville rediger/slett pekt på
  // posisjon — og posisjon flytter seg når noe slettes eller når skyen synker
  // inn en annen liste. Eldre poster (lagret før id-en fantes) får en her.
  s.loggListe = s.loggListe.map((b, i) => (b && b.id) ? b : Object.assign({}, b, { id: 'b' + i + '-' + (b && b.dato ? b.dato : 'x') }));
  // Samme bildenormalisering på postene som på skjemafeltene.
  s.loggListe = s.loggListe.map(b => {
    if (!b || typeof b !== 'object') return b;
    const ny = Object.assign({}, b);
    if (ny.bilder != null) ny.bilder = normBilder(ny.bilder);
    if (Array.isArray(ny.brod)) ny.brod = ny.brod.map(r =>
      (r && r.bilder != null) ? Object.assign({}, r, { bilder: normBilder(r.bilder) }) : r);
    return ny;
  });
  if (!s.tillegg || typeof s.tillegg !== 'object') s.tillegg = {};
  s.tillegg = Object.assign({}, s.tillegg);
  s.loggListe = s.loggListe.slice(); s.favoritter = s.favoritter.slice();
  // Heveplan-INNHOLD må valideres, ellers gir et trinn uten numerisk timer/miljo
  // NaN-dose og en tilsynelatende gyldig, men helt feil oppskrift (teknisk #5).
  if (s.heveplan != null) {
    if (!Array.isArray(s.heveplan)) s.heveplan = null;
    else {
      s.heveplan = s.heveplan.filter(t => t && isFinite(t.timer) && t.timer > 0 && isFinite(t.miljo)).map(t => ({ ...t }));
      if (!s.heveplan.length) s.heveplan = null;
    }
  }
  /* Etterslepet fra foer bildene ble sluppet ved opplasting: en post kan ha
     BAADE sti og data. Da er base64-en allerede trygt i boetta, men den ble
     likevel skrevet til localStorage paa nytt ved hvert eneste trykk — og for
     den som har bakt en stund er det nettopp dette som fylte kvoten. Uten
     denne linja ville synkBilder() aldri rydde dem: den ser bare paa bilder
     som ENNAA ikke har sti. Data flyttes til oektminnet, saa bildene vises
     uten et eneste nettkall i oekta de ryddes.
     Bare naar sti finnes — et bilde uten sti er ikke lastet opp, og er da den
     eneste kopien som finnes. */
  alleBilder(s).forEach(({ b }) => {
    if (b && b.sti && typeof b.data === "string" && b.data.slice(0, 5) === "data:") {
      _bildeMinne[b.sti] = b.data;
      delete b.data;
    }
  });
  return s;
}
/* Rent VISNINGSTILstand — hvilken skjerm du står på, hvilke utfellinger som er
   åpne. Disse skal IKKE flytte `oppdatert`.

   Grunnen er at `oppdatert` avgjør hvem som vinner ved innlogging. Bumpet vi
   den på hver render, holdt det å bla til Logg-skjermen for å logge inn: da var
   den tomme lokale tilstanden «nyest», og den ble lastet opp over historikken i
   skyen. Tidsstempelet må svare på «når endret dataene seg sist», ikke «når rørte
   noen appen sist». */
const UI_FELT = ['skjerm', 'paramInfo', 'tilleggInfo', 'melInfo', 'meltallInfo', 'aktivSteg',
  'regnskapAapen', 'byttBekreft', 'lgRediger', 'lgSlett', 'bildeVis', 'lgRegnskap', 'oppslag', 'oppslagSok',
  'brodInfo', 'kompVist', 'melEndring', 'kompSporsmal', 'handlelisteOk', 'melVelger', 'nyStartBekreft',
  'visMaskiner', 'aktivSteg', 'aktivStegId', 'krukkeStart', 'timere', 'stegNotatRediger',
  /* Delte maskinmålinger er HENTET, ikke skrevet. De hører hjemme i den delte
     tabellen, ikke i din rad — teller de som data, ville hver nedlasting sett ut
     som en endring og stemplet `oppdatert` på nytt. */
  'delteKalib', 'kalibDelt'];
function dataAvtrykk(s) {
  const kopi = {};
  Object.keys(s).forEach(k => { if (k !== 'oppdatert' && UI_FELT.indexOf(k) < 0) kopi[k] = s[k]; });
  /* Bildenes `data` holdes UTENFOR avtrykket: at basen64-en hentes ned fra
     bøtta (eller rehydreres etter en fletting) er ikke en endring av dataene —
     talte den, ville hver nedlasting stemplet `oppdatert` og vunnet dueller
     den ikke skulle vinne. Å LEGGE TIL eller fjerne et bilde synes fortsatt:
     id-en (og sti-en) er med. */
  try {
    return JSON.stringify(kopi, function (k, v) {
      if (k === 'data' && this && typeof this.id === 'string' && typeof v === 'string' && v.slice(0, 5) === 'data:') return undefined;
      return v;
    });
  } catch (e) { return null; }
}
/* Grunnlinja settes fra tilstanden slik den ble LASTET, ikke fra null. Med null
   ville aller første lagring alltid talt som en endring — og det er nettopp den
   som skjer når man blar til Logg for å logge inn. */
let _sisteAvtrykk = dataAvtrykk(S);

/* ---------- Opplastingsporten ----------
   ÉN betingelse styrer om noe får gå opp i skyen, og den er streng med vilje.
   Databasereviewen fant fire varianter av samme feilform, og alle ender i at en
   dårligere tilstand skriver over en bedre:

     `_synkOk`      — vi har hentet ned og flettet mot skyen for DENNE kontoen.
                      Uten den kunne et mislykket nedlastingsforsøk (stengt
                      sky, halvdød wifi) etterfølges av en push
                      som la en uflettet logg over historikken.
     `_trygtAaSynke`— feilgrensa i render() har ikke nullstilt tilstanden. Et
                      nullstilt state som lastes opp er nøyaktig like ille som
                      de to hendelsene som allerede har skjedd i dag.

   I tillegg lastes det bare opp når DATAENE faktisk er endret. Før gikk en full
   opplasting ved hver navigasjon — som både kostet megabyte og flyttet skyens
   tidsstempel, slik at skyen systematisk så nyere ut enn den var. */
let _synkOk = false;
let _trygtAaSynke = true;
function kanSynke() {
  return typeof Sky !== 'undefined' && Sky.klar() && Sky.bruker() && _synkOk && _trygtAaSynke;
}
function lagre() {
  // Tidsstempel når DATAENE endrer seg: det er dette synken sammenligner når
  // samme konto brukes fra to enheter (nyeste vinner).
  const avtrykk = dataAvtrykk(S);
  const endret = (avtrykk === null || avtrykk !== _sisteAvtrykk);
  if (endret) {
    S.oppdatert = Date.now();
    _sisteAvtrykk = avtrykk;
  }
  try { localStorage.setItem(LAGER, JSON.stringify(S)); _lagringFull = false; }
  catch (e) {
    // Full kvote feilet før i stillhet: appen så ut til å lagre, og ved neste
    // omstart var dagens arbeid borte. Flagget rendres som banner i toppen.
    if (String(e && e.name) === 'QuotaExceededError') _lagringFull = true;
  }
  if (endret && kanSynke()) {
    // Skyraden får den STRIPPEDE kopien; filene tar synkBilder() seg av.
    Sky.lagreOpp(tilSky(S));
    setTimeout(synkBilder, 50);
  }
}
let _lagringFull = false;

/* ---------- DOM-hjelper ---------- */
function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style') e.setAttribute('style', v);
    else if (k.slice(0, 2) === 'on') e.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'aria') { for (const a in v) e.setAttribute('aria-' + a, v[a]); }
    else e.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    e.appendChild(typeof kid === 'object' ? kid : document.createTextNode(String(kid)));
  }
  return e;
}
const byId = id => document.getElementById(id);
/* Kommentarfelt vokser med innholdet i stedet for å scrolle inni seg selv —
   en lang kommentar skal LESES, ikke dras fram bit for bit (Bjørn 02.08).
   Kalles fra oninput på feltet og fra render() for alle .autovoks (høyden kan
   først måles når feltet står i DOM-en). +2 er rammen: scrollHeight måler
   innsiden, mens height med border-box teller kantene med. */
function voksFelt(el) {
  el.style.height = 'auto';
  el.style.height = (el.scrollHeight + 2) + 'px';
}

/* ---------- Bildemodellen ----------
   Et bilde er {id, data?, sti?}:
     id   — stabil identitet, utledet av innholdet (samme bilde → samme id på
            alle enheter, også for gamle poster som bare hadde base64-strengen)
     data — nedskalert JPEG som data-URL; det LOKALE eksemplaret, alt vises og
            virker offline med bare denne
     sti  — filstien i Storage-bøtta (bruker-id/bilde-id.jpg) når bildet er
            lastet opp; det er DENNE som synkes, aldri basen64-en
   Skyraden bærer altså referanser, ikke megabytes: se tilSky() og synkBilder(). */
function idFraData(data) {
  // djb2 over hvert 7. tegn: rask nok for en 60 kB-streng, stabil på tvers av
  // enheter — og kollisjoner mellom to ULIKE brødbilder er i praksis utenkelig
  // når lengden bakes inn i tillegg.
  let hsh = 5381;
  for (let i = 0; i < data.length; i += 7) hsh = ((hsh * 33) ^ data.charCodeAt(i)) >>> 0;
  return 'i' + hsh.toString(36) + '-' + (data.length % 100000).toString(36);
}
function nyttBilde(data) { return { id: idFraData(data), data }; }
function normBilde(x) {
  if (typeof x === 'string') return x.slice(0, 5) === 'data:' ? nyttBilde(x) : null;
  if (!x || typeof x !== 'object' || typeof x.id !== 'string') return null;
  const ut = { id: x.id };
  if (typeof x.data === 'string' && x.data.slice(0, 5) === 'data:') ut.data = x.data;
  if (typeof x.sti === 'string' && x.sti) ut.sti = x.sti;
  // Bildet finnes på enheten det ble tatt på, men er ikke lastet opp ennå.
  if (!ut.data && !ut.sti && x.venter) ut.venter = true;
  return (ut.data || ut.sti || ut.venter) ? ut : null;    // verken innhold eller referanse = ingenting å vise
}
function normBilder(liste) { return Array.isArray(liste) ? liste.map(normBilde).filter(Boolean) : []; }
/* ALLE bildene i en tilstand, med posten de hører til (null = loggskjemaet).
   Returnerer referansene selv, ikke kopier — opplasteren stempler sti rett på. */
function alleBilder(s) {
  const ut = [];
  (s.lgBilder || []).forEach(b => ut.push({ b, post: null }));
  (s.lgBrod || []).forEach(r => (((r && r.bilder) || [])).forEach(b => ut.push({ b, post: null })));
  (s.loggListe || []).forEach(p => {
    if (!p) return;
    (p.bilder || []).forEach(b => ut.push({ b, post: p }));
    (p.brod || []).forEach(r => (((r && r.bilder) || [])).forEach(b => ut.push({ b, post: p })));
  });
  return ut;
}
/* Kopien som går til skyen: bildene er bare referanser (filene tar synkBilder()
   seg av), og visningstilstanden blir igjen på enheten. Et bilde som ennå ikke
   er lastet opp, sendes som {id, venter}: da vet de andre enhetene at det
   finnes, og kan ikke miste det når de redigerer den samme posten. */
function tilSky(s) {
  const kopi = {};
  Object.keys(s).forEach(k => { if (UI_FELT.indexOf(k) < 0) kopi[k] = s[k]; });
  return JSON.parse(JSON.stringify(kopi, function (k, v) {
    if (v && typeof v === 'object' && typeof v.id === 'string' && typeof v.data === 'string' && v.data.slice(0, 5) === 'data:')
      return v.sti ? { id: v.id, sti: v.sti } : { id: v.id, venter: true };
    return v;
  }));
}

/* ---------- Favoritter ----------
   Brukerens egne merker, ikke appens. Tre navnerom deler én liste: `mel:`,
   `utstyr:` og `steking:`. Prefikset er der fordi id-ene ellers kunne kollidere
   mellom listene — og fordi en favoritt uten navnerom ikke sier hva den peker på. */
const favNokkel = (ns, id) => ns + ':' + id;
function erFavoritt(ns, id) { return (S.favoritter || []).indexOf(favNokkel(ns, id)) >= 0; }
function vekslFavoritt(ns, id) {
  const n = favNokkel(ns, id);
  S.favoritter = erFavoritt(ns, id) ? S.favoritter.filter(x => x !== n) : (S.favoritter || []).concat([n]);
  oppdater();
}
/* ★-knappen, lik overalt den brukes. */
function favKnapp(ns, id, navn) {
  const paa = erFavoritt(ns, id);
  return h('button', { class: 'info-knapp', style: paa ? 'color:var(--color-accent-700);border-color:var(--color-accent-700)' : '',
    'aria-label': (paa ? 'Fjern favoritt: ' : 'Merk som favoritt: ') + navn, onClick: () => vekslFavoritt(ns, id) }, paa ? '★' : '☆');
}

/* ---------- Formattering (motorens hjelpere er globale) ---------- */
const g0 = v => gram(v, 0);
/* Temperatur-tall UTEN enhet, med smarte desimaler: heltall står som «22», en
   halv grad som «3,5». Kjøleskapet kan settes i halvtrinn (0,5 °C), og da rundet
   «Kjøleskapet 4 °C»-knappen 3,5 opp til 4 mens miljø-feltet viste 3,5 — samme
   verdi, to ulike tall. Denne holder alle temp-etikettene på samme presisjon. */
const gradTxt = v => fmt(v, (isFinite(v) && v % 1) ? 1 : 0);
/* Vektoppløsning: rund til det vekta faktisk kan vise (hele gram eller 0,1 g).
   Finvekt-trinnet 0,01 g er tatt ut — ingen står med analysevekt på kjøkkenet,
   og det ga oppskriftene desimaler ingen kan veie etter.

   MENGDEN styrer i tillegg presisjonen: over 50 gram er en tidel ren støy («du
   skal ikke måle komma-x over 50 gram», Bjørn 02.08). Under det er tidelen
   reell — gjær og malt lever i det området, og der er 4,3 g noe helt annet enn
   4 g. Rekkefølgen er: rund til vektas trinn FØRST, vis så med det laveste av
   vektas og mengdens presisjon. */
function vektTrinnNaa() { const t = +S.vektTrinn; return VEKT_TRINN.indexOf(t) >= 0 ? t : 1; }
function vektDesimaler() { return vektTrinnNaa() >= 1 ? 0 : 1; }
function veiG(v) {
  const t = vektTrinnNaa();
  const tak = v >= 50 ? 0 : 1;
  return gram(Math.round(v / t) * t, Math.min(vektDesimaler(), tak));
}
/* Er mengden så liten at vekta ikke treffer den pålitelig (under 20× minste trinn)? */
function underVekt(v) { return v > 0 && v < 20 * vektTrinnNaa(); }

/* ============================================================
   RENDER
   ============================================================ */
/* Stegnummeret står INNE i overskriftslinja, ikke som en egen kicker over den.
   Tre grunner: «FORBEREDELSE» sa ingenting brukeren ikke allerede visste, Brød
   hadde ingen tittel og fikk derfor et helt annet toppfelt enn Deig og Tid, og
   to linjer øverst spiste plass på en skjerm der plass er alt.

   Prosess er det FJERDE steget, ikke en egen kategori — man går Brød → Deig →
   Tid → Prosess. Logg og Oppslag er oppslagsverk og har ingen plass i rekka. */
/* Forberedelsen er FEM punkter: Brød, Deig, Forferment, Autolyse, Tid.
   Forferment og autolyse lå som seksjon 8–9 nederst på Deig — en skjerm det
   allerede var for mye scrolling på (Bjørn 02.08). Prosess har ikke stegtall:
   den er gjennomføringen av forberedelsen, ikke et forberedelsessteg. */
const SKJERMER = [
  { id: 'brodet',     navn: 'Brød',       steg: 1, tittel: 'Hva skal du bake?' },
  { id: 'deigen',     navn: 'Deig',       steg: 2, tittel: 'Mel, vann og frø' },
  { id: 'forferment', navn: 'Forferment', steg: 3, tittel: 'Poolish, biga eller rett på?' },
  { id: 'autolyse',   navn: 'Autolyse',   steg: 4, tittel: 'Hvile før elting?' },
  { id: 'tid',        navn: 'Tid',        steg: 5, tittel: 'Når vil du ha brød?' },
  { id: 'prosess',    navn: 'Prosess',    tittel: 'Følg prosessen' },
  { id: 'oppslag',    navn: 'Oppslag',    tittel: 'Oppslag' },
  /* `konto`: ligger i menyen bak kontobildet, ikke i bunnmenyen. */
  { id: 'logg',       navn: 'Bakelogg',   tittel: 'Bakeloggen', konto: true },
  { id: 'innst',      navn: 'Innstillinger', tittel: 'Innstillinger', konto: true },
  { id: 'tilgang',    navn: 'Hvem har tilgang', tittel: 'Hvem har tilgang', konto: true }
];
const erKontoskjerm = id => SKJERMER.some(s => s.id === id && s.konto);
const ANTALL_STEG = SKJERMER.filter(s => s.steg).length;
/* Brødtypene som designet viser dem — «Brød» er én type der grovheten settes i
   deigen (loff = grov 0), de tre andre er kalibrerte forvalg. */
const BTYPER = [
  { id: 'grovbrod', navn: 'Brød', undertittel: 'Fra loff til ekstra grovt — du setter grovheten i deigen', rute: 'bygg', antall: 4, vekt: 800,
    om: 'Ett frittstående brød der du styrer alt selv: grovhet, vann, frø og tidsplan. Grunnformen er alltid den samme — elt, bulkhev varmt, form emnet stramt, kaldhev i kurv, stek varmt med damp.' },
  { id: 'ciabatta', navn: 'Ciabatta', undertittel: 'Stiv biga, åpen krumme · kalibrert deig', rute: 'preset', antall: 8, vekt: 280,
    om: 'Italiensk, svært vått brød på sterkt mel. En stiv biga modnes over natta og gir styrke og smak; deigen bulkheves, kjøles i boks og DELES i biter i stedet for å formes — luftigheten er hele poenget. Stekes kort og varmt midt i ovnen.' },
  { id: 'baguette', navn: 'Baguetter', undertittel: 'Poolish og kort bulk · kalibrert deig', rute: 'preset', antall: 6, vekt: 330,
    om: 'Poolishen står over natta og gjør smaksjobben; selve bakedagen er kort. Kort bulk, forform til løse rektangler, trekk ut til lengder, og stek raskt og varmt med kraftig damp. Skal ikke langtidsheve.' },
  { id: 'focaccia', navn: 'Focaccia', undertittel: 'Hever i formen, olje i deigen · kalibrert deig', rute: 'preset', antall: 1, vekt: 1000,
    om: 'Samme deigfamilie som brødet, men den hever og kaldhever i formen med olje — ingen forming, ingen kurv. Grop med alle ti fingre når deigen er avslappet, hell over salamoia, og stek i formen uten damp.' }
];
/* Lucide-ikoner (stroke 2, rund) — ikke unicode-glyffer, som så billig ut. */
function ikonSvg(name) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  [['viewBox', '0 0 24 24'], ['width', '22'], ['height', '22'], ['fill', 'none'], ['stroke', 'currentColor'],
   ['stroke-width', '2'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round']].forEach(a => svg.setAttribute(a[0], a[1]));
  const P = d => { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); svg.appendChild(e); };
  const C = (cx, cy, r) => { const e = document.createElementNS(NS, 'circle'); e.setAttribute('cx', cx); e.setAttribute('cy', cy); e.setAttribute('r', r); svg.appendChild(e); };
  ({
    brodet: () => { P('M4 13c0-3.3 2.7-6 6-6h4c3.3 0 6 2.7 6 6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z'); P('M8.5 7.4 7.3 5.6'); P('M12 7V5'); P('M15.5 7.4 16.7 5.6'); },
    deigen: () => { P('M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z'); },
    // Gjæringskrukke med bobler — poolishen som står på benken og arbeider.
    forferment: () => { P('M8 2h8'); P('M9 2v3'); P('M15 2v3'); P('M7 5h10v13a3 3 0 0 1-3 3h-4a3 3 0 0 1-3-3z'); C(10.4, 12.2, 1.3); C(13.9, 15.4, 1.1); C(12.4, 8.9, 0.9); },
    // Timeglass — autolysen er en hvile: mel og vann som får stå.
    autolyse: () => { P('M5 22h14'); P('M5 2h14'); P('M17 22v-4.2a2 2 0 0 0-.6-1.4L12 12l-4.4 4.4a2 2 0 0 0-.6 1.4V22'); P('M7 2v4.2a2 2 0 0 0 .6 1.4L12 12l4.4-4.4A2 2 0 0 0 17 6.2V2'); },
    tid: () => { C(12, 12, 9); P('M12 7v5l3 2'); },
    prosess: () => { P('M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.4-.5-2-1-3-1.1-2.1-.2-4 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.2.4-2.3 1-3a2.5 2.5 0 0 0 2.5 2.5z'); },
    logg: () => { P('M12 7v13'); P('M3 17a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z'); },
    oppslag: () => { C(11, 11, 7); P('m21 21-4.3-4.3'); },
    innst: () => { P('M4 7h9'); P('M19 7h1'); C(16, 7, 2.5); P('M4 17h1'); P('M11 17h9'); C(8, 17, 2.5); },
    tilgang: () => { C(9, 8, 3.5); P('M2.5 20a6.5 6.5 0 0 1 13 0'); P('M16 4.8a3.5 3.5 0 0 1 0 6.4'); P('M18.5 14.5a6.5 6.5 0 0 1 3 5.5'); },
    person: () => { C(12, 8, 4); P('M4.5 20.5a7.5 7.5 0 0 1 15 0'); },
    hake: () => { P('m5 12.8 4.6 4.6L19 8'); },
    pil: () => { P('m6 9 6 6 6-6'); },
    morgen: () => { P('M3 19h18'); P('M7 15a5 5 0 0 1 10 0'); P('M12 3v4'); P('m9.5 5.2 2.5-2.4 2.5 2.4'); P('m4.5 9.5 1.6 1.4'); P('m19.5 9.5-1.6 1.4'); },
    dag: () => { C(12, 12, 4); P('M12 3v2'); P('M12 19v2'); P('M3 12h2'); P('M19 12h2'); P('m5.6 5.6 1.4 1.4'); P('m17 17 1.4 1.4'); P('m5.6 18.4 1.4-1.4'); P('m17 7 1.4-1.4'); },
    kveld: () => { P('M3 19h18'); P('M7 15a5 5 0 0 1 10 0'); P('M12 3v4'); P('m9.5 4.8 2.5 2.4 2.5-2.4'); P('m4.5 9.5 1.6 1.4'); P('m19.5 9.5-1.6 1.4'); },
    natt: () => { P('M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'); },
    fullskjerm: () => { P('M8 3H3v5'); P('M16 3h5v5'); P('M8 21H3v-5'); P('M16 21h5v-5'); }
  }[name] || (() => {}))();
  return svg;
}

/* Tom ring som blir en grønn sirkel med hake. Appen tegner alt på nytt ved hvert
   trykk, så render() sammenligner med forrige tegning: bare haken som nettopp
   ble satt, spretter (merkEndringer). */
function hake(nokkel, paa, innhold) {
  return h('span', { class: 'hake' + (paa ? ' paa' : ''), 'data-endring': 'hake:' + nokkel, 'data-tilstand': paa ? '1' : '0', 'aria-hidden': 'true' }, paa ? ikonSvg('hake') : innhold);
}
function pil(nokkel, aapen) {
  return h('span', { class: 'rad-pil pil-ned' + (aapen ? ' aapen' : ''), 'data-endring': 'pil:' + nokkel, 'data-tilstand': aapen ? '1' : '0', 'aria-hidden': 'true' }, ikonSvg('pil'));
}
let _tilstander = {};
function merkEndringer() {
  const ny = {};
  document.querySelectorAll('[data-endring]').forEach(e => {
    const n = e.dataset.endring, t = e.dataset.tilstand;
    if (_tilstander[n] != null && _tilstander[n] !== t) e.classList.add('nettopp');
    ny[n] = t;
  });
  _tilstander = ny;
}
/* Venting: tre boller som hever seg etter tur, alltid med tekst ved siden av. */
function venter(tekst) {
  return h('span', { class: 'venter' }, h('span', { class: 'boller', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')), tekst);
}

/* Kamera i samme strektegnede stil som resten av ikonene. 📷-emojien rendres
   som fargeglyf fra systemskriften og skar seg mot de flate ikonene (Bjørn
   02.08: «stygt, lag det mer som flat ikon»). */
function kameraIkon(px = 22) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  [['viewBox', '0 0 24 24'], ['width', px], ['height', px], ['fill', 'none'], ['stroke', 'currentColor'],
   ['stroke-width', '2'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']].forEach(a => svg.setAttribute(a[0], a[1]));
  const P = d => { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); svg.appendChild(e); };
  P('M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z');
  const c = document.createElementNS(NS, 'circle');
  c.setAttribute('cx', 12); c.setAttribute('cy', 13); c.setAttribute('r', 3); svg.appendChild(c);
  return svg;
}

/* Ordentlig info-ikon i samme strektegnede stil som resten av ikonene, i stedet
   for ﻿ⓘ-tegnet (U+24D8), som rendres ulikt på tvers av skrifter og så klumpete
   ut. «i» i en sirkel: prikk + strek. */
function infoIkon(px = 15) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  // Tynnere strek når ikonet ER hele knappen (stor variant) — 2,2 er avstemt
  // for liten inline-bruk og blir klumpete oppskalert.
  [['viewBox', '0 0 24 24'], ['width', px], ['height', px], ['fill', 'none'], ['stroke', 'currentColor'],
   ['stroke-width', px >= 20 ? '2' : '2.2'], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round'], ['aria-hidden', 'true']].forEach(a => svg.setAttribute(a[0], a[1]));
  const P = d => { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); svg.appendChild(e); };
  const e = document.createElementNS(NS, 'circle');
  e.setAttribute('cx', 12); e.setAttribute('cy', 12); e.setAttribute('r', 9.5); svg.appendChild(e);
  P('M12 16.5v-5');            // «i»-stammen
  P('M12 8h.01');             // prikken over
  return svg;
}

/* ---------- Brødtegninger ----------
   Erstatter nøkkeltall-badgen («40 % GROVT», «82 % VANN») på brødtypekortene.
   Et tall som endrer seg mens du blar er ikke et kjennetegn ved brødtypen —
   det er tilstanden din, og den står allerede i Deig. Formen er derimot det
   ene som faktisk skiller de fire fra hverandre.

   Tegnet i samme strek som ikonene ellers: stroke 1,6, rund, currentColor. */
function brodTegning(id) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  [['viewBox', '0 0 44 44'], ['width', '44'], ['height', '44'], ['fill', 'none'],
   ['stroke', 'currentColor'], ['stroke-width', '1.6'], ['stroke-linecap', 'round'],
   ['stroke-linejoin', 'round'], ['class', 'brodsvg'], ['aria-hidden', 'true']].forEach(a => svg.setAttribute(a[0], a[1]));
  const P = (d, kl) => { const e = document.createElementNS(NS, 'path'); e.setAttribute('d', d); if (kl) e.setAttribute('class', kl); svg.appendChild(e); };
  ({
    // Boule sett fra siden, med ett langt snitt på skrå — slik appen selv
    // beskriver snittet under Form og kurv.
    grovbrod: () => { P('M6 27c0-7.2 7.2-13 16-13s16 5.8 16 13a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4z', 'fyll'); P('M15 24.5c3.5-4 10.5-4 14 0'); },
    // Flat, rektangulær, tydelig lavere — og prikkene som er den åpne krummen.
    ciabatta: () => { P('M5 20.5c0-2.5 3-4.5 8-5l14-1.2c6-.5 12 1.5 12 5.5s-5 7.2-11 7.7l-14 1.2c-5 .4-9-2-9-5.5z', 'fyll');
      P('M13 21.5h.01'); P('M19 24h.01'); P('M26 20h.01'); P('M31 23h.01'); },
    // Lang og smal, med de skrå snittene som er baguettens kjennetegn.
    baguette: () => { P('M4 27c0-3.3 2.4-6 5.4-6h25.2c3 0 5.4 2.7 5.4 6s-2.4 6-5.4 6H9.4C6.4 33 4 30.3 4 27z', 'fyll');
      P('M11 24.5 14 29'); P('M18 24.5 21 29'); P('M25 24.5 28 29'); P('M32 24.5 35 29'); },
    // Firkantet, i form, med fingergropene.
    focaccia: () => { P('M7 15h30a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-9a3 3 0 0 1 3-3z', 'fyll');
      P('M12 20.5h.01'); P('M19 20.5h.01'); P('M26 20.5h.01'); P('M33 20.5h.01');
      P('M15 25.5h.01'); P('M22 25.5h.01'); P('M29 25.5h.01'); }
  }[id] || (() => {}))();
  return svg;
}

/* Korntegning fra KORN_SVG (via MEL_KORN). Klassene .f/.s/.s2 styles i CSS mot
   fargevariablene satt inline. */
function kornTegning(flourId) {
  const tom = h('span', { style: 'flex:0 0 0;width:0' });
  if (typeof MEL_KORN === 'undefined' || typeof KORN_SVG === 'undefined') return tom;
  const k = KORN_SVG[MEL_KORN[flourId]];
  if (!k) return tom;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 40 60'); svg.setAttribute('width', '26'); svg.setAttribute('height', '39');
  svg.setAttribute('class', 'kornsvg'); svg.setAttribute('style', 'flex:0 0 26px;--kf:' + k.farge + ';--kk:' + k.kant);
  svg.innerHTML = k.svg;
  return svg;
}

let _nullstillScroll = false;
let _rendrer = false;

/* SCROLL-ANKER: en re-render bygger hele skjermen på nytt, og trykker du f.eks.
   «Honning» dukker kompensasjonskortet opp ØVERST i tillegg-seksjonen samtidig
   som raden vokser. Med bare bevart `scrollTop` sklir raden du nettopp traff
   langt nedover — «masse spretter på skjermen». Løsningen: rett før tilstanden
   endres noterer vi det trykte elementets plass i vinduet (via `data-anker`), og
   etter re-render justeres scrollen så SAMME element ligger der fingeren var.
   Vi bruker performance.now() i stedet for Date.now() så det er trygt overalt. */
document.addEventListener('scroll', e => {
  const luft = e.target.id === 'innhold' && e.target.querySelector(':scope > .rulleluft');
  if (!luft) return;
  const ledig = e.target.scrollHeight - e.target.clientHeight - e.target.scrollTop;
  if (ledig > 0) { const nyH = luft.offsetHeight - ledig; if (nyH > 0) luft.style.height = nyH + 'px'; else luft.remove(); }
}, true);
let _anker = null;   // { id, top, tid }
document.addEventListener('click', e => {
  const el = e.target && e.target.closest ? e.target.closest('[data-anker]') : null;
  if (el) _anker = { id: el.getAttribute('data-anker'), top: el.getBoundingClientRect().top, tid: performance.now() };
}, true);
function render() {
  // Re-entrans-vern: når replaceChildren fjerner et fokusert felt, fyrer
  // nettleseren en ekte blur MIDT i renderen — og feltets onblur ville startet
  // en ny render oppå den halvferdige (NotFoundError, og feilgrensa nullstilte
  // hele appen). Tilstanden er allerede oppdatert, så det nestede kallet kan
  // trygt hoppes over.
  if (_rendrer) return;
  // Holdes en sletteknapp inne, venter opptegningen til den er sluppet (hold.js).
  if (window.Hold && Hold.holder) { Hold.etter(render); return; }
  _rendrer = true;
  try { renderInner(); }
  catch (e) {
    /* Feilgrense: en korrupt tilstand skal aldri gi en blank app (teknisk #4).
       MEN den skal heller ikke kaste bort data. Før slettet den localStorage og
       lot neste trykk laste den tomme tilstanden opp i skyen — samme utfall som
       de to datatapene i dag, bare med en render-exception som utløser.

       Nå: originalen tas vare på under en krasjnøkkel, og opplasting stenges til
       appen har flettet mot skyen igjen. */
    if (typeof console !== 'undefined') console.error('render feilet, nullstiller', e);
    try {
      const raa = localStorage.getItem(LAGER);
      if (raa) localStorage.setItem(LAGER + '.krasj', raa);
    } catch (e2) {}
    _trygtAaSynke = false;
    S = nyStandard();
    _sisteAvtrykk = dataAvtrykk(S);
    try { localStorage.setItem(LAGER, JSON.stringify(S)); } catch (e2) {}
    try { renderInner(); } catch (e3) { byId('innhold').textContent = 'Noe gikk galt — appen ble nullstilt.'; }
  }
  finally { _rendrer = false; }
}
/* ---------- Innloggingsport ----------
   Bjørns beslutning 31.07: «legg login først, sånn at alt skjer under innlogget
   konto database. Det gjør mindre forvirring og hindrer problematikk.»

   Det fjerner hele eierskapsspørsmålet: finnes det ingen utlogget bruk, finnes
   det heller ingen logg uten eier, ingen sammenblanding på delte enheter og
   ingen «hvem tilhører denne posten».

   Prisen er verdt å vite: appen kan ikke lenger brukes uten konto, og
   aller første gang kreves nett. Etter innlogging huskes både økten og
   tilgangen på enheten, så den fungerer offline som før.

   Porten hopper man over når sky ikke er konfigurert i det hele tatt — ellers
   ville appen vært ubrukelig fra `file://` og i testene. */
function skalKreveInnlogging() {
  /* Eneste vei forbi porten er en testkrok som INGEN produksjonskode setter —
     den finnes bare fordi regresjonen ellers ville måttet logge inn for å teste
     noe som helst. Settes med Playwrights addInitScript. */
  if (window.__FB_TEST_INGEN_PORT) return false;
  return typeof Sky !== 'undefined' && Sky.klar() && !Sky.bruker();
}
/* Venter vi fortsatt på at den lagrede økten skal gjenopprettes?
   Gjenopprettingen er asynkron. Uten dette blinket appen innom påloggingsskjermen
   ved hvert eneste åpne, også når man var innlogget hele tiden. */
function venterPaaSesjon() {
  if (window.__FB_TEST_INGEN_PORT) return false;
  return typeof Sky !== 'undefined' && Sky.klar() &&
         typeof Sky.sesjonSjekket === 'function' && !Sky.sesjonSjekket();
}
/* Nøytral splash mens økten sjekkes: merkevaren, ingen skjema.
   Den skal ikke si noe om innlogging i det hele tatt — brukeren vet ennå ikke
   om hen må logge inn, og appen vet det heller ikke. */
function tegnSplash() { return helSide(h('div', { class: 'port-under' }, venter('Henter kontoen din …'))); }
/* Forsiden, ventesiden og svaret: samme oppsett som på forgeas.no. */
function helSide(...barn) {
  return h('div', { class: 'port hel' },
    h('div', { class: 'port-midt' },
      h('div', { class: 'port-logo' }, h('div', { class: 'flogo', role: 'img', 'aria-label': 'Forge Bakery' })), ...barn),
    h('footer', null, h('span', null, '© ' + new Date().getFullYear() + ' Forge AS'),
      h('a', { href: 'personvern.html' }, 'Personvern'), h('a', { href: 'vilkar.html' }, 'Vilkår')));
}
const overskrift = t => h('h1', { class: 'port-tittel' }, t), linje = t => h('div', { class: 'port-under' }, t);
function tegnPort() {
  const st = Sky.status();
  if (st.tilstand !== 'utlogget') return helSide(...tegnVenter(st));
  if (INNI) return helSide(...tegnInni());
  const k = husk('inn'), gammel = k && utlop(k) < Date.now();
  return helSide(
    ...(skyForm.slettet ? [h('div', { class: 'varsel info', role: 'status' }, 'Kontoen og alt innholdet er slettet.')] : []),
    ...(window.FB_FLYTTET ? [h('div', { class: 'varsel info', role: 'status' }, 'Forge Bakery har fått ny adresse. Logg inn på nytt, så er bakene dine her.')] : []),
    ...(gammel ? [overskrift('Invitasjonen gjelder ikke lenger'), linje('Be om en ny, eller logg inn og be om tilgang.')]
      : [linje('Oppskrift, heving og bakeplan for brød.'), k ? h('div', { class: 'port-under' }, h('b', null, 'Bjørn har invitert deg.')) : null]),
    googleKnapp(),
    skyForm.feil ? h('div', { class: 'varsel fare', role: 'alert' }, skyForm.feil) : null,
    k ? null : h('div', { class: 'port-under liten' }, 'Ny her? Når du logger inn, ber du om tilgang.'));
}

/* ---------- Invitasjon, venting og svar ----------
   Lenken fra forgeas.no er #inn=kode. De åtte første tegnene er utløpet.
     inn   koden til den er brukt
     sok   innloggingen skal be om tilgang av seg selv
     nei   kontoen som fikk nei, så svaret står også etter at den er slettet */
const husk = (k, v) => { const n = 'forgebakery.' + k; try { if (v === undefined) return localStorage.getItem(n) || ''; if (v) localStorage.setItem(n, v); else localStorage.removeItem(n); } catch (e) {} return ''; };
const utlop = k => parseInt(k.slice(0, 8), 16) * 1000;
/* Google slipper ikke inn fra nettleseren inne i Messenger, Instagram og lignende. */
const INNI = /FBAN|FBAV|FB_IAB|Instagram|Messenger|Snapchat|musical_ly|TikTok|LinkedInApp|\bLine\/|; wv\)/i.test(navigator.userAgent);
function lesInvitasjon() {
  const m = /^#inn=([0-9a-f]{32})$/.exec(location.hash);
  if (!m) return;
  husk('inn', m[1]);
  if (!INNI) try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
}
lesInvitasjon();
addEventListener('hashchange', () => { lesInvitasjon(); if (typeof Sky !== 'undefined' && Sky.klar()) { slippInn(); render(); } });
let _slipper = false;
const vilSoke = () => husk('sok') && !Sky.avSegSelv();
/* Kalles når tilgangen er sjekket: bruker koden fra lenken, eller sender forespørselen. */
async function slippInn() {
  const st = Sky.status(), k = husk('inn');
  if (Sky.bruker()) { husk('inn', ''); husk('sok', ''); return; }
  if (st.tilstand === 'avslatt') { husk('nei', st.uid); husk('sok', ''); return; }
  if (_slipper || !/^(stengt|venter)$/.test(st.tilstand) || husk('nei') === st.uid) return;
  if (k) {
    _slipper = true;
    const svar = await Sky.medKode(k);
    _slipper = false;
    /* En helt fersk kode kan være på vei til databasen. Uten nett prøves den også igjen. */
    if (svar.feil && (!svar.ugyldig || utlop(k) - 14 * 864e5 > Date.now() - 18e4)) { setTimeout(slippInn, 5000); return; }
    if (svar.feil && husk('inn') === k) husk('inn', '');
    render(); slippInn(); return;
  }
  if (st.tilstand === 'venter') { husk('sok', ''); return; }
  if (vilSoke() && !soknad.jobber && !soknad.feil) beOmTilgang();
}
function annenKonto() { ['inn', 'sok', 'nei'].forEach(k => husk(k, '')); soknad.feil = null; Sky.loggUt(); }
function tegnVenter(st) {
  const knapp = (navn, gjor, type) => h('button', { class: type || 'btn', disabled: soknad.jobber ? '' : null, onClick: gjor }, navn);
  const annen = knapp('Bruk en annen konto', annenKonto), feil = soknad.feil ? h('div', { class: 'varsel fare', role: 'alert' }, soknad.feil) : null;
  if (st.tilstand === 'avslatt' || husk('nei') === st.uid) return [overskrift('Du fikk ikke tilgang'), linje('Kontoen din hos Forge slettes. Google-kontoen din røres ikke.'), annen];
  if (st.tilstand === 'stengt' && husk('inn')) return [linje(venter('Åpner …'))];
  if (st.tilstand === 'venter' || (st.tilstand === 'stengt' && vilSoke() && !soknad.feil))
    return [overskrift('Venter på svar'), linje('Forespørselen er sendt fra ' + (st.epost || '') + '. Siden åpner seg når du er godkjent.'), annen, knapp('Slett forespørselen', trekkSoknad, 'btn-ghost'), feil];
  if (st.tilstand === 'stengt') return [overskrift('Forge Bakery er bare for inviterte'), linje('Du er logget inn som ' + (st.epost || '') + '. Ber du om tilgang, får den som styrer appen, navnet og e-postadressen din.'),
    knapp('Be om tilgang', beOmTilgang, 'btn btn-primary'), annen, feil];
  return [overskrift('Fikk ikke sjekket tilgangen'), linje(st.tekst), knapp('Prøv igjen', () => Sky.proevIgjen(), 'btn btn-primary'), annen];
}
async function trekkSoknad() {
  soknad.jobber = true; soknad.feil = null; husk('sok', ''); render();
  const svar = await Sky.trekk();
  soknad.jobber = false; soknad.feil = svar.feil || null; render();
}
function tegnInni() {
  const u = location.href, si = h('div', { class: 'port-under', role: 'status' });
  return [overskrift('Åpne i nettleseren'), linje('Innloggingen virker ikke inne i Messenger og lignende apper.'),
    /Android/i.test(navigator.userAgent) ? h('a', { class: 'btn btn-primary', href: u.replace(/^https?:/, 'intent:') + (u.includes('#') ? '' : '#') + '#Intent;scheme=https;end' }, 'Åpne i nettleseren')
      : linje('Trykk på menyen (⋯) og velg «Åpne i nettleser».'),
    h('button', { class: 'btn-ghost', onClick: async () => { try { await navigator.clipboard.writeText(u); si.textContent = 'Kopiert. Lim den inn i Chrome eller Safari.'; } catch (e) { si.textContent = u; } } }, 'Kopier lenken'), si];
}

/* ---------- PC ----------
   Samme skjermer og samme kode som på telefonen. På bred skjerm står menyen til
   venstre, innholdet i to spalter, og deigregnskapet fast til høyre når det er
   plass. Bredden må stemme med media-spørringene nederst i style-v2.css. */
const erPC = window.matchMedia('(min-width: 960px)');
const harSidefelt = window.matchMedia('(min-width: 1280px)');
[erPC, harSidefelt].forEach(m => m.addEventListener('change', () => { S.regnskapAapen = false; fjernBakteppe(); brukTekst(); render(); }));
/* Skjermen sier selv hvor andre spalte begynner. Fast delepunkt, ikke
   automatisk balansering: da hopper ikke et kort over i naboen når det åpnes. */
function nySpalte(wrap) { wrap._spalte = wrap.childNodes.length; }
function delIKolonner(wrap) {
  if (!erPC.matches || !wrap._spalte) return;
  const barn = [...wrap.childNodes];
  wrap.replaceChildren(
    h('div', { class: 'spalte' }, ...barn.slice(0, wrap._spalte)),
    h('div', { class: 'spalte' }, ...barn.slice(wrap._spalte)));
  wrap.classList.add('spalter');
}
/* Tekststørrelsen gjelder denne PC-en, ikke kontoen: den følger avstanden til
   skjermen. All skrift er i rem, så rotstørrelsen styrer alt. */
const TEKSTTRINN = [100, 115, 130, 150, 175];
const TEKSTNOKKEL = 'forgebakery.v2.tekst';
let _tekst = 100;
try { const v = +localStorage.getItem(TEKSTNOKKEL); if (TEKSTTRINN.includes(v)) _tekst = v; } catch (e) {}
function brukTekst() { document.documentElement.style.fontSize = erPC.matches && _tekst !== 100 ? _tekst + '%' : ''; }
brukTekst();
function tegnTekstvalg() {
  if (!erPC.matches) return null;
  const n = TEKSTTRINN.indexOf(_tekst);
  const knapp = (tegn, navn, m) => h('button', { 'aria-label': navn, 'data-tekst': tegn, disabled: TEKSTTRINN[m] ? null : '', onClick: () => {
    _tekst = TEKSTTRINN[m];
    try { localStorage.setItem(TEKSTNOKKEL, String(_tekst)); } catch (e) {}
    brukTekst(); render();
    const ny = document.querySelector('.tekstvalg [data-tekst="' + tegn + '"]'); if (ny) ny.focus();
  } }, tegn);
  return h('div', { class: 'tekstvalg', role: 'group', 'aria-label': 'Tekststørrelse' },
    h('div', { class: 'tv-navn' }, 'Tekststørrelse'),
    h('div', { class: 'tv-rad' }, knapp('A−', 'Mindre tekst', n - 1), h('span', { role: 'status' }, _tekst + ' %'), knapp('A+', 'Større tekst', n + 1)));
}
/* Chrome og Edge melder fra når appen kan installeres. På telefonen lar vi
   nettleseren spørre selv; på PC ligger knappen i Innstillinger. */
let _installer = null;
window.addEventListener('beforeinstallprompt', e => {
  if (!erPC.matches) return;
  e.preventDefault(); _installer = e; render();
});
window.addEventListener('appinstalled', () => { _installer = null; render(); });
function tegnInstaller() {
  if (!_installer || !erPC.matches) return null;
  return h('div', { class: 'installer' },
    h('button', { class: 'btn btn-full', onClick: async () => {
      const e = _installer; _installer = null;
      try { await e.prompt(); await e.userChoice; } catch (x) {}
      render();
    } }, 'Installer på PC-en'),
    h('div', { class: 'hjelpetekst' }, 'Får eget ikon og eget vindu.'));
}

function renderInner() {
  // Porten tegnes i stedet for appen, ikke oppå den: da finnes det ingen vei
  // rundt, og ingen halvferdig tilstand bak et overlegg.
  if (_delt || venterPaaSesjon() || skalKreveInnlogging()) {
    byId('topp').replaceChildren(); settTidslinje(null);
    byId('innhold').replaceChildren(_delt ? tegnDelt() : venterPaaSesjon() ? tegnSplash() : tegnPort());
    document.body.classList.toggle('hel', !_delt);
    byId('bunnlinje').replaceChildren();
    byId('bunnlinje').className = 'bunnlinje';
    byId('bunnmeny').replaceChildren();
    fjernBakteppe();
    const km = byId('kompmodal'); if (km) km.remove();
    return;
  }
  /* Kald forferment følger kjøleskapet — det er ÉN måling. `ffTemp` lagres som
     tall når man velger «I kjøleskapet», og uten denne synken regnet motoren
     videre på det gamle tallet etter at kjøleskapet ble justert på Tid, mens
     pillen viste det nye (teknisk review 01.08). */
  if (S.ffTemp != null && isFinite(S.ffTemp) && S.ffTemp <= KALDGRENSE_APP
      && S.kjolskapTemp != null && isFinite(S.kjolskapTemp) && S.ffTemp !== +S.kjolskapTemp) {
    S.ffTemp = +S.kjolskapTemp;
  }
  const oppsett = skalSettesOpp();
  if (oppsett || venterPaaForsteSvar()) {
    byId('topp').replaceChildren(); settTidslinje(null);
    byId('innhold').replaceChildren(oppsett ? tegnOppsett() : tegnSplash());
    document.body.classList.toggle('hel', !oppsett);
    byId('bunnlinje').replaceChildren(); byId('bunnlinje').className = 'bunnlinje';
    byId('bunnmeny').replaceChildren(); fjernBakteppe();
    return;
  }
  document.body.classList.remove('hel');
  fornyPlan();
  const r = regn(S);
  const K = kjede(S, r, S.ferdigMs != null ? S.ferdigMs : standardFerdig());
  if (S.skjerm === 'tilgang' && !(typeof Sky !== 'undefined' && Sky.erAdmin())) S.skjerm = 'innst';
  const sk = SKJERMER.find(s => s.id === S.skjerm) || SKJERMER[0];

  const toppBarn = [h('div', { class: 'topp-rad' },
    sk.konto ? h('button', { class: 'topp-tilbake', 'aria-label': 'Tilbake', onClick: () => bytt(_forrige) }, ikonSvg('pil')) : null,
    h('h1', null,
      sk.steg ? h('span', { class: 'steg-tall' }, sk.steg, h('i', null, ' av '), h('i', { class: 'strek' }, '/'), ANTALL_STEG) : null,
      sk.tittel),
    erPC.matches ? null : toppknapper())];
  /* Full lagring skal aldri feile i stillhet: banneret står til en lagring
     lykkes igjen (flagget nullstilles i lagre()). */
  if (_lagringFull) toppBarn.push(h('div', { class: 'varsel fare', style: 'margin-top:8px' },
    h('b', null, 'Lagringen er full. '),
    'Endringer lagres ikke lenger på denne enheten. Slett noen loggbilder, eller last ned en sikkerhetskopi (kontobildet → Innstillinger → Sikkerhetskopi) og rydd — så virker lagringen igjen.'));
  if (_melding) toppBarn.push(h('div', { class: 'info-boks gammel-plan', role: 'alert' }, h('span', null, _melding), h('button', { class: 'btn', onClick: () => visMelding(null) }, 'Lukk')));
  if (!sk.konto && planErGammel(K)) toppBarn.push(h('div', { class: 'info-boks gammel-plan', role: 'status' },
    h('span', null, h('b', null, 'Gammel plan. '), 'Denne bakingen startet ' + ukedagLang(K.start.getTime()).toLowerCase() + ' ' + datoKort(K.start.getTime())),
    h('button', { class: 'btn', onClick: () => { S.stegKvitt = {}; S.varselPlan = false; fornyPlan(); oppdater(); } }, 'Ny plan, fjern avhukingene')));
  // Aktiv timer bindes til topplinja, så den er synlig uansett hvilken skjerm
  // man står på — og alarmen kan skrus av herfra.
  const tt = tegnTopplinjeTimer();
  if (tt) toppBarn.push(tt);
  const paaToppen = document.activeElement && /^(konto|tema)knapp$/.test(document.activeElement.id) ? document.activeElement.id : null;
  byId('topp').replaceChildren(...toppBarn);
  settTidslinje(erPC.matches ? tegnTidslinje(K) : null);

  // Bevar scroll (teknisk #1) og fokus/markør (teknisk #2) over re-render.
  const innhold = byId('innhold'), nySkjerm = _nullstillScroll;
  const scroll = _nullstillScroll ? 0 : innhold.scrollTop;
  const aktiv = document.activeElement;
  const fokusN = aktiv && aktiv.dataset ? aktiv.dataset.fokus : null;
  const caret = aktiv && aktiv.selectionStart != null ? aktiv.selectionStart : null;

  const tegner = { brodet: tegnBrodet, deigen: tegnDeigen, forferment: tegnForferment, autolyse: tegnAutolyse, tid: tegnTid, prosess: tegnProsess, logg: tegnLogg, innst: tegnInnstillinger, tilgang: tegnTilgang, oppslag: tegnOppslag }[S.skjerm];
  const skjerm = tegner(r, K);
  delIKolonner(skjerm);
  if (nySkjerm) skjerm.classList.add('ny-skjerm');
  innhold.className = 'innhold s-' + S.skjerm + (S.skjerm === 'oppslag' && S.oppslag && S.oppslag !== 'meny' ? ' lesing' : '');
  innhold.replaceChildren(skjerm);
  oppdaterWakeLock();
  sjekkVarsler();
  /* Synlig vei VIDERE på steg 1–4: steg-pillen sier «1 av 5», men uten denne
     knappen var bunnmenyen eneste hint om at fanene er en sekvens — en
     førstegangsbruker ble stående (ux-review 01.08). */
  const neste = { brodet: ['deigen', 'Deig'], deigen: ['forferment', 'Forferment'], forferment: ['autolyse', 'Autolyse'], autolyse: ['tid', 'Tid'], tid: ['prosess', 'Prosess'] }[S.skjerm];
  if (neste) innhold.appendChild(h('button', {
    class: 'btn btn-primary btn-full', style: 'margin:14px 0 4px',
    onClick: () => bytt(neste[0]) }, 'Videre: ' + neste[1] + ' ›'));
  innhold.scrollTop = scroll;
  /* Ble innholdet kortere av trykket, og siden er rullet mot bunnen, klemmer
     nettleseren rullingen, og alt hopper nedover. Tom plass nederst holder det
     i ro. Noe av innholdet skal alltid synes, så siden aldri ser tom ut. */
  if (scroll > innhold.scrollTop + 1) {
    const syn = innhold.clientHeight, luft = h('div', { class: 'rulleluft', 'aria-hidden': 'true', style: 'height:' + (syn + scroll) + 'px' });
    innhold.appendChild(luft);
    innhold.scrollTop = scroll;
    const ledig = innhold.scrollHeight - syn - innhold.scrollTop;
    luft.style.height = Math.max(0, Math.min(syn + scroll - ledig, syn - 60)) + 'px';
    innhold.scrollTop = scroll;
  }
  /* Hold det trykte elementet i ro: fant vi et anker rett før denne renderen,
     flytt scrollen så elementet havner tilbake der det var da man traff det.
     Da glir ikke raden vekk selv om et kort dukker opp over den. */
  if (!_nullstillScroll && _anker && performance.now() - _anker.tid < 700) {
    let na = null;
    try { na = innhold.querySelector('[data-anker="' + (window.CSS && CSS.escape ? CSS.escape(_anker.id) : _anker.id) + '"]'); } catch (e) {}
    if (na) innhold.scrollTop += na.getBoundingClientRect().top - _anker.top;
  }
  _anker = null;
  _nullstillScroll = false;

  if (fokusN) {
    const ny = innhold.querySelector('[data-fokus="' + fokusN + '"]');
    if (ny) { ny.focus(); if (caret != null) { try { ny.setSelectionRange(caret, caret); } catch (e) {} } }
  }

  tegnBunnlinje(r, K);
  tegnBildeVis();
  tegnLoggRegnskap();
  // Kommentarfeltene bygges med rows=1/2 og må måles ETTER at de står i
  // DOM-en — et felt som gjenskapes med lagret tekst skal åpne i full høyde.
  document.querySelectorAll('textarea.autovoks').forEach(voksFelt);
  // Kompensasjonen er ikke lenger en modal — den rendres inline i tillegg-
  // seksjonen. Rydd bort en eventuell gammel modal fra en tidligere versjon.
  { const gml = byId('kompmodal'); if (gml) gml.remove(); }

  byId('bunnmeny').replaceChildren(...SKJERMER.filter(s => !s.konto).map(s =>
    h('button', { class: s.id === S.skjerm ? 'paa' : '', 'aria-current': s.id === S.skjerm ? 'page' : null, onClick: () => bytt(s.id) },
      h('span', { class: 'ikon', 'aria-hidden': 'true' }, ikonSvg(s.id)), s.navn)));
  /* På PC-en ligger knappene nederst i menyen, sammen med tekststørrelsen. Der
     står de likt på alle skjermer, og menyene fra dem åpner seg oppover. */
  if (erPC.matches) {
    const fot = h('div', { class: 'menyfot' }, tegnTekstvalg(), toppknapper());
    byId('bunnmeny').appendChild(fot);
    document.documentElement.style.setProperty('--velger-bunn', Math.round(innerHeight - fot.lastChild.getBoundingClientRect().top + 6) + 'px');
  }
  if (paaToppen && byId(paaToppen)) byId(paaToppen).focus({ preventScroll: true });
  tegnKontomeny();
  tegnGrafer();
  merkEndringer();
}

/* ---------- Kontobildet og menyen bak det ----------
   Likt i alle appene mine: øverst til høyre på telefonen, nederst i menyen på PC, med eget innhold først, så
   innstillinger, tilgang, personvern og utlogging. Bildet kommer fra
   Google-kontoen. Forbokstaven ligger under og vises når bildet mangler. */
let _kontoAapen = false, _forrige = 'brodet';
const _kontobilde = {};
function kontobilde(plass) {
  const b = (typeof Sky !== 'undefined' && Sky.bruker()) || {};
  const forbokstav = (b.navn || b.email || '').trim().slice(0, 1).toUpperCase();
  /* Samme img-element ved hver tegning, ellers blinker bildet. */
  let k = _kontobilde[plass];
  if (!k || k.url !== b.bilde) {
    k = _kontobilde[plass] = { url: b.bilde, img: b.bilde ? h('img', { alt: '', referrerpolicy: 'no-referrer', onerror: () => { k.img.remove(); _kontobilde[plass] = null; } }) : null };
    if (k.img) k.img.src = b.bilde;
  }
  return h('span', { class: 'kontobilde', 'aria-hidden': 'true' }, forbokstav || ikonSvg('person'), k.img);
}
const nyeSoknader = () => ((folk.data && folk.data.venter) || []).filter(p => !p.avslatt).length;
function tegnKontoknapp() {
  const n = nyeSoknader();
  return h('button', { class: 'kontoknapp', id: 'kontoknapp', 'aria-label': 'Konto og innstillinger' + (n ? ', ' + antall(n, 'ny søknad', 'nye søknader') : ''),
    'aria-haspopup': 'true', 'aria-expanded': _kontoAapen ? 'true' : 'false',
    onClick: () => { _kontoAapen = !_kontoAapen; render(); if (_kontoAapen) byId('kontomeny').querySelector('button').focus({ preventScroll: true }); } },
    kontobilde('topp'), n ? h('span', { class: 'kontoprikk' }) : null);
}
/* Ett trykk bytter mellom lyst og mørkt. «Som enheten» velges i Innstillinger. */
function toppknapper() {
  /* Appvelgeren (velger.js, lik i alle appene) vises bare for den som har mer enn én app. */
  const b = (typeof Sky !== 'undefined' && Sky.bruker()) || null;
  Velger.sett(b && { denne: 'bakery', apper: b.apper });
  const mork = document.documentElement.dataset.tema === 'mork';
  return h('div', { class: 'toppknapper' },
    h('button', { class: 'temaknapp', id: 'temaknapp', 'aria-label': mork ? 'Bytt til lys visning' : 'Bytt til mørk visning', onClick: () => { Tema.velg(mork ? 'lys' : 'mork'); render(); } },
      h('span', { 'aria-hidden': 'true' }, ikonSvg(mork ? 'dag' : 'natt'))),
    h('span', { class: 'velgerplass', html: Velger.knapp() }),
    tegnKontoknapp());
}
function lukkKontomeny(fokus) {
  if (!_kontoAapen) return;
  _kontoAapen = false; render();
  if (fokus) { const k = byId('kontoknapp'); if (k) k.focus(); }
}
function tegnKontomeny() {
  const gml = byId('kontomeny'), knapp = byId('kontoknapp');
  if (!_kontoAapen || !knapp) { _kontoAapen = false; if (gml) gml.remove(); return; }
  const b = (typeof Sky !== 'undefined' && Sky.bruker()) || null, n = nyeSoknader();
  const rad = (navn, under, gjor) => h('button', { class: 'km-rad', onClick: gjor }, h('span', null, navn, under ? h('small', null, under) : null));
  const til = id => () => { _kontoAapen = false; if (S.skjerm === id) render(); else bytt(id); };
  const meny = h('div', { class: 'km-panel' + (gml ? ' staar' : ''), role: 'group', 'aria-label': 'Konto og innstillinger' },
    b ? h('div', { class: 'km-hode' }, kontobilde('meny'), h('div', null, h('b', null, b.navn || b.email), b.navn ? h('span', null, b.email) : null)) : null,
    rad('Bakelogg', S.loggListe.length ? antall(S.loggListe.length, 'bak', 'bak') : null, til('logg')),
    rad('Innstillinger', null, til('innst')),
    b && Sky.erAdmin() ? rad('Hvem har tilgang', n ? antall(n, 'ny søknad', 'nye søknader') : null, til('tilgang')) : null,
    rad('Personvern', null, () => { location.href = 'personvern.html'; }),
    rad('Vilkår', null, () => { location.href = 'vilkar.html'; }),
    b ? rad('Logg ut', null, () => { _kontoAapen = false; render(); loggUtTrygt(); }) : null);
  const r = knapp.getBoundingClientRect(), t = byId('telefon').getBoundingClientRect();
  if (erPC.matches) {
    meny.classList.add('opp'); meny.style.left = '14px';
    meny.style.bottom = (t.bottom - r.top + 6) + 'px'; meny.style.maxHeight = (r.top - t.top - 18) + 'px';
  } else { meny.style.top = (r.bottom - t.top + 6) + 'px'; meny.style.right = Math.max(10, t.right - r.right) + 'px'; }
  const lag = h('div', { id: 'kontomeny', onClick: e => { if (e.target.id === 'kontomeny') lukkKontomeny(); } }, meny);
  if (gml) gml.replaceWith(lag); else byId('telefon').appendChild(lag);
}

/* ---------- Innstillinger ---------- */
function bryter(navn, under, paa, endre) {
  return h('button', { class: 'bryterrad', role: 'switch', 'aria-checked': paa ? 'true' : 'false', onClick: endre },
    h('span', { class: 'br-tekst' }, h('b', null, navn), h('span', null, under)), h('span', { class: 'bryter', 'aria-hidden': 'true' }));
}
function tegnInnstillinger() {
  const wrap = h('div');
  const baking = kort('Mens du baker', null);
  if ('wakeLock' in navigator) {
    baking.appendChild(bryter('Hold skjermen på', _holdSkjerm
      ? 'Skjermen slukner ikke mens appen er framme.'
      : 'Skjermen holdes bare på når du følger prosessen eller en timer går.', _holdSkjerm, () => settHoldSkjerm(!_holdSkjerm)));
    if (_holdSkjerm && _wakeFeil) baking.appendChild(h('div', { class: 'varsel', role: 'status' }, 'Enheten tillot det ikke akkurat nå. Strømsparing kan være årsaken.'));
  } else baking.appendChild(h('div', { class: 'hjelpetekst' }, 'Denne nettleseren kan ikke holde skjermen på. Endre det i innstillingene på enheten.'));
  const utseende = kort('Utseende', null);
  utseende.appendChild(h('div', { class: 'temavalg', role: 'group', 'aria-label': 'Utseende' },
    [['', 'Som enheten'], ['lys', 'Lyst'], ['mork', 'Mørkt']].map(([t, navn]) =>
      h('button', { type: 'button', 'aria-pressed': Tema.valgt() === t ? 'true' : 'false', onClick: () => { Tema.velg(t); render(); } }, navn))));
  wrap.appendChild(utseende);
  wrap.appendChild(baking);
  const konto = tegnKonto();
  if (konto) wrap.appendChild(konto);
  nySpalte(wrap);
  wrap.appendChild(tegnBackup());
  wrap.appendChild(tegnAppVersjon());
  return wrap;
}
function tegnTilgang() { return h('div', null, h('div', { class: 'kort' }, tegnFolk())); }

/* ---------- Tilbakeknappen ----------
   På Android lukket den appen, fordi appen aldri la noe i historikken: den er
   én side som bytter innhold. Nå skyves en tilstand per skjermbytte, og
   `popstate` tar deg ETT steg tilbake i appen i stedet for ut av den.

   Er en modal, en bildevisning eller regnskapet åpent, lukker tilbake DET
   først — det er den innerste tingen brukeren ser, og det er den man mener. */
let _hopperTilbake = false;
function bytt(id) {
  // Trykk på fanen man allerede står på skal ikke legge noe i historikken —
  // ellers må man trykke tilbake like mange ganger som man har bomtrykket.
  if (id === S.skjerm) return;
  _nullstillScroll = true; _kontoAapen = false;
  if (!erKontoskjerm(S.skjerm)) _forrige = S.skjerm;
  if (id === 'tilgang') hentFolk();
  if (id === 'prosess') S.aktivSteg = 0;
  S.skjerm = id; lagre(); render();
  if (!_hopperTilbake) {
    try { history.pushState({ skjerm: id }, ''); } catch (e) {}
  }
}
window.addEventListener('popstate', e => {
  // Innerste lag først: overlegg lukkes før man forlater skjermen.
  if (_graf) { fjernGraf(); return; }
  if (_kontoAapen) { lukkKontomeny(true); nyHistorikk(); return; }
  if (S.bildeVis) { S.bildeVis = null; oppdater(); nyHistorikk(); return; }
  if (S.lgRegnskap) { S.lgRegnskap = null; oppdater(); nyHistorikk(); return; }
  if (S.nyStartBekreft) { S.nyStartBekreft = false; oppdater(); nyHistorikk(); return; }
  if (S.kompSporsmal) { S.kompSporsmal = false; oppdater(); nyHistorikk(); return; }
  if (S.melEndring) { S.melEndring = null; oppdater(); nyHistorikk(); return; }
  if (S.regnskapAapen) { S.regnskapAapen = false; oppdater(); nyHistorikk(); return; }
  if (S.oppslag && S.oppslag !== 'meny' && S.skjerm === 'oppslag') { S.oppslag = 'meny'; oppdater(); nyHistorikk(); return; }
  const maal = (e.state && e.state.skjerm) || 'brodet';
  if (maal === S.skjerm) return;      // ingenting igjen i appen — la nettleseren gjøre sitt
  _hopperTilbake = true;
  bytt(maal);
  _hopperTilbake = false;
});
/* Et overlegg ble lukket i stedet for at vi forlot skjermen — legg tilbake en
   tilstand, ellers ville neste tilbaketrykk hoppet to hakk. */
function nyHistorikk() { try { history.pushState({ skjerm: S.skjerm }, ''); } catch (e) {} }
function oppdater() { lagre(); render(); }

function standardFerdig() {
  const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(17, 0, 0, 0);
  return d.getTime();
}

/* ---------- En plan som er over ----------
   Et ferdigtidspunkt som er lagret, blir stående til noen endrer det. Uten
   dette viste «Start nå» forrige ukes plan. Seks timer etter at brødet skulle
   vært klart regnes planen som over. Er det huket av steg, eller går en timer,
   røres den ikke: da sier toppen at planen er gammel i stedet. */
/* Et steg der alle hakene er tatt bort igjen, ligger fortsatt i lista, men er tomt. */
const iBruk = v => !!v && (typeof v === 'object' ? Object.values(v).some(iBruk) : true);
const bakIGang = () => iBruk(S.stegKvitt) || (S.timere || []).some(t => !t.ringt);
const planErOver = K => S.ferdigMs != null && S.ferdigMs + (K.kjolT + 6) * 3600000 < Date.now();
const planErGammel = K => planErOver(K) && bakIGang();
let _autoStart = null;   // «Start nå» som er fornyet av seg selv, følger klokka til noen rører planen
function fornyPlan() {
  if (S.ferdigMs == null || bakIGang()) return;
  const K = naaKjede(), naa = Date.now();
  const folger = S.tidModus === 'start' && S.ferdigMs === _autoStart && S.skjerm !== 'prosess' && naa - K.start.getTime() > 60000;
  if (!folger && !planErOver(K)) return;
  const urort = dataAvtrykk(S) === _sisteAvtrykk;
  if (S.tidModus === 'start') S.ferdigMs = _autoStart = naa + K.tilOvnenT * 3600000;
  else {
    // Samme klokkeslett som før, på første dag der starten ikke alt har vært.
    const start = S.tidModus === 'vindu' && S.vinduStart != null ? S.vinduStart : K.start.getTime();
    const dager = Math.ceil((naa - start) / 86400000);
    const flytt = ms => { const d = new Date(ms); d.setDate(d.getDate() + dager); return d.getTime(); };
    S.ferdigMs = flytt(S.ferdigMs);
    if (S.vinduStart != null) S.vinduStart = flytt(S.vinduStart);
  }
  S.varselPlan = false;
  // Ikke en endring brukeren har gjort: den skal ikke vinne over en annen enhet.
  if (urort) _sisteAvtrykk = dataAvtrykk(S);
}

/* EGENDEFINERT VINDU: du sier når du KAN starte og når det MÅ være ferdig, så
   fyller appen ut resten selv. Den strekker det fleksible leddet — kaldhevingen
   (eller siste trinn hvis ingen er kald) — til hele prosessen akkurat fyller
   vinduet, og gjærdosen løses automatisk mot den nye planen (mer tid = mindre
   gjær). Returnerer den tilpassede planen og om vinduet var for kort.
   Itererer fordi forvarm/stek overlapper litt — noen runder lander eksakt. */
function tilpassVindu(startMs, ferdigMs) {
  const maalT = (ferdigMs - startMs) / 3600000;
  const base = (Array.isArray(S.heveplan) && S.heveplan.length)
    ? S.heveplan
    : ((typeof TIDSPLANER !== 'undefined' && TIDSPLANER.find(t => t.id === S.tid)) || {}).plan || [];
  let trinn = base.map(t => ({ ...t }));
  if (!trinn.length) return { trinn: null, span: null, forKort: true };
  // Det fleksible leddet: kaldhevingen om den finnes, ellers siste trinn.
  let idx = trinn.findIndex(t => t.miljo <= 12);
  if (idx < 0) idx = trinn.length - 1;
  let span = maalT;
  for (let n = 0; n < 6; n++) {
    const st = Object.assign({}, S, { heveplan: trinn, ferdigMs });
    const K = kjede(st, regn(st), ferdigMs);
    span = (ferdigMs - K.start.getTime()) / 3600000;
    const diff = maalT - span;
    if (Math.abs(diff) < 0.05) break;
    /* Gulv 0,05, ikke 0: `last()` kaster trinn med timer <= 0 ved neste
       oppstart, så et 0-timers trinn (med utbakt-flagget sitt!) forsvant
       stille etter reload og ga en ANNEN plan enn den brukeren så (teknisk
       review 01.08). 0,05 t overlever lasting og leses som «i praksis null». */
    trinn[idx] = Object.assign({}, trinn[idx], { timer: Math.max(0.05, Math.round((trinn[idx].timer + diff) * 4) / 4) });
  }
  // Etter klemming til 0: sjekk hva vinduet FAKTISK ble (for kort → span > mål).
  const st = Object.assign({}, S, { heveplan: trinn, ferdigMs });
  span = (ferdigMs - kjede(st, regn(st), ferdigMs).start.getTime()) / 3600000;
  return { trinn, span, forKort: span > maalT + 0.25, flexIdx: idx };
}
// Bruk vinduet: fit planen og lagre. Kalles når start eller ferdig endres.
function settVindu(startMs, ferdigMs) {
  if (!(isFinite(startMs) && isFinite(ferdigMs) && ferdigMs > startMs)) { oppdater(); return; }
  const res = tilpassVindu(startMs, ferdigMs);
  if (res.trinn) S.heveplan = res.trinn;
  S.vinduStart = startMs;
  S.ferdigMs = ferdigMs;
  oppdater();
}

/* ============================================================
   BUNNLINJE — deigregnskap
   ============================================================ */
function fjernBakteppe() { const b = byId('bakteppe'); if (b) b.remove(); }
function tegnBunnlinje(r, K) {
  const bl = byId('bunnlinje');
  /* Bakteppet fjernes bare når arket faktisk skal LUKKES. Før ble det revet ned
     og bygget opp igjen ved hver render, og fade-inn-animasjonen spilte av på
     nytt hver gang — et blink for hvert trykk mens regnskapet stod åpent. */
  if (!S.regnskapAapen) fjernBakteppe();
  if (S.skjerm === 'oppslag' || erKontoskjerm(S.skjerm)) { bl.replaceChildren(); bl.className = 'bunnlinje'; S.regnskapAapen = false; fjernBakteppe(); return; }
  if (harSidefelt.matches) {
    // Fast felt til høyre: ingen stripe, ingen åpning og lukking.
    S.regnskapAapen = false; fjernBakteppe();
    const sc = bl.scrollTop;
    bl.className = 'bunnlinje sidefelt';
    bl.replaceChildren(h('div', { class: 'regnskap-ark-flat' },
      h('h2', null, 'Deigregnskap'),
      h('div', { class: 'nokkeltall' }, ...[[g0(r.totalVekt), 'deig'], [veiG(r.gjaerTotal), 'gjær'], [String(r.loft.loft), 'løft'], [fmt(K.totalT, 1) + ' t', 'total tid']]
        .map(([v, n]) => h('div', null, h('b', null, v), h('span', null, n)))),
      ...regnskapInnmat(r, K)));
    bl.scrollTop = sc;
    return;
  }
  if (bl.querySelector('.regnskap-ark-flat')) bl.replaceChildren();   // vinduet ble gjort smalere
  bl.className = 'bunnlinje' + (S.regnskapAapen ? ' open' : '');
  /* Stripa er ETT element som gjenbrukes — bare innholdet byttes.
     Før ble hele bunnlinja tømt med `replaceChildren`, og da forsvant ARKET med
     i dragsuget: neste render bygget det opp på nytt, og `animation: arkOpp`
     spilte av igjen. Det var spretten Bjørn så ved hvert trykk mens regnskapet
     stod åpent. Stabile noder er hele løsningen. */
  let stripe = byId('bunnStripe');
  if (!stripe) {
    stripe = h('button', { class: 'stripe', id: 'bunnStripe', 'aria-label': 'Deigregnskap — åpne eller lukk',
      onClick: () => { S.regnskapAapen = !S.regnskapAapen; oppdater(); } });
    bl.insertBefore(stripe, bl.firstChild);
  }
  stripe.setAttribute('aria-expanded', S.regnskapAapen ? 'true' : 'false');
  // Stripa viser bare det en baker trenger i et blikk — deigvekt, gjær, løft og
  // total tid. «GD» (gjæringsdose) er tatt ut: det var ren sjargong, gjentok
  // gjær-tallet rett ved siden av, og var med på å sprenge bredden så linja
  // klippet på smal skjerm. Resten står i regnskapsarket som dras opp.
  stripe.replaceChildren(
    h('b', null, g0(r.totalVekt)), ' deig', sep(),
    h('b', null, veiG(r.gjaerTotal)), ' gjær', sep(),
    h('b', null, String(r.loft.loft)), ' løft', sep(),
    h('b', null, fmt(K.totalT, 1) + ' t'), ' total',
    // Pila peker OPP når arket er lukket: det er retningen arket kommer fra, og
    // det er den som forteller at linja er noe man kan dra opp. Nedover leste
    // som «her lukkes noe», altså motsatt av hva knappen gjør.
    h('span', { class: 'pil', 'aria-hidden': 'true' }, '⌃'));
  const gammeltArk = byId('regnskapArk');
  if (!S.regnskapAapen) { if (gammeltArk) gammeltArk.remove(); return; }

  const innmat = [
    h('div', { class: 'ark-hank' }),
    h('div', { class: 'ark-tittel' }, 'Deigregnskap'),
    ...regnskapInnmat(r, K)
  ];

  if (gammeltArk) {
    const sc = gammeltArk.scrollTop;
    gammeltArk.replaceChildren(...innmat);
    gammeltArk.scrollTop = sc;
  } else {
    bl.appendChild(h('div', { class: 'regnskap-ark', id: 'regnskapArk',
      onClick: () => { S.regnskapAapen = false; oppdater(); } }, ...innmat));
  }
  // Bakteppe over innholdet — lukker ved trykk. Gjenbrukes hvis det allerede
  // står der, ellers spilles fade-inn om igjen ved hver render.
  if (!byId('bakteppe')) byId('telefon').appendChild(h('div', { class: 'regnskap-bakteppe', id: 'bakteppe',
    onClick: () => { S.regnskapAapen = false; oppdater(); } }));
}
/* Innholdet i regnskapsarket — alt under tittelen. Trukket ut av tegnBunnlinje
   fordi loggen viser NØYAKTIG det samme arket for et historisk bak: leses r og
   K fra en gammel oppskrift, skal tabellen og kurven følge med gratis, uten en
   kopi som kan drifte. Leser S (tillegg, antall, lokk …) — kalles den for en
   loggpost, må S midlertidig stå på postens oppskrift (se tegnLoggRegnskap). */
function regnskapInnmat(r, K) {
  /* Med forferment: PARET tabell — samme ingrediens på samme linje, forferment i
     venstre kolonne og hoveddeig i høyre, så øyet kan sammenligne uten å lete
     (Bjørn 01.08: «vann i forferment til venstre, vann i hoveddeig til høyre»).
     Det gamle 2-kolonners-rutenettet parret radene tilfeldig etter rekkefølge. */
  const ffSaltG = r.ffPaa && r.forferment ? (r.forferment.salt || 0) : 0;
  const parTabell = r.ffPaa ? h('div', { class: 'regnskap-par' },
    h('span'), h('span', { class: 'rp-hode' }, 'Forferment'), h('span', { class: 'rp-hode' }, 'Hoveddeig'),
    ...[
      ['Mel', g0(r.forferment.mel), g0(r.melTotal - r.forferment.mel)],
      ['Vann', g0(r.forferment.vann), g0(r.vannHoved)],
      /* Gjærtallene per bolle: det som skal på vekta i HVER av dem. Totalen står
         i listen under — å vise bare totalen ga 35 % overdose i hoveddeigen. */
      ['Gjær (tørr)', veiG(r.forferment.gjaer), veiG(r.gjaerHoved)],
      ['Salt', ffSaltG > 0.05 ? veiG(ffSaltG) : '–', veiG(r.salt - ffSaltG)]
    ].flatMap(([lab, fv, hv]) => [
      h('span', { class: 'rp-lab' }, lab), h('b', null, fv), h('b', null, hv)])) : null;
  const rader = [
    ['Mel totalt', g0(r.melTotal)],
    /* «Vann i hoveddeigen» = det du faktisk heller i bollen (vannHoved). Frøvannet
       står på EGEN linje under, ellers så det ut som vann forsvant når man la til
       frø: melet krymper (fast deigvekt), hovedvannet krymper med det, og frøenes
       vann var usynlig. Nå balanserer regnskapet. */
    r.ffPaa ? null : ['Vann i hoveddeigen', g0(r.vannHoved)],
    r.froAbsorbert > 0.5 ? ['Vann til frøene (bløtlegg)', g0(r.froAbsorbert)] : null,
    r.ffPaa ? ['Forferment totalt', g0(r.forferment.total)] : null,
    r.ffPaa ? null : ['Salt', veiG(r.salt)],
    r.ffPaa
      ? ['Gjær totalt', veiG(r.gjaerTotal)]
      : ['Gjær (tørr)', veiG(r.gjaerTotal)],
    /* Tilleggene med GRAM, ikke bare som effekt-avvik: frø ved navn, og
       smakstilleggene (honning, olje, sukker, smør, malt). Alle går i
       hoveddeigen, så de står i totallisten — regnskapet skal kunne leses som
       en handleliste (Bjørn 01.08). */
    ...(r.fro || []).filter(f => (f.gram || 0) > 0.5).map(f => {
      const sk = (typeof SOAKERS !== 'undefined') && SOAKERS.find(s => s.id === f.id);
      return [(sk ? sk.navn : f.id), g0(f.gram)];
    }),
    ...[['honning', 'Honning'], ['olje', 'Olje'], ['sukker', 'Sukker'], ['smor', 'Smør'], ['malt', 'Malt']]
      .filter(([k]) => (r[k] || 0) > 0.5)
      .map(([k, navn]) => [navn, g0(r[k])]),
    ['Effektiv hydrering', pst(r.effektivHydrering * 100, 1)],
    ['Brødskala', fmt(r.brodskala.pct, 0) + ' % · ' + r.brodskala.kort],
    ['Løftindeks', r.loft.loft + ' / 100'],
    ['Total tid', fmt(K.totalT, 1) + ' t'],
    ['Kostnad', fmt(r.kost.total, 0) + ' kr']
  ].filter(Boolean);
  // «Hva valgene koster» hører hjemme her: totalen over, avvikene mot
  // brødet uten tillegget som referanse — samme tall som dose–respons-panelet.
  const avvik = doseResponsRader();
  return [
    parTabell,
    h('div', { class: 'regnskap' }, ...rader.map(([k, v]) =>
      h('div', { class: 'rad' }, h('span', null, k), h('b', null, v)))),
    avvik.length ? h('div', { class: 'ark-tittel', style: 'margin-top:12px' }, 'Hva tilleggene gjør med brødet') : null,
    ...avvik.map(rad => h('div', { class: 'ark-avvik' },
      h('b', null, rad.navn),
      h('span', null, rad.verdier.map(([lab, v]) => lab + ' ' + fmtDelta(v)).join(' · ')))),
    avvik.length ? h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:4px' },
      '± er endring mot samme brød uten tillegg. Detaljer i «Hva valgene koster» på Deig.') : null,
    // Gjæringskurven hører hjemme her: regnskapet sier hva deigen ER, grafen
    // sier hvordan den kommer dit. Samme funksjon som på Tid, i mini-format.
    regnskapGraf(r, K)
  ].filter(Boolean);
}
/* Mini-gjæringskurve til deigregnskapet. Bruker nøyaktig samme planProfil() og
   gjaeringsGraf() som Tid-skjermen. */
function regnskapGraf(r, K) {
  if (typeof planProfil !== 'function') return null;
  const pts = planProfil(r.planTrinn, r.gjaerModell, r.masseKg, { antall: S.antall, lokk: S.lokk, fulltKjol: S.fulltKjol });
  if (!pts || pts.length <= 2) return null;
  const bulkStart = (K.find(x => x.id === 'trinn-0') || {}).tid || K.start;
  const visNaa = S.tidModus === 'start';
  return h('div', { style: 'margin-top:12px' },
    // K MÅ med: uten den finner ikke grafen forferment-steget, og da forsvant
    // bigaen og klokkeslettene stemte ikke med planen — men bare i DENNE
    // mini-utgaven, ikke på Tid (Bjørn 01.08, «bigaen borte — hva skjedde?»).
    ...grafMedKnapp(h('div', { class: 'ark-tittel' }, 'Gjæringen over tid'), pts, r, bulkStart, visNaa, K),
    h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:2px' },
      'Grønn kurve: andel av gjæringen som er gjort (høyre akse). Stiplet: deigtemperatur (venstre). Brunt felt: elting.'));
}

const sep = () => h('span', { class: 'sep' }, ' · ');

/* ============================================================
   1 · BRØDET
   ============================================================ */
function tegnBrodet(r, K) {
  const wrap = h('div');
  // Startblokka «Start fra forvalget Halvgrovt 40 %» er fjernet. Den lovet et
  // utgangspunkt, men pekte på et forvalg brukeren aldri hadde bakt — og den
  // forsvant så snart loggen fikk sin første post, altså akkurat når man
  // begynte å ha noe ekte å gå tilbake til. Veien tilbake til et bak som funket
  // ligger nå der den hører hjemme: «Bak dette på nytt» på loggposten.
  // Overskriften står i toppfeltet nå — en gjentakelse her ville vært støy.
  wrap.appendChild(h('div', { class: 'valg' }, ...BTYPER.map(bt => {
    const paa = bt.id === S.brotype || (bt.id === 'grovbrod' && S.brotype === 'loff');
    const rad = h('div', { class: 'brodvalg' + (paa ? ' paa' : '') });
    // Hakemerket er ute: valgt tilstand vises på kortets egen farge, og plassen
    // trengs til at ⓘ kan ligge INNI boksen i stedet for å henge utenfor den.
    rad.appendChild(h('button', { class: 'brodvalg-hoved', aria: { pressed: paa }, onClick: () => velgBrotype(bt.id) },
      h('span', { class: 'brodvalg-ikon' }, brodTegning(bt.id)),
      h('span', { style: 'flex:1;min-width:0' },
        h('span', { class: 'tittel' }, bt.navn),
        h('span', { class: 'undertittel' }, bt.undertittel || ''))));
    // ⓘ per brødtype i stedet for ett kollapskort for den valgte. Da kan man
    // lese hva en ciabatta ER før man bytter til den — som er når man lurer.
    rad.appendChild(h('button', { class: 'info-ring', 'aria-label': 'Om ' + bt.navn,
      onClick: () => { S.brodInfo = S.brodInfo === bt.id ? null : bt.id; oppdater(); } }, infoIkon(26)));
    const boks = h('div');
    boks.appendChild(rad);
    if (S.brodInfo === bt.id) boks.appendChild(brodInfoBoks(bt, paa ? K : null));
    /* «Er du sikker?» rett UNDER kortet man trykket, ikke etter hele lista:
       med varselet under folden så trykket ut som det ikke virket (ux-review
       01.08 — kortet lyser ikke opp før man har bekreftet). */
    if (S.byttBekreft === bt.id) {
      boks.appendChild(h('div', { class: 'varsel', style: 'margin-top:6px' },
        h('div', { style: 'font-weight:800;margin-bottom:4px' }, 'Bytte til ' + bt.navn + ' — starte på nytt?'),
        h('div', { style: 'font-size:.8rem;line-height:1.45' },
          'Da nullstilles deigvalgene dine (tillegg, vann, salt, grovhet og heveplan) til ' +
          bt.navn.toLowerCase() + 's egen oppskrift. Utstyr, maskin, logg og favoritter beholdes.'),
        h('div', { style: 'display:flex;gap:8px;margin-top:10px' },
          h('button', { class: 'btn btn-primary', 'data-hold': '', style: 'flex:1;font-size:.82rem', onClick: () => nyBakst(S.byttBekreft) }, 'Start på nytt'),
          h('button', { class: 'btn', style: 'flex:1;font-size:.82rem', onClick: () => { S.byttBekreft = null; oppdater(); } }, 'Avbryt'))));
    }
    return boks;
  })));

  // Størrelse
  const emneMasse = r.totalVekt / Math.max(S.antall, 1);
  wrap.appendChild(h('div', { class: 'kort', style: 'margin-top:14px' },
    h('div', { class: 'kort-num' }, 'Størrelse'),
    stepperRad('Antall brød', S.antall, 'antall', 1, 40, 1),
    stepperRad('Gram per brød', S.vekt, 'vekt', 100, 2000, 50),
    h('div', { style: 'margin-top:10px;font-size:.8rem;color:var(--color-neutral-700);font-variant-numeric:tabular-nums' },
      'Deigvekt ', h('b', null, g0(r.totalVekt)), ' · hver ca. ', h('b', null, g0(emneMasse)),
      // Pyrex-målet er bare relevant når man faktisk baker i Pyrexen — ellers er
      // det irrelevant støy midt i et sentralt tall.
      (r.prof && (r.prof.id === 'brod_glass_stal' || r.prof.id === 'brod_kloke')) ? ' · Pyrex-gryta er 21,5 cm innvendig' : ''),
    h('div', { style: 'margin-top:12px' },
      h('div', { class: 'felt-label' }, 'Kjøkkenvekta di viser'),
      // 0,01 g er tatt ut: ingen bruker finvekt på kjøkkenet, og alternativet
      // ga oppskriftene et presisjonsnivå ingen kan veie etter (Bjørn 02.08).
      h('div', { class: 'piller' }, ...[[1, 'hele gram'], [0.1, '0,1 g']].map(([v, navn]) =>
        h('button', { class: (S.vektTrinn || 1) === v ? 'paa' : '', onClick: () => { S.vektTrinn = v; oppdater(); } }, navn))))));

  nySpalte(wrap);
  // Form og kurv (styrer stekeutstyret, ikke bare utseendet)
  if (r.bt.rute !== 'preset') wrap.appendChild(tegnFormKurv(r, emneMasse));

  // Utstyr
  wrap.appendChild(tegnUtstyrValg(r));
  // Blanke ark — nederst, der man ser den når man leter etter den, og ikke
  // treffer den på vei gjennom oppskriften.
  wrap.appendChild(tegnStartPaaNytt());
  return wrap;
}
/* ⓘ-innholdet per brødtype. For den VALGTE typen følger stegkjeden med, generert
   fra kjede() — samme kilde som Tid og Prosess, så den kan ikke drifte. For de
   andre vises bare hva baksten er: kjeden deres avhenger av valg som ikke er
   gjort ennå, og en oppdiktet kjede ville vært verre enn ingen. */
function brodInfoBoks(bt, K) {
  const boks = h('div', { class: 'info-boks', style: 'margin:-2px 0 8px' });
  boks.appendChild(h('div', { class: 'hjelpetekst' }, bt.om || ''));
  if (K && K.length) {
    boks.appendChild(h('div', { class: 'felt-label', style: 'margin-top:10px;font-weight:800' },
      'Prosessen · totalt ' + fmt(K.totalT, 1) + ' t'));
    K.forEach((s, j) => boks.appendChild(h('div', { style: 'display:flex;gap:8px;align-items:baseline;font-size:.78rem;padding:3px 0;border-bottom:1px dotted var(--color-neutral-200)' },
      h('span', { style: 'flex:0 0 18px;color:var(--color-neutral-500);font-variant-numeric:tabular-nums' }, String(j + 1)),
      h('span', { style: 'flex:1' }, s.navn),
      h('span', { style: 'color:var(--color-neutral-600);font-variant-numeric:tabular-nums;white-space:nowrap' }, fmtTimer(s.varighet / 60)))));
    boks.appendChild(h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:6px' },
      'Tidene følger valgene dine — hele kjeden med klokkeslett ligger under Prosess.'));
  } else {
    boks.appendChild(h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:8px' },
      'Velg denne baksten for å se hele stegkjeden med tider.'));
  }
  return boks;
}

/* Emnets største mål i cm: kFaktor × ∛(masse i kg) × 10. Samme formel som
   ellers i appen, samlet ett sted. */
function emneMaalCm(f, emneMasse) {
  if (!f || !f.kFaktor) return null;
  return Math.cbrt(emneMasse / 1000) * f.kFaktor * 10;
}
/* Brukerens egen kurvstørrelse. Kurver finnes i mange mål, og om emnet passer
   er et spørsmål om DIN kurv — ikke om en antatt standardstørrelse. */
function kurvMaal(f) {
  if (!f || !f.standardMaal) return null;
  const eget = (S.kurvMaal || {})[f.id];
  return isFinite(eget) && eget > 0 ? eget : f.standardMaal;
}
function tegnFormKurv(r, emneMasse) {
  const boks = kort('Form og kurv', null);
  boks.appendChild(h('div', { class: 'valg', style: 'margin-top:6px' }, ...FORMER.map(f => {
    const paa = f.id === S.form;
    const cm = emneMaalCm(f, emneMasse);
    const maal = cm ? 'emnet blir ca. ' + fmt(cm, 0) + ' cm ' + (f.maal === 'lengde' ? 'langt' : 'tvers') : '';
    return h('button', { class: 'valgkort' + (paa ? ' paa' : ''), onClick: () => velgForm(f.id) },
      h('span', { style: 'flex:1;min-width:0' },
        h('span', { class: 'tittel', style: 'font-size:.98rem' }, f.navn),
        h('span', { class: 'undertittel' }, f.kort + (maal ? ' · ' + maal : ''))),
      paa ? h('span', { class: 'valgt-merke' }, ikonSvg('hake')) : null);
  })));
  const f = FORMER.find(x => x.id === S.form);
  // Kurvens mål som innstilling, og en ærlig sjekk mot emnet.
  if (f && f.standardMaal) {
    const mine = kurvMaal(f), cm = emneMaalCm(f, emneMasse);
    const egetSatt = isFinite((S.kurvMaal || {})[f.id]);
    /* Første gang SPØR appen i stedet for å bruke et tall den har funnet på.
       Kurver finnes i mange størrelser, og advarselen «emnet er for stort for
       kurven» er verdiløs — eller direkte feil — om den måles mot en antatt
       standard i stedet for kurven som står på kjøkkenet. */
    if (!egetSatt) boks.appendChild(h('div', { class: 'varsel' },
      h('div', { style: 'font-weight:800;margin-bottom:2px' }, 'Hvor stor er kurven din?'),
      h('div', { style: 'font-size:.8rem;line-height:1.45' },
        'Mål innvendig ' + (f.maal === 'lengde' ? 'lengde' : 'tverrmål') + ' i centimeter. Uten det måler appen emnet mot ' +
        fmt(f.standardMaal, 0) + ' cm — en vanlig størrelse, men ikke nødvendigvis din, og da blir advarslene under upålitelige.')));
    boks.appendChild(h('div', { class: 'gramrad' },
      h('span', { class: 'gramrad-lab' }, (f.maal === 'lengde' ? 'Kurvens lengde' : 'Kurvens tverrmål') +
        (egetSatt ? '' : ' (antatt)')),
      gramFelt(mine, v => {
        S.kurvMaal = Object.assign({}, S.kurvMaal);
        if (v > 0) S.kurvMaal[f.id] = v; else delete S.kurvMaal[f.id];
        oppdater();
      }, 'Kurvens mål i cm'),
      h('span', { class: 'gramrad-enhet' }, 'cm')));
    if (egetSatt && cm && cm > mine) boks.appendChild(h('div', { class: 'varsel' },
      'Emnet blir ca. ' + fmt(cm, 0) + ' cm og kurven din er ' + fmt(mine, 0) + ' cm. Del deigen i flere brød, eller bruk en større kurv — et emne som presses ned i en for kort kurv mister spenningen du nettopp bygget.'));
    else if (egetSatt && cm && cm < mine * 0.6) boks.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:8px' },
      'Emnet er ca. ' + fmt(cm, 0) + ' cm i en ' + fmt(mine, 0) + ' cm kurv. Det har god plass — men mye slark gjør at emnet flyter utover i stedet for å holdes oppreist.'));
  }
  if (f && f.advarsel) boks.appendChild(h('div', { class: 'varsel' }, f.advarsel));
  if (f) boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:8px' }, f.om, f.snitt ? h('div', { style: 'margin-top:6px' }, h('b', null, 'Snitt: '), f.snitt) : null));
  return boks;
}
function tegnUtstyrValg(r) {
  const boks = kort('Stekeutstyr', null);
  const u = UTSTYR.find(x => x.id === S.utstyr) || UTSTYR[0];
  // Favorittene øverst, med ★. Stjernen settes i Oppslag → Stekeutstyr; her er
  // den bare en gjenfinning. (★-et som lå hardkodet i ett av navnene er borte.)
  boks.appendChild(h('select', { class: 'sok', style: 'margin-top:6px', 'aria-label': 'Stekeutstyr',
    onchange: e => { S.utstyr = e.target.value; if (!S.stekeProfilManuell) S.stekeProfil = profilForUtstyr(S.utstyr, S.form); oppdater(); } },
    ...favForst(UTSTYR, 'utstyr').map(x => h('option', { value: x.id, selected: x.id === S.utstyr ? 'selected' : null },
      (erFavoritt('utstyr', x.id) ? '★ ' : '') + x.navn))));
  boks.appendChild(h('div', { style: 'display:flex;gap:12px;font-size:.76rem;color:var(--color-neutral-600);margin-top:8px;flex-wrap:wrap;font-variant-numeric:tabular-nums' },
    u.kontakt != null ? h('span', null, 'Kontakt ', h('b', null, u.kontakt + ' °C')) : null,
    h('span', null, 'Forvarm ', h('b', null, u.forvarm)), h('span', null, 'Damp: ', h('b', null, u.damp))));
  boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:6px' }, u.om));
  boks.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:8px' }, 'Gir stekeprofilen ', h('b', null, r.prof.navn), '. Best til: ' + u.best + '.'));
  boks.appendChild(h('button', { class: 'btn-ghost', style: 'margin-top:8px',
    onClick: () => { S.skjerm = 'oppslag'; S.oppslag = 'utstyr'; oppdater(); } },
    'Sammenlign oppsettene og merk favoritter ›'));
  // Pyrex i ovnen — vises bare når den valgte profilen faktisk har et varmt
  // alternativ, altså kloke-oppsettet. Se kommentaren ved `varm` i data.js for
  // hvorfor deig-i-gryta ikke får det samme.
  const grunn = BAKE_PROFILES.find(p => p.id === r.prof.id);
  if (grunn && grunn.varm) {
    const paa = !!S.pyrexIOvn;
    boks.appendChild(h('label', { class: 'pyrex-valg' + (paa ? ' paa' : '') },
      h('input', { type: 'checkbox', checked: paa ? 'checked' : null,
        onchange: e => { S.pyrexIOvn = e.target.checked; oppdater(); } }),
      h('span', null,
        h('b', null, 'Pyrexen står i ovnen'),
        h('span', { class: 'pv-under' }, 'Den varmes opp sammen med ovnen og blir stående mellom bakerundene — tas aldri kald inn i en varm ovn.'))));
    boks.appendChild(h('div', { class: 'konsekvens' }, paa
      ? [h('b', null, 'Steker på ' + grunn.varm.inn + ' °C'), ' i stedet for ' + grunn.inn + ' °C, ned til ' + grunn.varm.ned + ' °C. Uten oppvarmingssjokket er det ikke 220-gradersgrensen som setter taket lenger, så oppsettet kan kjøres som en støpejernsgryte — mer bunnvarme og bedre ovnsløft. Deigen ligger på stålet og rører aldri glasset.']
      : [h('b', null, 'Steker på ' + grunn.inn + ' °C.'), ' Taket er glassets termiske sprang på 220 °C: et romtemperert glass inn i en 260-graders ovn er 240 og kan sprekke. Lar du glasset stå i ovnen fra kald start, forsvinner den grensen — kryss av over.']));
    if (paa) boks.appendChild(h('div', { class: 'varsel fare' },
      h('b', null, 'To ting glasset ikke tåler: '), 'å settes tilbake i en varm ovn etter at det er blitt kaldt, og å kjøles raskt — legg det aldri i vann eller på en våt benk når du tar det av etter 20 minutter. La det kjøle i luft, eller sett det rett inn igjen mens det er varmt.'));
  }
  return boks;
}
function velgForm(id) { S.form = id; if (!S.stekeProfilManuell) S.stekeProfil = profilForUtstyr(S.utstyr, id); oppdater(); }
const UTSTYR_PROFIL = { stal15: 'brod_kloke', glass: 'brod_glass_stal', glass_stal: 'brod_glass_stal', stopejern: 'brod_gryte', apen: 'brod_apen', brett: 'brod_brett' };
function profilForUtstyr(utstyrId, formId) {
  // Tidligere ble avlangt + stål tvunget til åpen steking (antatt at ingen gryte
  // tok avlange emner). Med den avlange Pyrexen tar kloke-oppsettet avlange
  // brød fint, så det spesialtilfellet er fjernet.
  return UTSTYR_PROFIL[utstyrId] || 'brod_apen';
}
/* startForvalg() er fjernet sammen med startblokka på Brød-skjermen. */
/* Å velge en annen brødtype er å starte et NYTT bak — før tok den med seg alle
   deigvalgene (tillegg, vann, salt, heveplan) inn i den nye baksten, så en
   ciabatta arvet f.eks. solsikkefrøene fra brødet. Nå spørres det først
   («er du sikker?»), og bekreftelsen nullstiller oppskriftsvalgene til den nye
   bakstens standard. Utstyr, maskin, logg og favoritter beholdes — de er dine,
   ikke bakstens. */
function velgBrotype(id) {
  if (id === S.brotype || (id === 'grovbrod' && S.brotype === 'loff')) { S.byttBekreft = null; oppdater(); return; }
  S.byttBekreft = id;
  oppdater();
}
function nyBakst(id) {
  const bt = BTYPER.find(b => b.id === id) || BTYPER[0];
  Object.assign(S, {
    brotype: id,
    grov: STANDARD.grov, hyd: STANDARD.hyd, tid: STANDARD.tid,
    ff: STANDARD.ff, ffType: STANDARD.ffType,
    tillegg: bt.rute === 'preset' ? {} : Object.assign({}, STANDARD.tillegg),
    saltPct: null, heveplan: null, stekeProfilManuell: false,
    /* Profilen utledes av UTSTYRET, ikke satt til null.
       Med null falt motoren tilbake på BAKE_PROFILES[0] = støpejernsgryte på
       260 °C — mens utstyret fortsatt var Pyrex som klokke, med tak på 230.
       Det er nøyaktig den bruddrisikoen data.js selv advarer mot. */
    stekeProfil: profilForUtstyr(S.utstyr, STANDARD.form),
    form: (S.standardBrod && S.standardBrod.form) || STANDARD.form, aktivSteg: 0, aktivStegId: null, byttBekreft: null,
    paramInfo: null, tilleggInfo: null, melInfo: null,
    /* Disse hører til BAKSTEN og må vike, ikke arves inn i den nye.
       `melOverstyr` var verst: en egen melblanding slår presetets eget mel, så
       en ciabatta kunne bli bakt på 60 % sammalt rug — stikk i strid med det
       bekreftelsesteksten lover. */
    melOverstyr: null, melEndring: null, okDeig: false, autolyseMin: 0,
    ffTemp: null, ffTimer: null, handlelisteOk: false, kompSporsmal: false, brodInfo: null,
    /* Tidsvinduet og forferment-romtempen hører også til BAKSTEN: sto vindu-
       modusen igjen etter et brødtypebytte, viste Tid et aktivt vindukort som
       «fittet» mot en plan som alt var nullstilt — tallene stemte ikke med noe
       (teknisk review 01.08). */
    tidModus: 'ferdig', vinduStart: null, ffRomTid: null, ffRomTemp: null,
    stegKvitt: {}               // kvitteringene hører til baket, ikke til det neste
  });
  if (bt.antall) S.antall = bt.antall;
  if (bt.vekt) S.vekt = bt.vekt;
  // Preset forutsetter sin egen forferment (ciabatta = biga). Synk den, ellers
  // ville motoren gitt presetet ingen forferment før brukeren slår den på manuelt.
  if (bt.rute === 'preset') {
    const pr = PRESETS.find(p => p.id === id);
    if (pr && pr.forferment) { S.ff = !!pr.forferment.bruk; S.ffType = pr.forferment.type === 'pate' ? 'biga' : pr.forferment.type; }
    /* Presetet EIER stekingen sin (ciabatta 260° midt i ovnen, focaccia i form
       uten damp) — utstyrsutledningen ga alle presetene generisk brød-profil,
       så en ciabatta ble stekt 45 min under Pyrex-klokke (baker-review 01.08).
       Finnes presetets profil, brukes den; brukeren kan fortsatt overstyre. */
    if (pr && pr.steking && BAKE_PROFILES.find(p => p.id === pr.steking)) S.stekeProfil = pr.steking;
  }
  oppdater();
}

/* ---------- Start på nytt ----------
   Etter mange bak og mye justering er tilstanden et lappeteppe av valg man
   ikke husker å ha tatt (Bjørn 02.08: «litt kaos»). Dette er blanke ark for
   OPPSKRIFTEN — ikke for appen.

   Hvitelisten sier hva som BESTÅR, ikke hva som skal bort: det du eier
   (loggen, favorittene), utstyret ditt, maskinmålingene og kjøkkenets
   temperaturer. Alt annet faller tilbake til standard. Skrevet slik med vilje
   — et nytt oppskriftsfelt som legges til senere blir da nullstilt av seg
   selv, mens en svarteliste stille ville latt det overleve. */
const BEHOLD_VED_NYSTART = [
  // Ditt, ikke bakstens
  'loggListe', 'loggSlettet', 'favoritter', 'standardBrod', 'oppdatert', 'kjokkenOk',
  // Utstyret på kjøkkenet og målingene av det
  'utstyr', 'maskin', 'vektTrinn', 'egenFriksjon', 'pyrexIOvn', 'kurvMaal',
  'kalib', 'kalibFor', 'kalibVekt', 'friksjonKalibrert', 'delteKalib', 'kalibDelt',
  // Kjøkkenet selv: rommet, kranvannet, skapet, boden, og hva loggen har lært
  'gjaerJuster',
  'romTemp', 'melTemp', 'kjolTemp', 'kjolskapTemp', 'svalTemp'
];
function startPaaNytt() {
  // Bilder i det ULAGREDE loggskjemaet forsvinner med nullstillingen — rydd
  // filene i bøtta også, ellers blir de foreldreløse der oppe.
  const forkastes = (S.lgBilder || []).concat(...(S.lgBrod || []).map(r => (r && r.bilder) || []));
  if (forkastes.length) slettSkyBilde(forkastes);
  const beholdt = {};
  BEHOLD_VED_NYSTART.forEach(k => { if (S[k] !== undefined) beholdt[k] = S[k]; });
  const ny = Object.assign(nyStandard(), beholdt);
  /* Har du et standardbrød, ER det utgangspunktet ditt — «start på nytt» skal
     lande der appen lander ved en fersk oppstart, ikke på fabrikkoppsettet. */
  if (ny.standardBrod && typeof ny.standardBrod === 'object') {
    Object.keys(ny.standardBrod).forEach(k => { ny[k] = ny.standardBrod[k]; });
  }
  ny.skjerm = 'brodet';
  S = ny;
  if (window.__FB) window.__FB.S = S;
  _nullstillScroll = true;
  lagre(); render();
}
/* Knappen nederst på Brød — bevisst nedtonet og bak en bekreftelse: den
   kaster arbeid, og skal ikke kunne treffes på vei til noe annet. */
function tegnStartPaaNytt() {
  const boks = h('div', { style: 'margin-top:18px' });
  if (S.nyStartBekreft) {
    const uferdig = [
      (S.lgNavn || '').trim() ? 'navnet' : null,
      (S.lgBilder || []).length ? 'bildene' : null,
      (S.lgBrod || []).some(r => r && (r.kommentar || (r.bilder || []).length)) ? 'brødkommentarene' : null
    ].filter(Boolean);
    boks.appendChild(h('div', { class: 'varsel' },
      h('div', { style: 'font-weight:800;margin-bottom:4px' }, 'Starte på nytt?'),
      h('div', { style: 'font-size:.8rem;line-height:1.45' },
        'Oppskriften, tidsplanen og avhukingene i Prosess nullstilles' +
        (S.standardBrod ? ' til standardbrødet ditt' : '') + '. ' +
        (uferdig.length ? 'Loggskjemaet du ikke har lagret ennå (' + uferdig.join(', ') + ') tømmes også. ' : '') +
        'Bakeloggen, favorittene, utstyret, maskinmålingene og temperaturene på kjøkkenet ditt beholdes.'),
      h('div', { style: 'display:flex;gap:8px;margin-top:10px' },
        h('button', { class: 'btn btn-primary', 'data-hold': '', style: 'flex:1.4;font-size:.82rem',
          onClick: () => { S.nyStartBekreft = false; startPaaNytt(); } }, 'Start på nytt'),
        h('button', { class: 'btn', style: 'flex:1;font-size:.82rem',
          onClick: () => { S.nyStartBekreft = false; oppdater(); } }, 'Avbryt'))));
  } else {
    boks.appendChild(h('button', { class: 'btn btn-full', style: 'font-size:.82rem',
      onClick: () => { S.nyStartBekreft = true; oppdater(); } }, '↺ Start på nytt'));
    boks.appendChild(h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:6px;line-height:1.45' },
      'Blanke ark for oppskriften. Loggen, favorittene og utstyret ditt beholdes.'));
  }
  return boks;
}

/* ---------- Redigerbart gramtall ----------
   Ser ut som tallet det erstatter, men er et felt. `onchange` og ikke `oninput`:
   skriver du «7» på vei til «700», skal ikke oppskriften løses om for 7 g først
   — og en re-render midt i tastingen ville dessuten tatt fokus fra feltet. */
function gramFelt(verdi, settInn, etikett) {
  return h('input', {
    class: 'gramfelt', type: 'number', inputmode: 'numeric', min: 0, step: 10,
    value: Math.round(verdi), 'aria-label': etikett,
    /* `select()` markerer hele verdien — og på Android utløser en markering
       systemets kopier/lim-verktøylinje, som spretter opp over appen ved hvert
       eneste felt man tar i. Praktisk med mus, plagsomt med finger. Derfor bare
       når det faktisk finnes en presis peker. */
    onfocus: e => { try { if (window.matchMedia('(pointer: fine)').matches) e.target.select(); } catch (err) {} },
    onchange: e => {
      /* Komma OG tomt felt må håndteres. `+''` er 0, ikke NaN, så et tomt eller
         komma-avvist felt (type=number gir value='' for «500,5») satte før melet
         til 0 g stille. parseFloat med komma→punktum, og tomt/ugyldig ruller
         tilbake til vist verdi i stedet for å nulle raden. */
      const raw = String(e.target.value).replace(',', '.').trim();
      const v = parseFloat(raw);
      if (raw === '' || !isFinite(v) || v < 0) { render(); return; }
      settInn(v);
    }
  });
}
/* «Anbefalt»-knapp for et nivå. Vises bare når du faktisk står et annet sted enn
   anbefalingen — ellers ville den vært en knapp som ikke gjør noe. */
function anbefaltKnapp(naa, anbefalt, settInn, enhet) {
  if (Math.abs((+naa || 0) - anbefalt) < 0.05) return null;
  return h('button', { class: 'anbefalt-knapp', onClick: () => settInn(anbefalt) },
    'Bruk anbefalt: ' + fmt(anbefalt, anbefalt % 1 ? 1 : 0) + (enhet || ''));
}

function stepperRad(label, verdi, felt, min, max, steg) {
  /* Utgangspunktet er den VISTE verdien, ikke `S[felt]`.
     Er feltet null (som `ffTemp` er til man rører den), viste raden planens
     21 °C mens `(S[felt] || 0)` regnet fra 0 — og «+» klemte bare mot `max`.
     Ett trykk sendte forfermenten til 1 °C, og gjærdosen fra 0,6 til 224 gram. */
  /* `isFinite(null)` er TRUE (Number(null) === 0), så en null-sjekk må komme
     først. Uten den falt `ffTemp: null` tilbake på 0 og «+» ga 1 °C. */
  const naa = (S[felt] != null && isFinite(S[felt])) ? +S[felt]
            : (verdi != null && isFinite(verdi)) ? +verdi : min;
  /* Vis alltid et rent tall med komma-desimal, aldri en rå float som
     «1.8340080864093424». Antall desimaler følger stegstørrelsen: heltallssteg
     gir heltall, ellers én desimal — som er det fineste noen stepper her bruker. */
  const dec = Number.isInteger(steg) ? 0 : 1;
  const sett = v => { S[felt] = Math.min(max, Math.max(min, Math.round(v / steg) * steg)); oppdater(); };
  return h('div', { class: 'stepper-blokk' },
    h('div', { class: 'felt-label' }, label),
    h('div', { class: 'stepper' },
      h('button', { 'aria-label': 'Mindre ' + label, onClick: () => sett(naa - steg) }, '−'),
      h('input', { type: 'text', inputmode: 'numeric', value: fmt(naa, dec), 'aria-label': label,
        onblur: e => { const v = parseFloat(e.target.value.replace(',', '.')); if (!isNaN(v)) sett(v); else oppdater(); } }),
      h('button', { 'aria-label': 'Mer ' + label, onClick: () => sett(naa + steg) }, '+')));
}

/* ============================================================
   2 · DEIGEN
   ============================================================ */
function tegnDeigen(r) {
  const wrap = h('div');
  const erPreset = r.bt.rute === 'preset';

  // 1 · Grovhet — segmenterte piller (0/10/25/40/60/80), som designet
  if (!erPreset) {
    const bk = r.brodskala;
    const trinn = [0, 10, 25, 50, 75, 100];
    const boks = h('div', { class: 'kort' },
      h('div', { class: 'kort-hode' },
        h('span', { class: 'kort-num', style: 'display:inline' }, '1 · Hvor grovt'),
        h('span', { class: 'h-verdi' }, fmt(bk.pct, 0) + ' % · ' + bk.kort.toLowerCase() + (S.melOverstyr ? ' · egen blanding' : ''))),
      /* Har du en EGEN melblanding, stemmer den sjelden med et av de faste
         trinnene — den faktiske grovheten står i overskriften (f.eks. 19 %). Da
         skal ingen pille lyse «10 %», for det var bare startpunktet du siden
         endret. Velger du en pille, ber du om den anbefalte blandingen for det
         trinnet, og egenblandingen viker (melOverstyr = null). */
      h('div', { class: 'piller tett' }, ...trinn.map(t =>
        h('button', { class: (!S.melOverstyr && S.grov === t) ? 'paa' : '', onClick: () => { S.grov = t; S.melOverstyr = null; oppdater(); } }, t + ' %'))),
      h('div', { class: 'konsekvens', style: 'margin-top:12px' }, grovKonsekvens(r)));
    wrap.appendChild(boks);
  }

  // 2 · Meltypene — glutenbidrag + protein, stort gramtall, ⓘ
  const sumKr = r.mel.reduce((s, m) => s + (m.kost || 0), 0);
  const melBoks = h('div', { class: 'kort' },
    h('div', { class: 'kort-hode' },
      h('span', { class: 'kort-num', style: 'display:inline' }, '2 · Meltypene'),
      h('span', { class: 'h-meta' }, 'Sum mel ' + g0(r.melTotal) + ' · 100 % · ' + fmt(sumKr, 0) + ' kr')));
  r.mel.forEach((m, i) => {
    const info = (typeof MEL_INFO !== 'undefined') && MEL_INFO[m.id];
    const flour = FLOURS.find(f => f.id === m.id) || {};
    const bidrag = info && GLUTENBIDRAG_TEKST[info.glutenbidrag] ? GLUTENBIDRAG_TEKST[info.glutenbidrag].navn : '';
    const fav = erFavoritt('mel', m.id);
    /* Stjerna står BAK navnet, som en merkelapp på melet — ikke som en pille.
       Den er brukerens egen (satt i Oppslag → Mel & korn), aldri hardkodet:
       ★-ene som lå i tre av melnavnene er fjernet nettopp derfor. */
    melBoks.appendChild(h('div', { class: 'melrad2' + (i === 0 ? ' forst' : '') },
      h('div', { class: 'm-navn' },
        h('div', { class: 'n' }, m.navn, fav ? h('span', { class: 'fav-stjerne', title: 'Favoritt' }, '★') : null),
        h('div', { class: 'sub' }, melUndertekst(m, flour, bidrag))),
      // Gram er redigerbart. Har du 500 g igjen av en melsort, skriver du 500 —
      // i stedet for å regne ut hvilken andel det blir. Selve omregningen ligger
      // i engine.js (settMelGram), som itererer fordi melmengden avhenger av
      // andelene og andelene av melmengden.
      h('div', { class: 'm-tall' },
        // Endringen utføres IKKE her. Den legges som et spørsmål (`melEndring`),
        // fordi «hva skal gi etter» har flere rimelige svar og appen tok det
        // stilltiende før: den fordelte alltid differansen på de andre meltypene.
        gramFelt(m.gram, nyGram => {
          if (Math.abs(nyGram - m.gram) < 0.5) return;
          S.melEndring = { i, gram: nyGram, fra: Math.round(m.gram) };
          oppdater();
        }, 'Gram ' + m.navn),
        h('div', { class: 'p' }, fmt(m.pct, 0) + ' %')),
      h('button', { class: 'info-ring', 'aria-label': 'Info om ' + m.navn, onClick: () => { S.tilleggInfo = null; S.melInfo = S.melInfo === m.id ? null : m.id; oppdater(); } }, infoIkon(26)),
      // × til HØYRE på raden, etter info — «fjern denne meltypen». Lå før inne i
      // navnekolonnen til venstre, der den svevde under undertoksten.
      r.mel.length > 1 ? h('button', { class: 'm-fjern', 'aria-label': 'Fjern ' + m.navn,
        onClick: () => {
          const liste = (gyldigOverstyring(S.melOverstyr) || r.melListe).filter((_, j) => j !== i);
          S.melOverstyr = liste.length ? liste : null;
          oppdater();
        } }, '×') : null));
    if (S.melInfo === m.id && info) {
      const linjer = [];
      if (info.plus) info.plus.forEach(p => linjer.push(['+', p, 'var(--color-accent-2-700)']));
      if (info.minus) info.minus.forEach(p => linjer.push(['−', p, 'var(--color-danger)']));
      if (!linjer.length && flour.notat) linjer.push(['', flour.notat, 'var(--color-neutral-700)']);
      melBoks.appendChild(h('div', { class: 'info-boks' }, ...linjer.map(([l, tk, f]) =>
        h('div', { class: 'info-linje' }, h('span', { class: 'etikett', style: 'flex:0 0 18px;color:' + f }, l), h('span', { class: 'tekst' }, tk)))));
    }
  });
  // Legg til / fjern meltype. Uten dette var melblandingen låst til det
  // grovhetstrappa fant på, og en meltype man faktisk har i skapet kunne ikke
  // komme inn i oppskriften i det hele tatt.
  melBoks.appendChild(tegnMelLeggTil(r));
  // Spørsmålet etter en gramendring: hva skal gi etter?
  const melSp = tegnMelEndring(r);
  if (melSp) melBoks.appendChild(melSp);
  // Praktisk melgrense (maxPct). En egen blanding kan settes langt utenfor det
  // et mel tåler i et frittstående brød — 100 % rug, 40 % havre — og da må
  // brukeren få vite HVA det koster, ikke bare at deigen «flyter ut».
  const ma = r.melAdvarsler;
  if (ma && ma.over) {
    const rader = ma.perMel.map(p =>
      h('div', { class: 'info-linje' },
        h('span', { class: 'etikett', style: 'flex:0 0 18px;color:var(--color-danger)' }, '⚠'),
        h('span', { class: 'tekst' },
          h('b', null, p.navn), ' ligger på ' + fmt(p.pct, 0) + ' %, over det praktiske taket på ' + p.maxPct + ' %' +
          (p.bidrag === 'bryterned' ? ' — rug har ikke gluten og amylasen bryter ned stivelsen.'
           : p.styrke === 'ingen' ? ' — dette melet har ingen bakeevne og bærer ikke et emne alene.'
           : ' — over dette rives eller lukkes deigen i stedet for å reise seg.'))));
    const raad = [];
    if (ma.trengerSyre) raad.push('Bruk surdeig eller 1–2 % eddik mot rugens amylase.');
    if (ma.maaIForm) raad.push('Bak i FORM — dette emnet holder ikke fasongen fritt.');
    raad.push('Reduser hevemålet og la brødet hvile 12–24 t før skjæring.');
    melBoks.appendChild(h('div', { class: 'varsel fare' },
      h('div', { style: 'margin-bottom:6px' }, h('b', null, 'Melblandingen er utenfor det som gir et trygt brød.')),
      ...rader,
      h('div', { style: 'margin-top:6px;font-size:.82rem;color:var(--color-neutral-700)' }, raad.join(' '))));
  }
  // Veien tilbake til anbefalingen. Uten den er en egen blanding en enveisdør,
  // og grovhetsdialen ser ut som den har sluttet å virke.
  if (S.melOverstyr) {
    /* Knappen skal beskrive blandingen du går tilbake TIL — grovhetstrinnet du
       satte — ikke den egne blandingen du står på nå. Før brukte den den EGNE
       blandingens grovhet (f.eks. 19 %) og hardkodet ordet «grovt», så den både
       viste feil tall og motsa grovhetskortet over (som klassifiserte samme tall
       som «fint» etter Brødskala). Nå regnes den anbefalte blandingen (uten
       overstyring), og både prosenten og klassen kommer derfra — samme språk som
       kortet over. */
    const anbefalt = regn({ ...S, melOverstyr: null });
    const ab = anbefalt.brodskala;
    melBoks.appendChild(h('div', { class: 'varsel', style: 'margin-top:10px' },
      h('div', null, h('b', null, 'Du har din egen melblanding.'), ' Grovhetstrinnene over styrer den ikke lenger.'),
      h('button', { class: 'btn', style: 'margin-top:8px;width:100%;font-size:.82rem',
        onClick: () => { S.melOverstyr = null; oppdater(); } },
        'Tilbake til anbefalt blanding · ' + fmt(ab.pct, 0) + ' % · ' + ab.kort.toLowerCase())));
  }
  /* En kostnad uten dato er en påstand uten holdbarhet.
     Prisene sto fra Bjørns gamle regneark og var flere år gamle — siktet
     hvetemel på 10 kr/kg, sammalt rug på 30 der den ligger på 17. Nå står det
     hvor de er hentet og når, og hvilke som ikke lot seg etterprøve. */
  if (typeof PRIS_HENTET !== 'undefined') {
    const anslag = r.mel.filter(m => {
      const f = FLOURS.find(x => x.id === m.id);
      return f && f.prisAnslag && (m.gram || 0) > 0;
    });
    melBoks.appendChild(h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:8px;line-height:1.45' },
      'Kiloprisene er hentet ' + PRIS_HENTET + ' fra ' + PRIS_KILDE + '.' +
      (anslag.length
        ? ' ' + anslag.map(m => m.navn).join(', ') + (anslag.length > 1 ? ' er anslag' : ' er et anslag') +
          ' — de fantes ikke å slå opp, så kostnaden for dem er omtrentlig.'
        : '')));
  }
  melBoks.appendChild(h('button', { class: 'btn-ghost', style: 'margin-top:8px', onClick: () => { S.skjerm = 'oppslag'; S.oppslag = 'mel'; oppdater(); } },
    'Se melbiblioteket — fordeler, ulemper og tak ›'));
  wrap.appendChild(melBoks);

  // 3 · Vann (preset låser)
  if (!erPreset) {
    // Taket og anbefalingen kommer nå fra motoren, ikke fra en formel gjentatt
    // her. To steder å regne det samme er to steder å komme i utakt.
    // Gulv til 0,1 (ikke hele tall): hydAnbefalt ligger nå på 0,1-rutenett, og et
    // heltallsavrundet tak kunne runde NED under anbefalingen, så «bruk anbefalt»
    // havnet i rød sone. Samme rutenett på begge holder dem i takt.
    const tak = Math.floor(r.tak * 10) / 10;
    const anb = r.hydAnbefalt;
    const lab0 = vannMerke(S.hyd, anb, tak);
    const verdiEl = h('span', { class: 'skyver-verdi' }, gradTxt(S.hyd) + ' %');
    const merkeEl = h('span', { class: 'skyver-klasse', style: 'background:' + lab0.bg + ';color:' + lab0.farge }, lab0.merke);
    const guideEl = h('div', { class: 'konsekvens' }, vannGuide(S.hyd, anb, tak, r));
    // Live-oppdatering UNDER draget (oninput) uten full re-render — så tallet og
    // merkelappen følger fingeren. Selve utregningen skjer på slipp (onchange).
    const oppdaterLive = v => {
      verdiEl.textContent = gradTxt(v) + ' %';
      const m = vannMerke(v, anb, tak);
      merkeEl.textContent = m.merke;
      merkeEl.setAttribute('style', 'background:' + m.bg + ';color:' + m.farge);
      guideEl.textContent = vannGuide(v, anb, tak, r);
      if (vk) vk.className = 'kort sone-' + m.sone;
    };
    const vk = kort('3 · Vann', 'hydrering',
      h('div', { class: 'skyver-topp' }, verdiEl, merkeEl),
      // Taket kan ligge på 88 for en grov blanding. En skyver som stopper på 86
      // kan da ikke nå appens egen anbefaling.
      h('input', { type: 'range', class: 'skyver', 'aria-label': 'Vann i prosent av melet', min: 62, max: 88, step: 0.5, value: S.hyd,
        oninput: e => oppdaterLive(+e.target.value),
        onchange: e => { S.hyd = +e.target.value; oppdater(); } }),
      // Gramtallet er det man faktisk heller opp, og lå før bare som en bisetning
      // i konsekvenslinja. Nå står det som eget, redigerbart felt: skriver du
      // 700, løses prosenten om (settVannGram i engine.js).
      h('div', { class: 'gramrad' },
        h('span', { class: 'gramrad-lab' }, 'Vann i deigen'),
        gramFelt(r.vannTotal, nyGram => { S.hyd = settVannGram(S, nyGram); oppdater(); }, 'Gram vann'),
        h('span', { class: 'gramrad-enhet' }, 'g')),
      /* Anbefalingen følger melet i bollen. 74 % gjelder siktet butikkmel; kli
         og fullkorn suger 16–19 % mer, og da er 74 % en tørr deig, ikke en
         normal en. */
      h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:6px' },
        r.grovAndel < 0.01
          ? 'Anbefalt ' + gradTxt(anb) + ' % for ' + (r.erBrodform ? 'brød i brødform' : r.medLokk ? 'brød i gryte med lokk' : 'et frittstående brød') + ' på siktet butikkmel.'
          : 'Anbefalt ' + gradTxt(anb) + ' % for melblandingen din — grovt mel og fullkorn suger mer vann enn siktet hvete, så 74 % ville gitt en stram, tørr deig her.'),
      anbefaltKnapp(S.hyd, anb, v => { S.hyd = v; oppdater(); }, ' %'),
      guideEl,
      h('div', { style: 'font-size:.78rem;color:var(--color-neutral-600);margin-top:6px;font-variant-numeric:tabular-nums' }, vannKonsekvens(r)),
      infoUtfelling('hydrering'));
    vk.className = 'kort sone-' + lab0.sone;
    if (S.hyd > tak) vk.appendChild(h('div', { class: 'varsel fare' },
      (r.erBrodform ? 'Melblandingen din (vektet styrke ' + fmt(r.styrkeVektet, 1) + ') tåler anslagsvis ' + gradTxt(tak) + ' % vann. '
                    : 'Et ' + (r.medLokk ? 'emne i gryte med lokk' : 'frittstående emne') + ' av denne melblandingen bærer anslagsvis ' + gradTxt(tak) + ' % før det flyter ut i stedet for å reise seg. ') +
      'Du ligger ' + gradTxt(Math.round((S.hyd - tak) * 10) / 10) + ' pp over — ' + (r.erBrodform ? 'bytt inn sterkere mel eller senk vannet.' : 'bak i brødform, eller senk vannet.')));
    /* Form-nudge (baker-funn): når vannet blandingen TRENGER overstiger det et
       frittstående emne bærer, er det signalet om å bruke form — ikke om å tørke
       ut deigen. Den snur en høy hydrering fra advarsel til begrunnelse for form. */
    if (!r.erBrodform && !r.medLokk && (r.hydBehov > r.takFri + 2 || r.grovAndel > 0.40 || r.rugAndel > 0.25)) {
      vk.appendChild(h('div', { class: 'varsel' },
        'Denne melblandingen trenger ~' + gradTxt(r.hydBehov) + ' % vann for ikke å bake tørr, men et frittstående emne bærer bare ~' + gradTxt(r.takFri) + ' % før det flyter ut. Bak i brødform — da kan du gi deigen vannet den trenger uten at den mister fasongen. (Gryte med lokk hjelper litt, men ikke like mye.)'));
    }
    /* Samme signal MED lokk: gryta gir bare +2 pp over strukturtaket, så en
       blanding som trenger mer enn det, presser fortsatt mot grensen. Før nådde
       denne beskjeden aldri fram i standardoppsettet (lokk er på som standard) —
       brukeren fikk anbefalingen uten å få vite at brødform er det romslige
       valget for blandingen hans (baker-review 01.08). */
    else if (!r.erBrodform && r.medLokk && r.hydBehov > r.takFri + 2) {
      vk.appendChild(h('div', { class: 'varsel' },
        'Denne melblandingen trenger ~' + gradTxt(r.hydBehov) + ' % vann for ikke å bake tørr — mer enn et frittstående emne bærer (~' + gradTxt(r.takFri) + ' %). Gryta med lokk gir litt støtte, så anbefalingen holder seg like under grytetaket. Vil du gi deigen vannet med god margin, er brødform det trygge valget.'));
    }
    wrap.appendChild(vk);
  }

  nySpalte(wrap);
  // 4–6 · Frø, korn, smak
  wrap.appendChild(tilleggSeksjon(r));

  // Dose–respons: hva valgene koster (ovnsløft/smak/saftighet), interpolert fra
  // de målte kurvene i TILLEGG_EFFEKT.
  wrap.appendChild(tegnDoseRespons(r));

  // 7 · Salt (preset låser)
  if (!erPreset) {
    const saltN = S.saltPct != null ? S.saltPct : 1.8;
    const saltVerdiEl = h('span', { class: 'skyver-verdi' }, fmt(saltN, 1) + ' %');
    const sm0 = saltMerke(saltN);
    const saltMerkeEl = h('span', { class: 'skyver-klasse', style: 'background:' + sm0.bg + ';color:' + sm0.farge }, sm0.merke);
    const saltKort = kort('7 · Salt', 'saltPct',
      h('div', { class: 'skyver-topp' }, saltVerdiEl, saltMerkeEl),
      h('input', { type: 'range', class: 'skyver', 'aria-label': 'Salt i prosent av melet', min: 1.4, max: 2.4, step: 0.1, value: saltN,
        oninput: e => {
          const v = +e.target.value;
          saltVerdiEl.textContent = fmt(v, 1) + ' %';
          const m = saltMerke(v);
          saltMerkeEl.textContent = m.merke;
          saltMerkeEl.setAttribute('style', 'background:' + m.bg + ';color:' + m.farge);
          saltKort.className = 'kort sone-' + m.sone;
        },
        onchange: e => { S.saltPct = +e.target.value; oppdater(); } }),
      h('div', { class: 'konsekvens' }, g0(r.salt) + ' salt. Salt strammer glutenet og bremser gjæren; 1,8–2,0 % er sonen.'),
      anbefaltKnapp(saltN, 1.8, v => { S.saltPct = v; oppdater(); }, ' %'),
      infoUtfelling('saltPct'));
    saltKort.className = 'kort sone-' + sm0.sone;
    wrap.appendChild(saltKort);
  }

  // Forferment og autolyse har EGNE skjermer (steg 3 og 4) — de lå her som
  // seksjon 8–9, og skjermen ble for lang å scrolle (Bjørn 02.08).
  return wrap;
}

/* Undertekst per mel: hva det GIR først, hva det koster etterpå.
   Linja sa før bare glutenbidraget — «Fortynner», «Bryter ned» — så et helt
   melbibliotek leste som en liste over ting som ødelegger brødet. Hver meltype
   er valgt av en grunn, og den grunnen skal stå først. `MEL_INFO.plus[0]` er
   melets egen begrunnelse; glutenbidraget følger etter som kostnaden. */
function melUndertekst(m, flour, bidrag) {
  const info = (typeof MEL_INFO !== 'undefined') && MEL_INFO[m.id];
  const gir = info && info.plus && info.plus.length ? info.plus[0] : null;
  const deler = [gir, bidrag, flour.protein != null ? fmt(flour.protein, 1) + ' g protein' : null];
  return deler.filter(Boolean).join(' · ');
}

/* Legg til en meltype, og fjern en du ikke vil ha.
   Skriver til `S.melOverstyr`, samme mekanisme som gramredigeringen: fra det
   øyeblikket man rører blandingen er den brukerens, og grovhetstrinnene styrer
   den ikke lenger (varselet rett under sier fra, og tar deg tilbake). */
function tegnMelLeggTil(r) {
  const boks = h('div', { style: 'margin-top:12px' });
  const brukt = new Set(r.mel.map(m => m.id));
  const ledige = FLOURS.filter(f => !brukt.has(f.id));
  if (!ledige.length) return boks;

  if (!S.melVelger) {
    boks.appendChild(h('button', { class: 'btn', style: 'width:100%;font-size:.84rem',
      onClick: () => { S.melVelger = true; oppdater(); } }, '+ Legg til meltype'));
    return boks;
  }
  /* ETT trykk legger melet inn. Første utgave hadde en nedtrekksliste og en
     «legg til»-knapp: man måtte velge, og så bekrefte valget man nettopp gjorde.
     Nå er lista selve handlingen. Favoritter øverst, fordi det er dem man
     som regel er ute etter. */
  boks.appendChild(h('div', { style: 'display:flex;align-items:baseline;gap:8px' },
    h('div', { class: 'felt-label', style: 'flex:1;font-weight:800' }, 'Velg meltype å legge til'),
    h('button', { class: 'btn-ghost', style: 'font-size:.78rem', onClick: () => { S.melVelger = false; oppdater(); } }, 'Avbryt')));

  const leggTil = id => {
    /* Ny meltype kommer inn på 10 % og de andre skaleres til 90 %, så summen
       blir 100 uansett hva den var. 0 % ville gitt en rad som ikke gjorde noe. */
    const grunn = (gyldigOverstyring(S.melOverstyr) || r.melListe).map(m => ({ ...m }));
    const sum = grunn.reduce((s2, m) => s2 + m.pct, 0) || 100;
    S.melOverstyr = grunn.map(m => ({ id: m.id, pct: m.pct / sum * 90 })).concat([{ id, pct: 10 }]);
    S.melVelger = false;
    oppdater();
  };
  const liste = h('div', { class: 'melvelger' });
  const favs = ledige.filter(f => erFavoritt('mel', f.id));
  const rad = f => h('button', { class: 'melvelger-rad', onClick: () => leggTil(f.id) },
    kornTegning(f.id),
    h('span', { style: 'flex:1;min-width:0;text-align:left' },
      h('span', { style: 'display:block;font-weight:700;font-size:.86rem' },
        f.navn, erFavoritt('mel', f.id) ? h('span', { class: 'fav-stjerne' }, '★') : null),
      h('span', { style: 'display:block;font-size:.76rem;color:var(--color-neutral-600)' },
        f.gruppe + ' · ' + fmt(f.protein, 1) + ' g protein')),
    h('span', { style: 'color:var(--color-accent-700);font-weight:800;font-size:1.1rem' }, '+'));
  if (favs.length) {
    liste.appendChild(h('div', { class: 'felt-label', style: 'margin-top:6px' }, 'Favorittene dine'));
    favs.forEach(f => liste.appendChild(rad(f)));
  }
  let gruppe = '';
  ledige.filter(f => !erFavoritt('mel', f.id)).forEach(f => {
    if (f.gruppe !== gruppe) {
      gruppe = f.gruppe;
      liste.appendChild(h('div', { class: 'felt-label', style: 'margin-top:8px' }, gruppe));
    }
    liste.appendChild(rad(f));
  });
  boks.appendChild(liste);
  return boks;
}

/* «Du satte X til N g — hva skal gi etter?»
   Før fordelte appen differansen på de andre meltypene uten å si fra. Det er ett
   rimelig svar av tre, og de to andre er ofte de man mener: at ÉN bestemt meltype
   skal gi etter (rugen er kanskje dosert bevisst), eller at ingen skal det og
   deigen heller får vokse. */
function tegnMelEndring(r) {
  const e = S.melEndring;
  if (!e || !r.mel[e.i]) return null;
  const navn = r.mel[e.i].navn;
  const opp = e.gram > e.fra;
  const diff = Math.abs(Math.round(e.gram - e.fra));
  const boks = h('div', { class: 'varsel', style: 'margin-top:10px' },
    h('div', { style: 'font-weight:800;margin-bottom:2px' },
      navn + ': ' + e.fra + ' → ' + Math.round(e.gram) + ' g'),
    h('div', { style: 'font-size:.8rem;line-height:1.45;margin-bottom:8px' },
      'Deigvekten er fast, så ' + diff + ' g må ' + (opp ? 'tas fra' : 'gå til') +
      ' noe annet. Hva vil du at det skal være?'));
  const velg = (fn) => { fn(); S.melEndring = null; oppdater(); };
  const knapp = (tekst, under, fn) => h('button', { class: 'valgkort', style: 'margin-bottom:6px', onClick: () => velg(fn) },
    h('span', { style: 'flex:1;min-width:0' },
      h('span', { style: 'display:block;font-weight:700;font-size:.86rem' }, tekst),
      h('span', { class: 'undertittel' }, under)));

  boks.appendChild(knapp('De andre meltypene deler på det', 'Alle andre justeres proporsjonalt — blandingsforholdet mellom dem holdes',
    () => { S.melOverstyr = settMelGram(S, e.i, e.gram); }));
  r.mel.forEach((m, j) => {
    if (j === e.i) return;
    boks.appendChild(knapp((opp ? 'Reduser ' : 'Øk ') + m.navn,
      'Bare denne endres — ' + g0(m.gram) + ' ' + (opp ? '−' : '+') + ' ' + diff + ' g. De øvrige står',
      () => { S.melOverstyr = settMelGramMot(S, e.i, e.gram, j); }));
  });
  // Retningen må stå riktig i teksten: reduserer man en meltype og ingen andre
  // skal ta over, KRYMPER deigen — den vokser ikke.
  const nyVekt = settMelGramMerDeig(S, e.i, e.gram).vekt;
  boks.appendChild(knapp('Ingen — la deigen ' + (opp ? 'vokse' : 'krympe'),
    'De andre meltypene står urørt. Brødvekten går ' + S.vekt + ' → ' + nyVekt + ' g/brød',
    () => { const ut = settMelGramMerDeig(S, e.i, e.gram); S.melOverstyr = ut.melOverstyr; S.vekt = ut.vekt; }));
  boks.appendChild(h('button', { class: 'btn', style: 'width:100%;font-size:.82rem;margin-top:2px',
    onClick: () => { S.melEndring = null; oppdater(); } }, 'Avbryt'));
  return boks;
}

function kort(num, infoId, ...barn) {
  const hode = h('div', { class: 'kort-num' }, num);
  if (infoId) hode.appendChild(h('button', { class: 'info-knapp ikon', 'aria-label': 'Info om ' + num, onClick: () => toggleInfo(infoId) }, infoIkon(26)));
  return h('div', { class: 'kort' }, hode, ...barn);
}
function toggleInfo(id) { S.paramInfo = S.paramInfo === id ? null : id; oppdater(); }
function infoUtfelling(id) {
  if (S.paramInfo !== id) return null;
  const pi = (typeof PARAM_INFO !== 'undefined') && PARAM_INFO[id];
  if (!pi) return null;
  const linjer = [];
  if (pi.opt) linjer.push(['OPTIMALT', typeof pi.opt === 'function' ? pi.opt(S) : pi.opt, 'var(--color-accent-2-700)']);
  if (pi.opp) linjer.push(['MER ↑', pi.opp, 'var(--color-accent-700)']);
  if (pi.ned) linjer.push(['MINDRE ↓', pi.ned, 'var(--color-accent-2-700)']);
  if (pi.hvorfor) linjer.push(['HVORFOR', pi.hvorfor, 'var(--color-neutral-600)']);
  return h('div', { class: 'info-boks' }, ...linjer.map(([lab, tekst, farge]) =>
    h('div', { class: 'info-linje' },
      h('span', { class: 'etikett', style: 'color:' + farge }, lab),
      h('span', { class: 'tekst', html: tekst }))));
}

/* ---------- Tillegg (frø / korn / smak) ---------- */
function tilleggSeksjon(r) {
  const grupper = [
    { key: 'fro', tittel: '4 · Frø', filt: t => t.type === 'fro' && !soakerKorn(t.id) },
    { key: 'korn', tittel: '5 · Korn og gryn', filt: t => t.type === 'fro' && soakerKorn(t.id) },
    { key: 'smak', tittel: '6 · Smak og skorpe', filt: t => t.type === 'smak' }
  ];
  const wrap = h('div');
  /* «Hva vil du gjøre med endringen?» — INLINE, øverst i tillegg-seksjonen, rett
     over ingrediensene den handler om. Før var dette en modal som la seg oppå og
     dekket kontrollen man nettopp brukte, og som poppet opp igjen for hvert +/−.
     Nå står valget fast her og oppdaterer seg mens man justerer, så man ser både
     ingrediensen og konsekvensen samtidig. Den vises bare når et tillegg faktisk
     har tatt plass fra melet (tap ≥ 1 g). */
  const komp = tegnKompensasjon(r, false);
  if (komp) wrap.appendChild(komp);
  // Frøvann-konvensjon: bare relevant når det faktisk er frø/korn som binder vann.
  const frov = tegnFrovann(r);
  if (frov) wrap.appendChild(frov);
  grupper.forEach(gr => {
    const items = TILLEGG.filter(gr.filt);
    if (!items.length) return;
    const boks = kort(gr.tittel, null);
    items.forEach(t => boks.appendChild(tilleggRad(t, r)));
    wrap.appendChild(boks);
  });
  return wrap;
}

/* Frøvann-bryter: to måter å håndtere vannet frøene binder på. Standard er
   FORBLØTT (vann på toppen): melet beholder hydreringen sin, frøene får vannet
   sitt i tillegg. Alternativet er TØRRE frø rett i deigen: da trekker frøene
   vann ut av glutenet, og melets effektive hydrering synker. Vises bare når det
   faktisk er frø/korn som binder vann. */
function tegnFrovann(r) {
  if (!(r.froAbsorbert > 0.5)) return null;
  const paaTopp = S.froVannPaaToppen !== false;   // default: forbløtt
  const boks = kort('Frøvann', null);
  boks.appendChild(h('div', { class: 'felt-label' }, 'Hvordan får frøene vannet sitt?'));
  boks.appendChild(h('div', { class: 'piller', style: 'margin-top:4px' },
    h('button', { class: paaTopp ? 'paa' : '', onClick: () => { S.froVannPaaToppen = true; oppdater(); } },
      'Forbløtt — vann på toppen'),
    h('button', { class: paaTopp ? '' : 'paa', onClick: () => { S.froVannPaaToppen = false; oppdater(); } },
      'Tørre frø rett i deigen')));
  boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:6px' }, paaTopp
    ? 'Du bløtlegger frøene først. Appen legger ' + g0(r.froAbsorbert) + ' vann på toppen, så melet beholder den valgte hydreringen — anbefalt for kornbrød.'
    : 'Frøene går tørre i deigen og trekker ' + g0(r.froAbsorbert) + ' vann ut av glutenet under hevingen. Melets effektive hydrering synker (se tallet under Vann), og deigen blir strammere.'));
  return boks;
}

/* «Hva vil du gjøre med endringen?» — tillegg tar plass i en fast deigvekt, så
   melet faller. Panelet viser hva som faktisk skjedde og tilbyr alternativet:
   øk deigen i stedet, så melmengden blir som uten tillegg. Vannet justeres
   alltid automatisk for det frøene binder. */
function tegnKompensasjon(r, iModal) {
  if (!Object.keys(S.tillegg || {}).length) return null;
  // Referansen er ALLTID «samme bakst uten tillegg og uten kompensasjon». Den er
  // fast, og det er nettopp derfor panelet ikke lenger kan løpe løpsk.
  const r0 = regn(Object.assign({}, S, { tillegg: {}, okDeig: false }));
  const rRa = regn(Object.assign({}, S, { okDeig: false }));
  const tap = r0.melTotal - rRa.melTotal;
  if (tap < 1) return null;
  const paa = !!S.okDeig;
  const nyVekt = Math.round(r.totalVekt / Math.max(S.antall, 1) / 10) * 10;
  const boks = iModal ? h('div', null, h('div', { class: 'kort-num' }, 'Hva vil du gjøre med endringen?'))
                      : kort('Hva vil du gjøre med endringen?', null);
  boks.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:6px' },
    'Tilleggene tar plass i deigen: uten kompensasjon faller melet ',
    h('b', null, g0(tap)), ' (fra ' + g0(r0.melTotal) + ' til ' + g0(rRa.melTotal) + ').',
    // Bare nevn frø-vann-justeringen når det faktisk er frø/korn som binder vann.
    r.froAbsorbert > 0.5 ? ' Vannet er allerede justert for det frøene binder.' : ''));
  // Ett valg med to tilstander, ikke to knapper som «gjør» noe hver gang de
  // trykkes. Før var «Øk deigen» en handling som skrev til brødvekten — og siden
  // den nye vekten ble grunnlag for neste utregning, kunne den trykkes i det
  // uendelige og deigen vokse hver gang.
  boks.appendChild(h('div', { class: 'piller', style: 'margin-top:10px' },
    h('button', { class: paa ? '' : 'paa', onClick: () => { S.okDeig = false; oppdater(); } }, 'Behold brødvekten'),
    h('button', { class: paa ? 'paa' : '', onClick: () => { S.okDeig = true; oppdater(); } }, 'Øk deigen')));
  boks.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:8px' }, paa
    ? ['Deigen er økt til ', h('b', null, nyVekt + ' g/brød'), ' (du valgte ' + S.vekt + ' g), så melmengden blir ' + g0(r.melTotal) + ' — som uten tillegg. Brødene blir tilsvarende større.']
    : ['Brødene er ', h('b', null, S.vekt + ' g'), ' som valgt, med ' + g0(r.melTotal) + ' mel — ' + g0(tap) + ' mindre enn uten tillegg. Litt tettere krumme, samme størrelse.']));
  boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:8px' },
    'Valget kan slås av og på uten at noe går tapt: brødvekten din står urørt på ' + S.vekt + ' g/brød under Størrelse.'));
  // Ingen «Ferdig»-knapp lenger: panelet er ikke en modal, det står inline i
  // tillegg-seksjonen. `iModal` beholdes bare for bakoverkompatibel signatur.
  return boks;
}

function soakerKorn(id) { const s = SOAKERS.find(x => x.id === id); return s && s.korn; }
function tilleggRad(t, r) {
  const pct = (S.tillegg || {})[t.id] || 0;
  const paa = pct > 0;
  const erSmak = t.type === 'smak';
  /* Gram for smakstilleggene lå ikke i `r.fro` — den listen er frø og korn. De
     har hvert sitt felt i motoren (`honningPct` → `r.honning` osv.), og uten
     dette oppslaget viste raden «2,0 % · 0 g» for honning, olje, sukker, smør
     og malt. Verdien fantes hele tiden; den ble bare hentet fra feil sted. */
  const frr = r.fro.find(f => f.id === t.id);
  const smakFelt = erSmak && t.felt ? t.felt.replace(/Pct$/, '') : null;
  const gramV = frr ? frr.gram : (smakFelt && isFinite(r[smakFelt]) ? r[smakFelt] : 0);
  // Sone mot anbefalingen: grønn t.o.m. anbefalt dose, gul over, rød nær taket.
  // Grensene er relative til spennet anbefalt→maks, så de skalerer per tillegg.
  let sone = '', soneOrd = '';
  if (paa) {
    const anb = t.pct || 6, maks = t.max || 30;
    const over = (pct - anb) / Math.max(maks - anb, 0.001);
    if (over >= 0.6) { sone = ' rod'; soneOrd = ' · nær maks — les ⓘ'; }
    else if (over > 0.12) { sone = ' gul'; soneOrd = ' · over anbefalt ' + fmt(anb, erSmak ? 1 : 0) + ' %'; }
  }
  const status = paa
    ? fmt(pct, 1) + ' % · ' + veiG(gramV) + (erSmak ? '' : ' · ' + behandlingOrd(t.id)) + soneOrd
    : 'trykk for å legge til (' + fmt(t.pct, 1) + ' %)';
  const rad = h('div', { class: 'tillegg-rad' + (paa ? ' paa' : '') + sone, 'data-anker': 'tillegg-' + t.id },
    h('div', { style: 'display:flex;align-items:center;gap:8px' },
      // Trykkbar toggle: av → legg til på anbefalt verdi, på → fjern.
      h('button', { class: 'tillegg-toggle', 'aria-pressed': paa ? 'true' : 'false', onClick: () => togglTillegg(t) },
        hake('tillegg:' + t.id, paa, '+'),
        h('span', { style: 'flex:1;min-width:0' },
          h('span', { style: 'display:block;font-weight:700;font-size:.9rem' }, t.navn),
          h('span', { style: 'display:block;font-size:.76rem;color:var(--color-neutral-600)' }, status))),
      h('button', { class: 'info-knapp ikon', 'aria-label': 'Info om ' + t.navn, onClick: () => { S.tilleggInfo = S.tilleggInfo === t.id ? null : t.id; oppdater(); } }, infoIkon(26))));
  // Finjustering vises bare når tillegget er PÅ.
  if (paa) rad.appendChild(h('div', { style: 'display:flex;align-items:center;gap:8px;margin-top:8px' },
    h('div', { class: 'stepper', style: 'flex:1' },
      h('button', { 'aria-label': 'Mindre', onClick: () => endreTillegg(t, -(erSmak ? 0.5 : 1)) }, '−'),
      h('input', { type: 'text', inputmode: 'decimal', 'aria-label': t.navn + ' prosent', value: fmt(pct, 1), style: 'font-size:1.05rem',
        onblur: e => { const v = parseFloat(e.target.value.replace(',', '.')); settTillegg(t, isNaN(v) ? 0 : v); } }),
      h('button', { 'aria-label': 'Mer', onClick: () => endreTillegg(t, (erSmak ? 0.5 : 1)) }, '+')),
    h('span', { style: 'font-size:.8rem;color:var(--color-neutral-600);font-weight:800' }, '%'),
    // Gramfeltet gjelder ALLE tillegg. Smakstilleggene hadde det ikke, og med
    // et steg på 0,5 prosentpoeng var malt (0,05–0,3 %) i praksis ujusterbar.
    h('div', { style: 'display:flex;align-items:center;gap:4px;flex:0 0 auto' },
      h('input', { type: 'text', inputmode: 'decimal', 'aria-label': t.navn + ' gram',
        value: fmt(gramV, gramV > 0 && gramV < 10 ? 1 : 0),
        style: 'width:60px;min-height:44px;text-align:center;font:inherit;font-weight:800;font-variant-numeric:tabular-nums;background:var(--flate);border:1px solid var(--color-kant);border-radius:12px',
        onblur: e => { const v = parseFloat(e.target.value.replace(/\s/g, '').replace(',', '.')); settTilleggGram(t, isNaN(v) ? 0 : v); } }),
      h('span', { style: 'font-size:.8rem;color:var(--color-neutral-600);font-weight:800' }, 'g'))));
  if (S.tilleggInfo === t.id) {
    const linjer = [];
    if (t.hvorfor) linjer.push(['HVORFOR', t.hvorfor, 'var(--color-neutral-600)']);
    if (t.opt) linjer.push(['OPTIMALT', t.opt, 'var(--color-accent-2-700)']);
    if (t.opp) linjer.push(['MER ↑', t.opp, 'var(--color-accent-700)']);
    if (t.ned) linjer.push(['MINDRE ↓', t.ned, 'var(--color-accent-2-700)']);
    if (t.obs) linjer.push(['OBS', t.obs, 'var(--color-danger)']);
    rad.appendChild(h('div', { class: 'info-boks' }, ...linjer.map(([l, tk, f]) =>
      h('div', { class: 'info-linje' }, h('span', { class: 'etikett', style: 'color:' + f }, l), h('span', { class: 'tekst' }, tk)))));
  }
  return rad;
}
function behandlingOrd(id) {
  const s = SOAKERS.find(x => x.id === id);
  return { rist: 'ristes', bloet: 'bløtlegges', skald: 'skåldes' }[s && s.behandling] || '';
}
function endreTillegg(t, d) { settTillegg(t, ((S.tillegg || {})[t.id] || 0) + d); }
// Trykk på et tillegg: av → legg til på anbefalt verdi (t.pct); på → fjern helt.
function togglTillegg(t) {
  const paa = ((S.tillegg || {})[t.id] || 0) > 0;
  settTillegg(t, paa ? 0 : (t.pct || 6));
}
/* Gram → prosent ved fikspunkt: melmengden faller når tilleggsprosenten stiger,
   så vi itererer pct = gram / melTotal (fire runder er nok — samme som README). */
function settTilleggGram(t, gram) {
  if (!(gram > 0)) { settTillegg(t, 0); return; }
  let pct = ((S.tillegg || {})[t.id]) || t.pct || 6;
  for (let i = 0; i < 5; i++) {
    const prov = regn(Object.assign({}, S, { tillegg: Object.assign({}, S.tillegg, { [t.id]: pct }) }));
    pct = gram / Math.max(prov.melTotal, 1) * 100;
  }
  settTillegg(t, pct);
}
function settTillegg(t, v) {
  // Spørsmålet «hva skal endringen gå ut over» vises nå INLINE i tillegg-
  // seksjonen (ikke som en modal som dekket kontrollen man nettopp brukte, og
  // poppet opp på nytt for hvert +/−). Derfor settes ikke kompSporsmal her lenger.
  S.tillegg = Object.assign({}, S.tillegg);
  const min = t.min || 0, max = t.max || 30;
  v = Math.round(v * 10) / 10;
  if (v <= 0) delete S.tillegg[t.id];
  else S.tillegg[t.id] = Math.min(max, Math.max(min, v));
  oppdater();
}

/* ---------- Forferment (2×2) ---------- */
/* Valgene står i én spalte og forklaringen i den neste. Da kan teksten vokse
   uten at knappen man trykket på, flytter seg (se nySpalte). */
function valgOgForklaring(valg, forklaring) {
  const wrap = h('div', null, valg);
  nySpalte(wrap);
  wrap.appendChild(forklaring);
  return wrap;
}
function tegnForferment(r) {
  const boks = kort('Forferment', null), om = kort('Dette gjør valget', null);
  boks.appendChild(h('div', { class: 'rutenett', style: 'margin-top:6px' }, ...FF_TYPER.map(ff => {
    const valgt = (ff.id === 'ingen') ? !S.ff : (S.ff && S.ffType === ff.id);
    return h('button', { class: 'valgkort' + (valgt ? ' paa' : ''), style: 'min-height:78px;flex-direction:column;align-items:flex-start;gap:2px',
      onClick: () => velgFf(ff.id) },
      h('span', { class: 'tittel', style: 'font-size:.98rem' }, ff.navn),
      h('span', { class: 'undertittel', style: 'margin-top:0' }, ff.kort),
      ff.merke ? h('span', { style: 'font-size:.76rem;font-weight:800;color:var(--color-accent-2-700);margin-top:3px' }, ff.merke) : null);
  })));

  // Plan-kobling
  if (S.ff) boks.appendChild(h('div', { class: 'varsel', style: 'display:flex;align-items:center;gap:8px' },
    h('span', null, 'Antar planen ', h('b', null, r.plan.navn), '. Forfermentens timer og melandel styres av tidsplanen.'),
    h('button', { class: 'btn-ghost', style: 'margin-left:auto;white-space:nowrap', onClick: () => bytt('tid') }, 'Endre på Tid ›')));

  // Konsekvens + tabell + fordeler/ulemper
  const ff = S.ff ? r.ffT : FF_TYPER.find(x => x.id === 'ingen');
  if (S.ff && ff.id !== 'ingen' && r.forferment) {
    const f = r.forferment;
    boks.appendChild(tegnFfTemp(r, f));
    om.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:10px' },
      'Tar ', h('b', null, fmt(f.pctMel, 0) + ' %'), ' av melet (', g0(f.mel), ') og modner ', h('b', null, fmtTimer(f.timer)),
      ' ved ', h('b', null, grader(f.temp, 0)), '. Gjærdosen i hoveddeigen faller, og løftet ', h('b', null, (r.loft.tap.ff >= 0 ? '+' : '') + fmt(r.loft.tap.ff, 1)), ' poeng.'));
    om.appendChild(h('div', { style: 'margin-top:10px' },
      tallrad('Mel', veiG(f.mel)), tallrad('Vann', veiG(f.vann)),
      // Et levain podes med starter, ikke med tørrgjær.
      f.kultur ? tallrad('Moden starter', veiG(f.starter)) : tallrad('Gjær (tørr)', veiG(f.gjaer)),
      tallrad('Modning', fmtTimer(f.timer) + ' ved ' + grader(f.temp, 0)), f.salt > 0.05 ? tallrad('Salt', veiG(f.salt)) : null));
    if (!f.kultur && underVekt(f.gjaer)) om.appendChild(h('div', { class: 'varsel' },
      'Gjærmengden (' + veiG(f.gjaer) + ') er for liten til å veies pålitelig på kjøkkenvekta di. Løs opp en større mengde i vann og bruk en andel — eller sett vekta til 0,1 g under Størrelse.'));
  } else if (ff.id === 'ingen') {
    om.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:10px' }, ff.hvorfor));
  }
  // Fordeler / ulemper
  if (ff.plus && ff.minus) {
    om.appendChild(h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px' },
      spalte('FORDELER', ff.plus, 'var(--color-accent-2-700)'),
      spalte('ULEMPER', ff.minus, 'var(--color-danger)')));
  }
  return valgOgForklaring(boks, om);
}
/* Autolyse som eget valg.
   Den lå som en setning under «Ingen forferment» («1 t autolyse i stedet»), og
   var dermed usynlig for alle som BRUKER en forferment — enda kombinasjonen er
   helt vanlig. Den er nå et eget steg med egen varighet i `kjede()`, så den
   skyver tidsplanen slik den faktisk gjør på kjøkkenet. */
function tegnAutolyse(r) {
  const min = S.autolyseMin || 0;
  const paa = min > 0;
  const boks = kort('Autolyse', null), om = kort('Dette gjør valget', null);
  boks.appendChild(h('div', { class: 'piller', style: 'margin-top:6px' },
    ...[[0, 'Av'], [30, '30 min'], [60, '1 time'], [120, '2 timer'], [180, '3 timer']].map(([v, navn]) =>
      h('button', { class: min === v ? 'paa' : '', onClick: () => { S.autolyseMin = v; oppdater(); } }, navn))));
  if (paa) boks.appendChild(stepperRad('Minutter', min, 'autolyseMin', 10, 240, 15));
  /* Hva autolysen FAKTISK gjør, med tall for den lengden som er valgt.
     Uten dette så 30 minutter og 2 timer helt like ut, og valget virket som en
     tidsluke uten innhold. Alle tallene kommer fra `autolyseFaktor()` — ingen
     parallell utregning her. */
  if (paa) {
    const a = r.autolyse || { elt: 1, loft: 1, absorpsjon: 0, metning: 0 };
    const utenAuto = regn(Object.assign({}, S, { autolyseMin: 0 }));
    const eltUten = S.eltMin || 13;
    om.appendChild(h('div', { style: 'margin-top:12px' },
      h('div', { class: 'felt-label', style: 'font-weight:800' }, 'Dette gjør ' + fmtTimer(min / 60) + ' autolyse'),
      tallrad('Elting du trenger', eltUten + ' → ' + r.eltMinAnbefalt + ' min'),
      tallrad('Løftindeks', utenAuto.loft.loft + ' → ' + r.loft.loft),
      tallrad('Deigen kjennes som', 'ca. ' + fmt(S.hyd - a.absorpsjon, 0) + ' % vann (du har ' + S.hyd + ' %)'),
      // De to prosessene hver for seg. Ett samletall skjulte nettopp det
      // spørsmålet folk stiller: hva er forskjellen på 30 minutter og 2 timer?
      tallrad('Hydrering av melet', fmt((a.hydratert != null ? a.hydratert : a.metning) * 100, 0) + ' % ferdig'),
      tallrad('Enzymene (strekkbarhet)', fmt((a.proteolyse || 0) * 100, 0) + ' % ferdig')));
    om.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:8px' },
      'Legger ', h('b', null, fmtTimer(min / 60)), ' til totaltiden. ',
      'De to virkningene går i hver sin fart, og det er derfor 30 minutter og 2 timer ikke er samme sak: ',
      h('b', null, 'hydreringen'), ' er nesten ferdig etter en halvtime — melet har drukket seg fullt, deigen er mykere og eltetiden kortere. ',
      h('b', null, 'Enzymene'), ' bruker timer: de klipper glutenet og gjør deigen tydelig mer strekkbar, og det er den forskjellen du kjenner mellom en halvtime og to timer. ',
      'Kort autolyse for lettere elting, lang for strekkbarhet — men ikke lenger enn melet tåler.'));
    om.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:8px' },
      h('b', null, 'Gjærmengden endres ikke — og det er riktig. '),
      'Gjæren er ikke i deigen under autolysen, og hevetiden etterpå er den samme, så det er ingenting for gjæren å ta igjen. Det autolysen gir, er at melet er ferdig hydrert og glutenet delvis bygget FØR eltingen begynner. Amylasen frigjør samtidig litt maltose, som gir mer skorpefarge og mat til gjæren sent i hevingen.'));
  } else {
    om.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:10px' },
      'Av. Mel, vann, salt og gjær blandes samtidig.'));
  }
  om.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:8px' },
    'Autolyse er mel og vann alene, uten salt og gjær. Melet drikker seg fullt, og enzymene begynner å bryte ned proteinet — glutenet bygger seg selv, så du trenger kortere elting for samme nettverk. Saltet holdes utenfor fordi det strammer glutenet og bremser enzymene; gjæren fordi gjæringen ikke skal starte ennå.'));
  /* Begge samtidig ER meningsfullt, og det er verdt å si HVORDAN — ellers ser
     det ut som to overlappende måter å gjøre det samme på.
     Forfermenten modnes for seg og tilfører smak og syre; autolysen gjelder
     RESTEN av melet og vannet, og bygger gluten uten gjæring. De rører ikke
     hverandre: forfermenten ankres til eltestart, autolysen ligger rett foran
     den. Klassisk baguettemetode er nettopp begge. */
  if (paa && S.ff) om.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:8px' },
    'Du har både forferment og autolyse på, og det henger sammen: forfermenten modnes for seg og gir smak, mens autolysen gjelder ',
    h('b', null, 'resten'), ' av melet og vannet og bygger gluten uten at gjæringen starter. Bland forfermenten inn først når autolysen er ferdig, sammen med salt og gjær. Det er den klassiske baguettemetoden.'));
  if (min >= 180) om.appendChild(h('div', { class: 'varsel fare' },
    'Over ~3 timer begynner proteasene å bryte ned mer enn de bygger, og deigen blir slapp og klissete. Med gjærdeig er 1–3 timer trygt — surdeig tåler langt mindre fordi lav pH vekker proteasene.'));
  return valgOgForklaring(boks, om);
}

/* Forfermentens temperatur — og hva den faktisk gjør.
   Gjærdosen i forfermenten løses mot temperaturen i motoren, så alt her er
   AVLESNING av modellen, ikke en parallell regel. Den ekvivalente tiden kommer
   fra ffTidEkvivalent() i engine.js. */
function tegnFfTemp(r, f) {
  const boks = h('div', { style: 'margin-top:12px' });
  boks.appendChild(h('div', { class: 'felt-label' }, 'Hvor står forfermenten?'));
  const kald = f.temp <= 12;
  const ffRom = (S.ffRomTemp != null && isFinite(S.ffRomTemp)) ? +S.ffRomTemp : (isFinite(S.romTemp) ? +S.romTemp : 22);
  boks.appendChild(h('div', { class: 'piller', style: 'margin-top:4px' },
    h('button', { class: kald ? '' : 'paa', onClick: () => { S.ffTemp = null; oppdater(); } },
      'I rommet ' + gradTxt(ffRom) + ' °C'),
    h('button', { class: kald ? 'paa' : '', onClick: () => { S.ffTemp = S.kjolskapTemp || 4; oppdater(); } },
      'I kjøleskapet ' + gradTxt(S.kjolskapTemp || 4) + ' °C')));
  /* Kjøleskapstemperaturen er justerbar DER spørsmålet oppstår (Bjørn 01.08:
     «hvor justerer jeg hva kjøleskapet er?» — svaret lå gjemt i Heveplan-kortet
     på Tid). Det er den samme ene målingen som overalt ellers (`kjolskapTemp`),
     og forfermentens temperatur følger med i samme trykk — to tall som drev fra
     hverandre ville betydd to ulike kjøleskap i samme app. */
  if (kald) {
    const kjt = isFinite(S.kjolskapTemp) ? +S.kjolskapTemp : 4;
    const settKjol = v => {
      const nv = Math.min(12, Math.max(1, Math.round(v * 2) / 2));
      S.kjolskapTemp = nv; S.ffTemp = nv; oppdater();
    };
    boks.appendChild(h('div', { class: 'stepper-blokk' },
      h('div', { class: 'felt-label' }, 'Kjøleskapet ditt (lufta i skapet)'),
      h('div', { class: 'stepper' },
        h('button', { 'aria-label': 'Kaldere kjøleskap', onClick: () => settKjol(kjt - 0.5) }, '−'),
        h('input', { type: 'text', inputmode: 'numeric', value: fmt(kjt, 1), 'aria-label': 'Kjøleskapstemperatur',
          onblur: e => { const v = parseFloat(e.target.value.replace(',', '.')); if (!isNaN(v)) settKjol(v); else oppdater(); } }),
        h('button', { 'aria-label': 'Varmere kjøleskap', onClick: () => settKjol(kjt + 0.5) }, '+'))));
  }

  /* EGEN romtemp for forfermenten. Brukeren har bedt om dette gjentatte ganger:
     romtemperaturen ved forfermentering er ofte en annen enn ved bake-ut —
     forfermenten settes kvelden før på et kjøligere kjøkken, mens bake-ut skjer
     på dagen med ovnen på. Derfor et eget, redigerbart tall her, uavhengig av
     «Romtemp der deigen hever» under Tid. Selv når forfermenten står KALDT er
     dette blandetemperaturen (den blandes varm), og den styrer nedkjølingsbanen. */
  boks.appendChild(stepperRad(
    kald ? 'Romtemp den blandes ved' : 'Romtemp der forfermenten står',
    ffRom, 'ffRomTemp', 10, 30, 0.5));
  boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:2px' },
    'Eget tall for forfermenten, uavhengig av rommet der deigen hever (under Tid).'));

  /* ROMTEMP-HOLD FØR KJØL (kald-start). Bare når forfermenten står kaldt: den
     står en tid i rommet så gjæren kommer i gang, og settes så kaldt. Redigerbar,
     med motorens temperatur-skalerte standard (poolish ~1,5 t, biga ~2 t ved
     21 °C). 0 t = rett i kjøl. */
  if (kald) {
    const rtStd = f.romTidStd || 0;
    const rtNaa = f.romTid || 0;
    boks.appendChild(stepperRad('Timer i romtemp før kjøl', rtNaa, 'ffRomTid', 0, 6, 0.5));
    boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:2px' },
      rtNaa > 0.05
        ? 'La den stå ca. ' + fmtTimer(rtNaa) + ' i romtemp til de FØRSTE boblene viser seg, sett den så i kjøleskapet. Kald-starten får gjæren i gang før kulda bremser den.'
        : 'Rett i kjøl — ingen romtemp-start. Passer lange retarderinger og varme kjøkken.'));
    if (f.egenRomTid && Math.abs(rtNaa - rtStd) > 0.05) boks.appendChild(anbefaltKnapp(rtNaa, rtStd,
      v => { S.ffRomTid = v; oppdater(); }, ' t'));
  }

  // Kald: skapets temperatur står i stepperen rett over — å gjenta tallet her
  // (og peke til Tid) var både dobbelt og, når det ikke var oppdatert, feil.
  boks.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:10px' },
    kald
      ? 'Forfermenten modnes i kjøleskapet på ' + grader(f.temp, 1) + ' — gjærdosen er løst mot nettopp den temperaturen. Kaldhevingen av selve deigen bruker det samme kjøleskapet.'
      : 'Forfermenten holder rommets temperatur — ' + grader(f.temp, 0) + '.'));

  /* Biga TRIVES svalere (16–18 °C). Motoren klemmer ikke lenger temperaturen ned
     i det stille (det ga «22 i toggelen, 20 i regnestykket»); i stedet et ærlig
     råd når rommet er varmt. Gjærdosen er allerede løst mot den temperaturen du
     ser, så tallet er trygt — dette er kun en smaks-/styrkeanbefaling. */
  if (!kald && f.type === 'biga' && ffRom > 20) {
    boks.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:8px' },
      'En biga blir best litt svalere enn dette — 16–18 °C gir dypere smak og en sterkere, mer ekstensibel deig. Finner du et kjøligere hjørne (kjeller, nordvendt vindu) er det verdt det. Regner du med ', grader(ffRom, 0), ' er tallene riktige for det; gjæren er løst mot temperaturen du ser.'));
  }

  /* Kald forferment: yngre MED VILJE, ikke «umulig». Den gamle teksten regnet
     isotermt ved kjøleskapstemperatur og påsto at en 16-timers poolish måtte stå
     ~481 timer (20 døgn!) — bak mål. Motoren regner nå med at forfermenten gjærer
     godt mens den kjøles ned de første timene (samme avkjølingsmodell som
     hoveddeigen), så gjærmengden lander der erfarne bakere faktisk kjører den. */
  if (kald) {
    boks.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:8px' },
      'En kald forferment over natta er MED VILJE yngre og mer aromatisk enn en varm: kulda bremser gjæren mer enn melkesyrebakteriene, så du får mer smaksdybde og litt mindre gassdriv. Den blandes varm og gjærer godt mens den kjøles ned de første timene — derfor holder ',
      h('b', null, veiG(f.gjaer)), ' gjær, ikke den isoterme overdosen. Den ser mindre voluminøs ut enn en varm poolish; det er forventet, ikke et tegn på at den ikke er klar.'));
  } else {
    boks.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:8px' },
      'Appen løser gjærmengden mot tid og temperatur — derfor står det ', h('b', null, veiG(f.gjaer)), ' gjær.'));
  }

  if (f.temp < 2.5) boks.appendChild(h('div', { class: 'varsel' },
    'Under ~2 °C står gjæringen nesten stille, og tallene blir da mer et anslag enn en beregning.'));

  /* Gjærtaket KLEMMER, det NEKTER ikke. Over ~2 % fersk begynner forfermenten å
     smake gjær; når en svært kald/kort kombinasjon ville krevd mer, stopper appen
     der og sier at forfermenten blir litt yngre — ikke at det er «umulig», og
     ingen 481-timer-knapp. */
  if (f.gjaerPaaTaket) {
    const takFersk = gjaerKonverter(f.gjaerTakPct, r.gjaerType, 'fersk');
    boks.appendChild(h('div', { class: 'varsel' },
      h('b', null, 'Gjæren er kappet på ' + fmt(takFersk, 0) + ' % fersk. '),
      'Så kaldt eller kort som du har satt den, ville full modning krevd litt mer gjær enn det — og over ~' + fmt(takFersk, 0) +
      ' % begynner forfermenten å smake gjær. Appen holder ' + veiG(f.gjaer) + ', og forfermenten blir da litt yngre enn planen regner med. Det er helt brukbart — gi den gjerne noen timer ekstra, eller en litt varmere start, om du vil ha den mer moden.'));
  }
  return boks;
}

function velgFf(id) {
  if (id === 'ingen') { S.ff = false; }
  else { S.ff = true; S.ffType = id; }
  oppdater();
}
function spalte(tittel, punkter, farge) {
  return h('div', null,
    h('div', { style: 'font-size:.76rem;font-weight:800;letter-spacing:.06em;color:' + farge }, tittel),
    ...punkter.map(p => h('div', { style: 'font-size:.78rem;line-height:1.4;margin-top:6px;color:var(--color-neutral-800)' }, '• ' + p)));
}
function tallrad(k, v) { return v == null ? null : h('div', { class: 'tallrad' }, h('span', null, k), h('b', null, v)); }

/* ---------- Dose–respons: «hva valgene koster» — som ± mot normalen ----------
   Baseline er første punkt på hver målekurve (0 % tillegg), så alt vises som
   pluss/minus mot samme brød uten tillegget. Radene deles med totalen i
   deigregnskapet, så de to aldri kan drifte fra hverandre. */
function doseResponsRader() {
  if (typeof TILLEGG_EFFEKT === 'undefined') return [];
  const e = TILLEGG_EFFEKT, til = S.tillegg || {};
  const froPct = TILLEGG.filter(t => t.type === 'fro' && !soakerKorn(t.id)).reduce((s, t) => s + (til[t.id] || 0), 0);
  const honning = til.honning || 0, olje = til.olje || 0, malt = til.malt || 0;
  const d = (xs, ys, x, enh, t) => {
    const delta = interp(xs, ys, x) - ys[0];
    const tone = t === 'noytral' ? 'noytral' : t === 'darlig-opp' ? (delta > 0.01 ? 'darlig' : 'god') : (delta >= -0.01 ? 'god' : 'darlig');
    return { delta, enh, tone };
  };
  const rader = [];
  if (froPct > 0) rader.push({ navn: 'Frø ' + fmt(froPct, 0) + ' %', kilde: e.fro.kilde, verdier: [
    ['Ovnsløft', d(e.fro.pct, e.fro.loftBloet, froPct, '%'), 50],
    ['Smak', d(e.fro.pct, e.fro.smak, froPct, 'p'), 10],
    ['Saftighet', d(e.fro.pct, e.fro.saftighet, froPct, 'p'), 10]] });
  if (honning > 0) rader.push({ navn: 'Honning ' + fmt(honning, 1) + ' %', kilde: e.honning.kilde, verdier: [
    ['Ovnsløft', d(e.honning.pct, e.honning.loft, honning, '%'), 50],
    ['Bruning', d(e.honning.pct, e.honning.bruning, honning, '%', 'noytral'), 200],
    ['Saftighet', d(e.honning.pct, e.honning.saftighet, honning, 'p'), 10]] });
  if (olje > 0) rader.push({ navn: 'Olje ' + fmt(olje, 1) + ' %', kilde: e.fett.kilde, verdier: [
    ['Volum', d(e.fett.pct, e.fett.olje, olje, '%'), 50],
    ['Saftighet', d(e.fett.pct, e.fett.saftighet, olje, 'p'), 10]] });
  if (malt > 0) rader.push({ navn: 'Malt ' + fmt(malt, 2) + ' %', kilde: e.malt.kilde, verdier: [
    ['Ovnsløft', d(e.malt.pct, e.malt.loft, malt, '%'), 50],
    ['Falltall', d(e.malt.pct, e.malt.falltall, malt, 's'), 200],
    ['Gummi', d(e.malt.pct, e.malt.gummi, malt, 'p', 'darlig-opp'), 10]] });
  return rader;
}
function fmtDelta(v) {
  const tall = fmt(Math.abs(v.delta), Math.abs(v.delta) < 10 ? 1 : 0);
  const fortegn = v.delta >= 0.05 ? '+' : v.delta <= -0.05 ? '−' : '±';
  return fortegn + tall + (v.enh === '%' ? ' %' : v.enh === 's' ? ' s' : '');
}
function tegnDoseRespons(r) {
  const boks = kort('Hva valgene koster', null);
  const rader = doseResponsRader();
  if (!rader.length) {
    boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:4px' },
      'Legg til frø, honning, olje eller malt over, så viser panelet hva de koster og gir som pluss og minus mot samme brød uten tillegget — interpolert fra måleserier, ikke gjettet.'));
    return boks;
  }
  boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:4px' },
    'Hvert tillegg målt mot det samme brødet uten det. Streken i midten er brødet uten tillegget — til høyre er gevinst, til venstre kostnad.'));
  rader.forEach(rad => boks.appendChild(h('div', { style: 'margin-top:10px' },
    h('div', { style: 'font-weight:700;font-size:.86rem;margin-bottom:4px' }, rad.navn),
    ...rad.verdier.map(([lab, v, skala]) => deltaRad(lab, v, skala)),
    h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:4px' }, 'Kilde: ' + rad.kilde))));
  return boks;
}
/* Divergerende søyle: 0 i midten, pluss mot høyre, minus mot venstre. Grønn når
   endringen er en gevinst, rød når den koster, terrakotta når den er nøytral. */
function deltaRad(lab, v, skala) {
  const br = Math.min(50, Math.abs(v.delta) / skala * 50);
  const farge = v.tone === 'god' ? 'var(--color-accent-2-500)' : v.tone === 'darlig' ? 'var(--color-danger)' : 'var(--color-accent-500)';
  return h('div', { style: 'display:flex;align-items:center;gap:8px;margin-top:3px' },
    h('span', { style: 'flex:0 0 74px;font-size:.76rem;color:var(--color-neutral-600)' }, lab),
    h('span', { style: 'flex:1;height:8px;border-radius:4px;background:var(--color-neutral-200);position:relative;overflow:hidden' },
      h('span', { style: 'position:absolute;left:50%;top:0;bottom:0;width:2px;margin-left:-1px;background:var(--color-neutral-400)' }),
      h('span', { style: 'position:absolute;top:0;bottom:0;background:' + farge + ';' + (v.delta >= 0 ? 'left:50%;width:' + br.toFixed(1) + '%' : 'right:50%;width:' + br.toFixed(1) + '%') })),
    h('span', { style: 'flex:0 0 52px;text-align:right;font-size:.76rem;font-weight:700;font-variant-numeric:tabular-nums;color:' + (v.tone === 'darlig' ? 'var(--color-danger)' : 'inherit') }, fmtDelta(v)));
}

/* ---------- Redigerbar heveplan + «løs for» ----------
   Planen som vises er den motoren FAKTISK kjører — altså med rommet ditt og
   kjøleskapet ditt satt inn. Sto tabellens 24 og 3,5 her mens motoren regnet med
   19 og 5, viste editoren tall ingen andre steder i appen brukte. */
function basePlan() {
  const tp = TIDSPLANER.find(t => t.id === S.tid) || TIDSPLANER[0];
  if (Array.isArray(S.heveplan) && S.heveplan.length) return S.heveplan.map(s => ({ ...s }));
  const romT = isFinite(S.romTemp) ? +S.romTemp : 24;
  const kjolT = isFinite(S.kjolskapTemp) ? +S.kjolskapTemp : 4;
  return tp.plan.map(s => ({ ...s,
    miljo: s.miljo <= KALDGRENSE_APP
      ? kjolT
      : Math.max(KALDGRENSE_APP + 0.5, s.miljo + (romT - 24)) }));
}
const KALDGRENSE_APP = 12;
function redigerTrinn(i, felt, val) {
  const p = basePlan();
  if (felt !== 'navn' && felt !== 'utbakt') { val = parseFloat(String(val).replace(',', '.')); if (isNaN(val)) return; }
  if (p[i]) p[i][felt] = felt === 'timer' ? Math.max(0.05, val) : val;
  S.heveplan = p; oppdater();
}
function fjernTrinn(i) { const p = basePlan(); if (p.length <= 1) return; p.splice(i, 1); S.heveplan = p; oppdater(); }
// Nytt trinn er som standard et varmt bulk-trinn (ikke utbakt) — ikke arvet kaldt/utbakt.
function leggTilTrinn() { const p = basePlan(); p.push({ navn: 'Nytt trinn', timer: 2, miljo: 24, utbakt: false }); S.heveplan = p; oppdater(); }
function tegnHeveplan(r) {
  const boks = kort('Heveplan', null);
  const trinn = basePlan();
  /* Har man redigert planen, er den EGENDEFINERT — og det skal stå, ikke bare
     antydes ved at tallene ikke lenger stemmer med kortet man valgte. */
  if (S.heveplan) {
    const grunn = TIDSPLANER.find(t => t.id === S.tid);
    boks.appendChild(h('div', { class: 'varsel', style: 'margin-top:6px' },
      h('div', { style: 'font-weight:800;margin-bottom:2px' }, 'Egendefinert tidsplan'),
      h('div', { style: 'font-size:.8rem;line-height:1.45' },
        'Du har endret trinnene, så dette er ikke lenger «' + (grunn ? grunn.navn : 'planen') +
        '» slik den er kalibrert. Gjærmengden er løst om mot dine egne trinn — ' +
        veiG(r.gjaerTotal) + ' (' + fmt(r.gjaerTorr, 3) + ' %).'),
      h('button', { class: 'btn', style: 'margin-top:8px;width:100%;font-size:.82rem',
        onClick: () => { S.heveplan = null; oppdater(); } },
        'Tilbake til ' + (grunn ? grunn.navn : 'planens standard'))));
    /* Er planen for kort til at gjæren rekker det? Da står dosen på taket, og da
       er svaret matematisk riktig og fysisk umulig — gjær har en maksfart.
       Appen skal si det, men ikke nekte: en kort plan er et gyldig valg, den gir
       bare et annet brød. */
    const paaTaket = r.gjaerTorr >= GJAER_TAK_TORR - 0.001;
    const sumT = trinn.reduce((s2, t) => s2 + (t.timer || 0), 0);
    if (paaTaket) boks.appendChild(h('div', { class: 'varsel fare' },
      h('b', null, 'For kort for gjæren. '),
      'Planen din gir ' + fmtTimer(sumT) + ' heving, og selv med gjæren på taket (' +
      fmt(GJAER_TAK_TORR, 2) + ' % tørrgjær) rekker ikke deigen måldosen. Over dette taket får du gjærsmak og dårligere løft i stedet for mer heving. Brødet blir bakt, men tettere og mindre smakfullt enn planen sikter mot — gi den en time eller to til, eller sett trinnene varmere.'));
    else if (sumT < 1.5) boks.appendChild(h('div', { class: 'varsel' },
      'Under halvannen time samlet heving er svært kort. Det går, men regn med tett krumme og lite smak — det meste av både smaken og strukturen kommer av tid.'));
  }
  /* Rommet og kjøleskapet. Dette er MÅLINGER, ikke valg — derfor endrer de ikke
     planen til «egendefinert». Planen er de timene du gir deigen; rommet er
     bare den virkeligheten timene skjer i, og den er ikke 22 grader hele året.
     Trinnene forskyves med differansen mot tabellens nominelle 24 °C, slik at et
     trinn planen legger over romtemp fortsatt ligger over DITT rom. */
  const rt = isFinite(S.romTemp) ? +S.romTemp : 22;
  const kjt = isFinite(S.kjolskapTemp) ? +S.kjolskapTemp : 4;
  /* Det SVALE stedet er den tredje målingen (Bjørn 01.08: «16 grader er vel
     kanskje middels — vi trenger kanskje en til parameter»): kjelleren, boden,
     garasjen — der bigaen trives og en heving kan bremses uten kjøleskap. */
  const svt = isFinite(S.svalTemp) ? +S.svalTemp : 16;
  boks.appendChild(miniStepper('Romtemp der deigen hever', rt, 'romTemp', 14, 30, 0.5, ' °C'));
  boks.appendChild(miniStepper('Kjøleskapet ditt', kjt, 'kjolskapTemp', 1, 12, 0.5, ' °C'));
  boks.appendChild(miniStepper('Svalt sted (kjeller/bod)', svt, 'svalTemp', 8, 20, 0.5, ' °C'));
  boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:4px' },
    'Begge er målinger, ikke valg: å skru på dem gjør ikke planen egendefinert — den blir den først når du endrer hvor lenge et trinn står. Gjærmengden løses om automatisk mot temperaturene du oppgir.'));
  if (r.gjaerJuster !== 1) boks.appendChild(h('div', { class: 'info-boks', style: 'margin-top:10px;display:flex;gap:10px;align-items:center' },
    h('div', { style: 'flex:1;font-size:.82rem;line-height:1.45' }, h('b', null, 'Tilpasset kjøkkenet ditt. '),
      fmt(Math.abs(r.gjaerJuster - 1) * 100, 0) + ' % ' + (r.gjaerJuster > 1 ? 'mer' : 'mindre') + ' gjær enn standard, etter det du har svart i loggen.'),
    h('button', { class: 'btn', onClick: () => { S.gjaerJuster = 1; oppdater(); } }, 'Nullstill')));
  trinn.forEach((tr, i) => {
    const kaldt = tr.miljo <= KALDGRENSE_APP;
    /* Tre soner, ikke to: 16 °C er verken kjøleskap eller romtemperatur — det er
       svalt (kjeller/sval bod, der bigaen trives). Med bare kaldt/varmt fikk
       16 °C merkelappen «varmt», som leste som feil (Bjørn 01.08). Grensene:
       ≤12 kaldt (samme KALDGRENSE som motoren), 12–18 svalt, >18 varmt. */
    const svalt = !kaldt && tr.miljo <= 18;
    boks.appendChild(h('div', { style: 'border-top:1px solid var(--color-neutral-200);padding:9px 0' },
      h('div', { style: 'display:flex;align-items:center;gap:8px' },
        h('span', { class: 'pille', style: kaldt ? 'background:var(--color-accent-2-100);color:var(--color-accent-2-700)'
          : svalt ? 'background:var(--color-neutral-200);color:var(--color-neutral-700)'
          : 'background:var(--color-accent-100);color:var(--color-accent-700)' }, kaldt ? 'kaldt' : svalt ? 'svalt' : 'varmt'),
        h('input', { type: 'text', value: trinnNavn(tr, S.form), 'aria-label': 'Navn på trinnet', style: 'flex:1;border:none;background:none;font:inherit;font-weight:700;font-size:.86rem;min-width:0', onblur: e => { if (e.target.value !== trinnNavn(tr, S.form)) redigerTrinn(i, 'navn', e.target.value); } }),
        trinn.length > 1 ? h('button', { class: 'info-knapp', 'aria-label': 'Fjern trinn', onClick: () => fjernTrinn(i) }, '×') : null),
      // Timer og Miljø UNDER hverandre, ikke side ved side: to felt på delt
      // bredde ble trange på 390 px, og etikettene fløt sammen med naboens tall.
      h('div', { style: 'display:flex;flex-direction:column;gap:6px;margin-top:6px' },
        trinnFelt('Timer', tr.timer, 't', v => redigerTrinn(i, 'timer', v)),
        trinnFelt('Miljø', tr.miljo, '°C', v => redigerTrinn(i, 'miljo', v))),
      // Hurtigvalg for hvor deigen står: kjøleskapet, det svale stedet eller rommet.
      // Kortere etiketter («Kjøleskap 3,5°», ikke «Kjøleskapet 3,5 °C») og
      // nowrap: tre knapper på 390 px brakk ellers til to linjer (Bjørn 01.08).
      h('div', { class: 'piller', style: 'margin-top:6px' },
        h('button', { class: Math.abs(tr.miljo - kjt) < 0.3 ? 'paa' : '', style: 'font-size:.76rem;flex:1;padding-left:4px;padding-right:4px', onClick: () => redigerTrinn(i, 'miljo', kjt) }, 'Kjøleskap ' + gradTxt(kjt) + '°'),
        h('button', { class: Math.abs(tr.miljo - svt) < 0.3 ? 'paa' : '', style: 'font-size:.76rem;flex:1;padding-left:4px;padding-right:4px', onClick: () => redigerTrinn(i, 'miljo', svt) }, 'Svalt ' + gradTxt(svt) + '°'),
        h('button', { class: Math.abs(tr.miljo - rt) < 0.3 ? 'paa' : '', style: 'font-size:.76rem;flex:1;padding-left:4px;padding-right:4px', onClick: () => redigerTrinn(i, 'miljo', rt) }, 'Rommet ' + gradTxt(rt) + '°')),
      // Eksplisitt utbakt-toggle: styrer om emnet er formet (kjøles som ett emne,
      // uten lokk) — en modellforskjell som ikke kan avledes av temperaturen alene.
      h('label', { style: 'display:flex;align-items:center;gap:8px;margin-top:8px;font-size:.78rem;color:var(--color-neutral-700);cursor:pointer' },
        h('input', { type: 'checkbox', checked: tr.utbakt ? 'checked' : null, style: 'width:20px;height:20px;accent-color:var(--color-accent-500)',
          onchange: e => redigerTrinn(i, 'utbakt', e.target.checked) }),
        (S.form === 'form' ? 'Ferdig formet i brødformen' : 'Utbakt i hevekurv') + ' (formet emne, ikke bulk i boks)'),
      /* En kaldheving på minutter er ikke en kaldheving — deigen rekker knapt å
         begynne nedkjølingen (tau er 3–5 timer for en boks). Vindu-fittingen kan
         klemme trinnet dit; da skal appen SI det, ikke servere «0,3 t på kjøl»
         som om det var en plan (Bjørn 01.08). */
      kaldt && tr.timer < 1 ? h('div', { class: 'varsel', style: 'margin-top:8px' },
        h('b', null, fmtTimer(tr.timer) + ' på kjøl gjør nesten ingenting. '),
        'Deigen rekker knapt å begynne nedkjølingen (en boks bruker 3–5 timer). Gi trinnet minst et par timer — smaken bygges først etter 6+ — eller ta det bort og la tiden gå til et varmt trinn.') : null));
  });
  boks.appendChild(h('div', { style: 'display:flex;gap:8px;margin-top:10px' },
    h('button', { class: 'btn', style: 'flex:1', onClick: () => leggTilTrinn() }, '+ Trinn'),
    S.heveplan ? h('button', { class: 'btn', style: 'flex:1', onClick: () => { S.heveplan = null; oppdater(); } }, 'Tilbakestill til planens standard') : null));
  boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:8px' },
    'Gjærmengden løses automatisk mot måldosen (', h('b', null, fmt(r.maalDose, 2)), '), uansett hvordan du setter trinnene. Rediger timer, temperatur og utbakt for å styre hvor mye av gjæringen som skjer varmt vs. kaldt — grafen og «andel av gjæringen» under regnes om.'));
  return boks;
}
function trinnFelt(lab, val, enhet, onSet) {
  return h('div', { style: 'flex:1' },
    h('div', { class: 'felt-label' }, lab),
    h('div', { style: 'display:flex;align-items:center;gap:4px;margin-top:2px' },
      h('input', { type: 'text', inputmode: 'decimal', 'aria-label': lab, value: gradTxt(val),
        style: 'width:100%;min-height:40px;text-align:center;font:inherit;font-weight:700;font-variant-numeric:tabular-nums;background:var(--color-neutral-100);border:1px solid var(--color-kant);border-radius:10px', onblur: e => onSet(e.target.value) }),
      h('span', { style: 'font-size:.75rem;color:var(--color-neutral-600)' }, enhet)));
}

/* ---------- Rate-tabell: gjæringsfart mot temperatur ---------- */
function tegnRateTabell() {
  if (typeof rateFactor !== 'function') return null;
  const boks = kort('Gjæringsfart mot temperatur', null);
  const temps = [4, 8, 12, 16, 20, 24, 28, 32, 36];
  boks.appendChild(h('div', { style: 'margin-top:4px' }, ...temps.map(T => {
    const rel = rateFactor(T);
    return h('div', { style: 'display:flex;align-items:center;gap:8px;margin-top:3px' },
      h('span', { style: 'flex:0 0 46px;font-size:.76rem;font-variant-numeric:tabular-nums' }, grader(T, 0)),
      h('span', { style: 'flex:1;height:7px;border-radius:4px;background:var(--color-neutral-200);overflow:hidden' },
        h('span', { style: 'display:block;height:100%;width:' + Math.min(100, rel / rateFactor(36) * 100).toFixed(0) + '%;background:var(--color-accent-500)' })),
      h('span', { style: 'flex:0 0 52px;text-align:right;font-size:.76rem;font-weight:700;font-variant-numeric:tabular-nums' }, '×' + fmt(rel, 2)));
  })));
  const naa = S.startTemp || 24;
  const dbl = (typeof doublingInterval === 'function') ? doublingInterval(naa) : null;
  /* Modellens optimum (der raten topper) skannes fram, så meldingen kan si
     hvor det ligger. `doublingInterval` er null både PÅ optimum OG godt under
     det — raten topper på ~1,8× og når aldri det dobbelte av 24 °C-raten. Å
     kalle 24 °C «nær optimum» er feil: man står 11–12 °C under, og mer varme
     hjelper faktisk. De to tilfellene skilles nå ad. */
  let optT = naa, optR = rateFactor(naa);
  for (let T = 0; T <= 44; T += 0.5) { const R = rateFactor(T); if (R > optR) { optR = R; optT = T; } }
  const relNaa = rateFactor(naa) || 1e-9;
  const melding = dbl
    ? 'Fra ' + grader(naa, 0) + ' må du ' + fmt(dbl, 1) + ' °C opp for å doble farten.'
    : (naa >= optT - 0.5
        ? 'Du er på eller over optimum (rundt ' + grader(optT, 0) + ') — mer varme gjør ikke farten høyere.'
        : 'Mer varme hjelper opp mot optimum rundt ' + grader(optT, 0) + ', men farten topper på ×' + fmt(optR / relNaa, 1) + ' herfra og dobler seg aldri helt.');
  boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:8px' },
    'Relativt til 24 °C (×1,00). ' + melding));
  return boks;
}

/* ---------- Konsekvenstekster ---------- */
function klasseStil(kort) {
  const m = { 'Fint': 'background:var(--color-accent-100);color:var(--color-accent-700)',
    'Halvgrovt': 'background:var(--color-accent-2-100);color:var(--color-accent-2-700)',
    'Grovt': 'background:var(--color-accent-200);color:var(--color-accent-900)',
    'Ekstra grovt': 'background:var(--color-accent-2-200);color:var(--color-accent-2-900)' };
  return m[kort] || m['Halvgrovt'];
}
/* Konsekvensteksten hentes fra TRINNET man står på, ikke fra en grovsortering.
   Den gamle varianten bøttet på klasse, og siden både 10 % og 25 % er «fint
   brød» fikk de nøyaktig samme setning — to ulike valg som så like ut.
   Nå eier hvert trinn sin egen beskrivelse i `GROVHET`, og løftkostnaden legges
   til fra den faktiske utregningen. */
function grovKonsekvens(r) {
  const g = S.grov ?? 0, t = Math.round(r.loft.tap.grov);
  const trinn = GROVHET.slice().sort((a, b) =>
    Math.abs(parseFloat(a.kort) - g) - Math.abs(parseFloat(b.kort) - g))[0];
  const naer = trinn && Math.abs(parseFloat(trinn.kort) - g) < 0.5;
  const basis = naer ? trinn.om : 'Mellom to trinn: ' + fmt(g, 0) + ' % grovt mel, ' +
    (r.brodskala.kort || '').toLowerCase() + ' på Brødskala\'n.';
  return t >= 1 ? basis + ' Koster ca. ' + t + ' løftpoeng mot ren loff.' : basis;
}
/* Saltsonen er 1,8–2,0 % (samme tall som konsekvensteksten under skyveren). */
/* `sone` er grønn/gul/rød og brukes til å farge HELE kortet, ikke bare pillen.
   Merkelappen alene var for svakt signal — er du over anbefalt nivå, er det
   kortets tilstand. */
function saltMerke(v) {
  if (v >= 1.8 && v <= 2.0) return { merke: 'I SONEN', sone: 'gronn', bg: 'var(--color-accent-2-100)', farge: 'var(--color-accent-2-700)' };
  if (v >= 1.6 && v <= 2.2) return { merke: 'UTENFOR SONEN', sone: 'gul', bg: 'var(--valgt)', farge: 'var(--gull-kant)' };
  return { merke: 'LANGT UTENFOR', sone: 'rod', bg: 'var(--fare-bg)', farge: 'var(--color-danger)' };
}
/* Merkelappene måles MOT melblandingen, ikke mot faste tall.
   68/71/77/82 var absolutte, og på en grov blanding sa de «LØST» og «OVER TAKET»
   om nettopp den hydreringen appen selv anbefaler — fordi kli suger vannet og
   deigen ikke er løs i det hele tatt. Nå ligger grensene i forhold til
   anbefalingen og melets eget tak, så en 86 % fullkorndeig leses som «i vinduet»
   mens en 86 % loff fortsatt leses som over taket.
   Med standardmelet (anbefalt 74, tak 82) gir det nøyaktig de gamle grensene. */
function vannSoner(anb, tak) {
  anb = isFinite(anb) ? anb : 74;
  tak = isFinite(tak) ? tak : 82;
  return { stramt: anb - 6, trygt: anb - 3, vindu: Math.min(anb + 3, tak), lost: tak };
}
function vannMerke(hyd, anb, tak) {
  const s = vannSoner(anb, tak);
  if (hyd <= s.stramt) return { merke: 'STRAMT', sone: 'gul', bg: 'var(--color-neutral-200)', farge: 'var(--color-neutral-700)' };
  if (hyd <= s.trygt) return { merke: 'TRYGT', sone: 'gronn', bg: 'var(--color-accent-2-100)', farge: 'var(--color-accent-2-700)' };
  if (hyd <= s.vindu) return { merke: 'I VINDUET', sone: 'gronn', bg: 'var(--color-accent-2-200)', farge: 'var(--color-accent-2-900)' };
  if (hyd <= s.lost) return { merke: 'LØST', sone: 'gul', bg: 'var(--color-accent-200)', farge: 'var(--color-accent-900)' };
  return { merke: 'OVER TAKET', sone: 'rod', bg: 'var(--color-accent-300)', farge: 'var(--color-accent-900)' };
}
/* `r` avgjør hvilket OPPSETT teksten lover for. «I vinduet» sa «frittstående
   brød» uansett — også når taket anbefalingen var regnet mot, var gryte-med-
   lokk-taket eller brødformens. Det var nettopp det som forvirret: appen så ut
   til å påstå at 78 % var frittstående-realistisk (baker-review 01.08: det er
   det ikke — frittstående-taket for samme blanding er lavere). */
function vannGuide(hyd, anb, tak, r) {
  const s = vannSoner(anb, tak);
  const oppsett = !r ? 'brød med oppsettet ditt'
    : r.erBrodform ? 'brød i brødform'
    : r.medLokk ? 'brød stekt i gryte med lokk'
    : 'frittstående brød';
  if (hyd <= s.stramt) return 'Stramt: fast deig som er lett å håndtere og forme, men tettere krumme med mindre uregelmessige hull. Trygt for nybegynnere og grovt mel.';
  if (hyd <= s.trygt) return 'Trygt: deigen holder formen godt, gir jevn krumme og reiser seg villig. Et godt utgangspunkt før du skrur oppover.';
  if (hyd <= s.vindu) return 'I vinduet: her ligger de fleste ' + oppsett + ' på denne melblandingen — åpen, saftig krumme uten at deigen flyter ut.' + (r && r.erBrodform ? '' : ' Krever litt stø hånd i formingen.');
  if (hyd <= s.lost) return 'Løst: våt, klissete deig som gir stor, hullete krumme og sprø skorpe — men den vil helst støttes av form eller kurv, og trenger sterkt mel.';
  return 'Over taket: mer vann enn denne melblandingen holder på, så deigen flyter ut i stedet for å reise seg. Bruk form, brett ofte under heving, og regn med tettere bunn.';
}
function vannKonsekvens(r) {
  const eff = r.effektivHydrering * 100;
  const harFro = r.froAbsorbert > 0.5;
  // Uten frø/korn: rett fram, ingen frø-snakk.
  if (!harFro) return 'Deigen ligger på ' + pst(eff, 1) + ' hydrering.';
  /* Med frø, men UTEN vann på toppen: da tar frøene faktisk fra deigvannet, og
     melets effektive hydrering SYNKER under det valgte. Da er «stjeler»-språket
     riktig. (I dag finnes ingen UI-bryter for dette, men motoren støtter det.) */
  if (r.froVannPaaToppen === false) {
    return 'Frøene tar ' + g0(r.froAbsorbert) + ' fra deigvannet, så melet sitter igjen med '
      + pst(eff, 1) + ' effektiv hydrering — regn med en stram deig. Bløtlegg frøene og legg vannet på toppen om du vil beholde den valgte hydreringen.';
  }
  /* Standard (vann på toppen): melet BEHOLDER sin hydrering — frøene er forbløtt
     og får vannet sitt i tillegg. Tallet skal derfor IKKE synke; det var den
     gamle teksten som var selvmotsigende («effektiv 77 %, frøene stjeler 12 pp»
     samtidig). Vi viser melets hydrering som hovedtall og samlet deigfukt (alt
     vann mot alt tørt, frø medregnet) som et eget, sekundært tall. */
  const seedDry = (r.fro || []).reduce((s, f) => s + (f.gram || 0), 0);
  const vannMedStarter = r.vannTotal + (r.starterVann || 0);
  const deigfukt = vannMedStarter / Math.max(r.sumTort + seedDry, 1) * 100;
  return 'Melet jobber på ' + pst(eff, 1) + ' hydrering. Frøene binder ' + g0(r.froAbsorbert)
    + ' vann i tillegg, så samlet deigfukt er ' + pst(deigfukt, 1)
    + '. Vannet deres er lagt på toppen, så melet beholder hydreringen sin gjennom hevingen.';
}

/* ============================================================
   3 · TID
   ============================================================ */
function tegnTid(r, K) {
  const wrap = h('div');
  const ferdigMs = S.ferdigMs != null ? S.ferdigMs : standardFerdig();

  /* «Start nå» er bare nå når det trykkes. Etterpå sier knappen når starten er. */
  const startAvvik = S.tidModus === 'start' ? Date.now() - K.start.getTime() : 0, startErNaa = Math.abs(startAvvik) < 10 * 60000;
  const startNavn = startErNaa ? 'Start nå' : (startAvvik > 0 ? 'Startet ' : 'Start ') + ukedagKort(K.start.getTime()).toUpperCase() + ' ' + klHM(K.start.getTime());
  const startNaaTrykk = () => {
    if (S.tidModus === 'vindu') { settVindu(Date.now(), ferdigMs); return; }
    S.tidModus = 'start'; S.ferdigMs = Date.now() + K.tilOvnenT * 3600000; oppdater();
  };
  // Ferdig/Start-veksler + tidsstepper
  const kort1 = h('div', { class: 'kort' });
  kort1.appendChild(h('div', { class: 'toggle2' },
    h('button', { class: S.tidModus === 'ferdig' ? 'paa' : '', onClick: () => { S.tidModus = 'ferdig'; oppdater(); }       /* «man» og «lør» i småbokstaver midt i en knapp leses som stavefeil.
         Her er det ikke plass til hele ukedagen, så den står i store bokstaver:
         MAN, LØR. Da er den åpenbart en forkortelse og ikke et halvt ord. */
}, 'Ferdig ' + ukedagKort(ferdigMs).toUpperCase() + ' ' + klHM(ferdigMs)),
    // «Start nå» ankrer kjeden til NÅ: ferdig settes til nå + total tid. Uten
    // dette viste den bare starttiden som fulgte av gammelt ferdigtidspunkt —
    // og nå-markøren i grafen hadde ingenting ekte å peke på.
    // I EGENDEFINERT VINDU er ferdig-tidspunktet brukerens harde grense og skal
    // ALDRI flyttes av en nå-knapp: der betyr «Start nå» at vinduet begynner nå,
    // og appen refitter planen innenfor samme ferdig (Bjørn 01.08).
    h('button', { class: S.tidModus === 'start' ? 'paa' : '', onClick: startNaaTrykk }, startNavn)));
  const erStart = S.tidModus === 'start';
  const startMs = K.start.getTime();
  const visMs = erStart ? startMs : ferdigMs;
  kort1.appendChild(h('div', { class: 'tidstepper' },
    h('button', { onClick: () => flyttFerdig(-60) }, '−'),
    h('div', { class: 'midt' },
      h('div', { class: 'kl' }, klHM(visMs)),
      h('div', { class: 'note' }, erStart ? 'her setter du deigen i gang' : 'ut av ovnen')),
    h('button', { onClick: () => flyttFerdig(60) }, '+')));
  if (erStart && !startErNaa && !bakIGang()) kort1.appendChild(h('button', { class: 'btn btn-full', style: 'margin-top:10px', onClick: startNaaTrykk }, 'Sett starten til nå'));
  // Direkte valg av dato og klokkeslett for ferdig — ±-knappene er for
  // finjustering, ikke for å flytte seg tre døgn fram.
  if (!erStart && S.tidModus !== 'vindu') kort1.appendChild(h('div', { style: 'margin-top:10px' },
    h('div', { class: 'felt-label' }, 'Eller velg dato og klokkeslett ferdig'),
    datoTidVelger(ferdigMs, t => { S.ferdigMs = t; oppdater(); }, 'Ferdig')));

  // Start → ferdig, alltid begge ender med ukedag og dato, så det er tydelig
  // hvilket døgn du starter og hvilket du er ferdig (baken går over døgnskiller).
  const forsteNavn = (K[0] && K[0].navn) ? K[0].navn.toLowerCase() : 'første steg';
  const spenn = dagSpenn(startMs, ferdigMs);
  /* Ukedag, dato og klokkeslett i EGNE kolonner, ikke som én tekstlinje.
     Sto det «Fredag 31. juli, kl. 19:57» over «Lørdag 1. august, kl. 17:00»,
     havnet ingenting under hverandre: ukedagene har ulik lengde, så datoen og
     klokkeslettet forskjøv seg for hver rad, og øyet fikk ingen kolonne å
     sammenligne i. Nå er de fire cellene i et rutenett med faste kolonner —
     dagen under dagen, datoen under datoen, klokkeslettet under klokkeslettet. */
  const tidRad = (merke, klasse, ms, under) => h('div', { class: 'tid-rad' },
    h('span', { class: 'tid-merke ' + klasse }, merke),
    h('span', { class: 'tid-dag' }, ukedagLang(ms)),
    h('span', { class: 'tid-dato' }, datoKort(ms)),
    h('span', { class: 'tid-kl' }, klHM(ms)),
    h('span', { class: 'tid-under' }, under));
  /* Streken mellom radene viser strekningen MELLOM dem — tilOvnenT, ikke
     totalen med nedkjøling (to skjermer sa ulike tall for samme spenn,
     ux-review 01.08). Nedkjølingen har fått egen rad: «ferdig» i tittelens
     forstand er når brødet kan skjæres, ikke når det kommer ut av ovnen. */
  const oppsum = h('div', { class: 'tid-oppsum' },
    tidRad('STARTER', 'start', startMs, 'du begynner: ' + forsteNavn),
    h('div', { class: 'tid-strek' }, h('span', null, '↓ ' + fmt(K.tilOvnenT, 1) + ' t fra start til ut av ovnen')),
    tidRad('UT AV OVNEN', 'ferdig', ferdigMs, 'brødet er stekt og skal kjøle'),
    h('div', { class: 'tid-strek' }, h('span', null, '↓ ' + fmt(K.kjolT, 1) + ' t nedkjøling på rist')),
    tidRad('KLAR', 'ferdig', ferdigMs + K.kjolT * 3600000, 'avkjølt — nå kan det skjæres'));
  /* Ukedagene skrives ut, ikke forkortet til «fre» og «lør» midt i en setning.
     Der leste de som ord man snublet i; skrevet helt ut er de det man faktisk
     trenger å få med seg. */
  if (spenn >= 1) oppsum.appendChild(h('div', { class: 'tid-doegn' },
    spenn === 1 ? ['Baken går over natta — du starter ', h('b', null, ukedagLang(startMs).toLowerCase()),
                   ' og er ferdig ', h('b', null, ukedagLang(ferdigMs).toLowerCase()), '.']
      : ['Baken går over ' + spenn + ' døgn — du starter ', h('b', null, ukedagLang(startMs).toLowerCase()),
         ' og er ferdig ', h('b', null, ukedagLang(ferdigMs).toLowerCase()), '.']));
  kort1.appendChild(oppsum);
  wrap.appendChild(kort1);

  // Plan-kort
  TIDSPLANER.forEach(tp => {
    const paa = tp.id === S.tid;
    /* Forhåndsvisningen må vise det KLIKKET gir. Den dro med seg `S.heveplan`,
       så alle fire kortene viste dine egne trinn — mens klikket nullstiller dem.
       Ekspress og Optimal så da like lange ut. */
    const fv = (paa && !S.heveplan) ? { prov: r, pK: K } : planForhaandsvis(tp.id, ferdigMs);
    const prov = fv.prov, pK = fv.pK;
    // Etiketten leses fra EFFEKTIV tilstand (samme kilde som tallene), ikke fra
    // planens statiske forferment-spec (teknisk #5).
    const sub = (prov.ffPaa ? prov.ffT.navn.toLowerCase() + ' ' + prov.ffInn.pctMel + ' %' : 'ingen forferment') +
      ' · gjær ' + fmt(prov.gjaerTorr, 3) + ' % = ' + veiG(prov.gjaerTotal);
    wrap.appendChild(h('button', { class: 'valgkort plan-valg' + (paa && S.tidModus !== 'vindu' ? ' paa' : ''), onClick: () => { S.tid = tp.id; S.heveplan = null; if (S.tidModus === 'vindu') S.tidModus = 'ferdig'; oppdater(); } },
      h('div', { class: 'plankort' },
        h('div', { style: 'flex:1;min-width:0' },
          // «t til ovnen», ikke totalen: nedkjølingen er den samme for alle
          // planer og skjulte forskjellen mellom dem.
          h('div', null, h('span', { class: 'p-navn' }, tp.id === 'lang' && !prov.ffPaa ? 'Rolig dag' : tp.navn),
            h('span', { class: 'p-tid' }, fmt(pK.tilOvnenT, 1) + ' t til ovnen')),
          h('div', { class: 'p-sub' }, sub)),
        h('div', { class: 'p-loft' }, h('div', { class: 'v' }, String(prov.loft.loft)), h('div', { class: 'l' }, 'LØFT')))));
  });

  /* EGENDEFINERT VINDU — du setter start og slutt, appen fyller resten.
     Egen komponent (div med en knapp inni), ikke ett stort <button>, fordi
     dato-velgerne under må kunne trykkes uten å ligge inne i en knapp. */
  {
    const vinduPaa = S.tidModus === 'vindu';
    const startNaa = S.vinduStart != null ? S.vinduStart : Date.now();
    /* Kolonne, ikke .valgkort-radens flex: dato- og tidsvelgerne skal ligge på
       FULL bredde under teksten. I raden sto de klemt ved siden av den og
       presset kortet bredere enn skjermen (Bjørns skjermbilde 01.08). */
    const egen = h('div', { class: 'valgkort plan-valg' + (vinduPaa ? ' paa' : ''), style: 'flex-direction:column;align-items:stretch' });
    egen.appendChild(h('button', { style: 'all:unset;display:block;width:100%;box-sizing:border-box;cursor:pointer;padding:0',
      onClick: () => { if (vinduPaa) return; S.tidModus = 'vindu'; settVindu(startNaa, ferdigMs); } },
      h('div', { class: 'plankort' },
        h('div', { style: 'flex:1;min-width:0' },
          h('div', null, h('span', { class: 'p-navn' }, 'Egendefinert vindu'),
            h('span', { class: 'p-tid' }, vinduPaa ? fmt(K.tilOvnenT, 1) + ' t til ovnen' : 'sett start og slutt')),
          h('div', { class: 'p-sub' }, 'Du sier når du kan starte og når det må være ferdig — appen fyller ut hevetiden og gjæren selv.')),
        h('div', { class: 'p-loft' }, h('div', { class: 'v' }, vinduPaa ? String(r.loft.loft) : '·'), h('div', { class: 'l' }, 'LØFT')))));
    if (vinduPaa) {
      const res = tilpassVindu(startNaa, ferdigMs);
      const flex = (res.trinn && res.flexIdx != null) ? res.trinn[res.flexIdx] : null;
      const det = h('div', { style: 'padding:12px 0 0' },
        h('div', { style: 'display:flex;align-items:center;justify-content:space-between;gap:8px' },
          h('div', { class: 'felt-label' }, 'Tidligst jeg kan starte'),
          // «Nå»: det vanligste svaret på «når kan du starte?» fortjener én
          // knapp i stedet for to velgerhjul (Bjørn 01.08).
          h('button', { class: 'btn', style: 'font-size:.78rem;padding:4px 16px',
            onClick: () => settVindu(Date.now(), ferdigMs) }, 'Nå')),
        datoTidVelger(startNaa, t => settVindu(t, ferdigMs), 'Tidligst start'),
        h('div', { class: 'felt-label', style: 'margin-top:10px' }, 'Ferdig senest (ut av ovnen)'),
        datoTidVelger(ferdigMs, t => settVindu(startNaa, t), 'Ferdig senest'));
      if (res.forKort) {
        det.appendChild(h('div', { class: 'varsel fare', style: 'margin-top:10px' },
          'Vinduet er for kort. Selv uten kaldheving trenger denne baken minst ', h('b', null, fmtTimer(res.span)),
          ' fra start til ferdig. Flytt starten tidligere eller ferdig senere.'));
      } else if (flex) {
        det.appendChild(h('div', { class: 'konsekvens', style: 'margin-top:10px' },
          'Appen fyller vinduet med ', h('b', null, fmtTimer(flex.timer) + ' ' + (flex.miljo <= 12 ? 'kaldheving' : 'heving')),
          ' og løser gjæren til ', h('b', null, veiG(r.gjaerTotal)), '. Endrer du start eller ferdig, regnes resten om.'));
        // Klemte fittingen kaldhevingen ned til minutter, er den i praksis borte
        // — si det her, der vinduet ble satt, ikke bare nede i heveplanen.
        if (flex.miljo <= 12 && flex.timer < 1) det.appendChild(h('div', { class: 'varsel', style: 'margin-top:8px' },
          h('b', null, 'Vinduet er for trangt for kaldheving. '),
          'Det ble bare ' + fmtTimer(flex.timer) + ' på kjøl — det gjør nesten ingenting for smak eller struktur. Utvid vinduet, eller fjern kaldhevingstrinnet i heveplanen og bak varmt.'));
      }
      egen.appendChild(det);
    }
    wrap.appendChild(egen);
  }

  wrap.appendChild(h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin:2px 0 10px;padding:0 2px' },
    'Tidene er fra du starter til brødet er ute av ovnen. Nedkjøling kommer i tillegg — ' +
    fmt(K.kjolT, 1) + ' t for denne størrelsen, og den er lik for alle planene.'));

  // Redigerbar heveplan + «løs for»
  wrap.appendChild(tegnHeveplan(r));
  nySpalte(wrap);

  // Varmebalanse — vanntemperaturen fra mel- og romtemperatur (README: Tid har
  // varmebalanse). Alle tallene kommer fra regn(); her er bare kontrollene.
  const vb = kort('Varmebalanse', 'startTemp',
    h('div', { style: 'display:flex;align-items:baseline;gap:8px;margin-top:2px' },
      h('span', { class: 'skyver-verdi' }, grader(r.vannTemp, 1)),
      h('span', { style: 'font-size:.8rem;color:var(--color-neutral-600)' }, 'vann inn'),
      h('span', { style: 'margin-left:auto;font-size:.8rem;color:var(--color-neutral-600);font-variant-numeric:tabular-nums' }, fmt(r.wh, 1) + ' Wh/kg')),
    h('div', { class: 'konsekvens', style: 'margin-top:8px' },
      'For å treffe ', h('b', null, grader(S.startTemp || 24, 0)), ' deigtemp med mel på ', h('b', null, grader(S.melTemp || 21, 0)),
      /* Forfermenten MÅ nevnes når den er med: den er en stor masse med egen
         temperatur, og med en kald biga/poolish dominerer den hele regnestykket.
         Sto det bare «mel og elting», så et riktig svar (varmt vann tross
         friksjon) ut som en regnefeil — mel 21 og +5 °C friksjon alene peker
         mot ~17 °C vann, ikke 23. */
      r.forferment ? [', forferment på ', h('b', null, grader(r.forferment.temp, 0))] : null,
      ' og ', h('b', null, (S.eltMin || 13) + ' min'), ' elting: bruk vann på ', h('b', null, grader(r.vannTemp, 1)), '.',
      r.wh < 3 ? ' Arbeidet er under målsonen (3–5 Wh/kg) — elt lengre for åpnere krumme.' : r.wh > 8.3 ? ' Over metning (8,3 Wh/kg) — mer elting gir ikke mer nettverk.' : ' Arbeidet er i målsonen 3–5 Wh/kg.'),
    /* Kald forferment: vannet ender gjerne NÆR (eller over) ønsket deigtemp,
       som strider mot intuisjonen «elting varmer, så vannet må være kaldt».
       Begge deler er sant samtidig — friksjonen varmer, men den kalde massen
       fra kjøleskapet skal også opp til deigtemp, og vannet er det eneste
       leddet som kan bære begge. Uten denne setningen leses tallet som feil. */
    r.forferment && r.forferment.temp <= KALDGRENSE ? h('div', { class: 'konsekvens', style: 'margin-top:8px' },
      'Vannet er varmere enn friksjonen alene tilsier: ', h('b', null, g0(r.forferment.total)),
      ' forferment rett fra kjøl (', h('b', null, grader(r.forferment.temp, 0)),
      ') skal også opp til deigtemp, og det er vannet som må løfte den. Friksjonen (+',
      fmt(r.friksjon, 1), ' °C) er regnet inn.') : null,
    /* Kan vannet appen ber om i det hele tatt skaffes?
       Regnestykket kan lande på 1 °C eller lavere, og da er tallet ubrukelig
       som instruksjon. Da skal appen si hva som FAKTISK skjer, og hva man kan
       gjøre med det — ikke be om vann som ikke finnes. */
    r.vannForKaldt ? h('div', { class: 'varsel fare' },
      h('div', { style: 'font-weight:800;margin-bottom:2px' },
        'Vannet må være kaldere enn du får det'),
      h('div', { style: 'font-size:.8rem;line-height:1.45' },
        'Regnestykket ber om ', h('b', null, grader(r.vannTemp, 1)),
        ', men det kaldeste du får er ', h('b', null, grader(r.vannKaldest, 1)),
        '. Bruker du det, lander deigen på ', h('b', null, grader(r.deigTempMulig, 1)),
        ' — altså ', h('b', null, fmt(r.deigTempMulig - (S.startTemp || 24), 1) + ' °C'), ' over målet.'),
      h('div', { style: 'font-size:.8rem;line-height:1.45;margin-top:6px' },
        h('b', null, 'Det er rommet som er for varmt, ikke vannet som er for lunkent. '),
        'Tre ting virker: sett melet kaldt noen timer (det er den største massen), elt kortere — ',
        'friksjonen står for ', h('b', null, grader(r.friksjon, 1)), ' av oppvarmingen — eller bruk isbiter i vannet. ',
        'Du kan også godta en varmere deig og korte ned bulkhevingen tilsvarende.')) : null,
    isRad(r),
    h('div', { style: 'margin-top:10px' },
      miniStepper('Ønsket deigtemp', S.startTemp || 24, 'startTemp', 18, 30, 0.5, ' °C'),
      miniStepper('Meltemperatur', S.melTemp || 21, 'melTemp', 4, 30, 1, ' °C'),
      miniStepper('Eltetid', S.eltMin || 13, 'eltMin', 3, 25, 1, ' min'),
      // Kjøleskap varierer fra 2 til 7 grader, og det avgjør hvor kaldt vann du
      // faktisk kan skaffe.
      miniStepper('Kaldeste vann du får', S.kjolTemp != null ? S.kjolTemp : 3.5, 'kjolTemp', 0, 15, 0.5, ' °C')),
    h('div', { style: 'margin-top:10px' },
      h('div', { class: 'felt-label' }, 'Maskin'),
      h('div', { class: 'piller', style: 'flex-wrap:wrap' }, ...['hand', 'planet', 'spiral', 'spiralHjemme', 'spiralProff', 'egen'].map(id =>
        h('button', { class: (S.maskin || 'spiralHjemme') === id ? 'paa' : '', style: 'flex:1 1 45%;font-size:.78rem', onClick: () => { S.maskin = id; oppdater(); } }, MASKIN_INFO[id].navn))),
      S.maskin === 'egen' ? h('div', { style: 'margin-top:8px' },
        miniStepper('Din friksjon (°C per min)', S.egenFriksjon || 0.4, 'egenFriksjon', 0.05, 2, 0.05, '')) : null,
      maskinInfoPanel(r)));
  const kal = tegnKalibrering(r);
  if (kal) vb.appendChild(kal);
  wrap.appendChild(vb);

  // Gjæringsgraf — den ekte fart- og akkumuleringskurven bak dosen.
  const pts = (typeof planProfil === 'function') ? planProfil(r.planTrinn, r.gjaerModell, r.masseKg, { antall: S.antall, lokk: S.lokk, fulltKjol: S.fulltKjol }) : [];
  if (pts.length > 2) {
    const bulkStart = (K.find(x => x.id === 'trinn-0') || {}).tid || K.start;
    // «Nå»-markøren gir bare mening når prosessen faktisk er i gang («Start
    // nå»-modus). Med et ferdigtidspunkt fram i tid er planen hypotetisk, og
    // en nå-strek i en ikke-startet gjæring ville pekt på ingenting.
    const visNaa = S.tidModus === 'start';
    wrap.appendChild(h('div', { class: 'kort' },
      ...grafMedKnapp(h('div', { class: 'kort-num' }, 'Gjæringen over tid'), pts, r, bulkStart, visNaa, K),
      grafLegende(r, visNaa),
      h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:8px;line-height:1.45' },
        'Arealet under fartskurven er dosen. Grønne bånd er kald heving (≤ 12 °C), varme bånd romtemperatur — se hvordan farten stuper i kulda og skyter fart igjen når deigen tempereres.' +
        (r.ffPaa ? ' Gjæringen starter i forfermentbåndet: den stiplede grønnkurven er forfermentens del av totalen, og deigens kurve fortsetter derfra til 100 % — den starter ikke på null, for forfermentens gjæring er alt gjort når deigen eltes. Den stiplede grå broen opp til deigtempen er eltingen (varmt vann + friksjon).' : ''))));
  }

  // Rate-tabell: gjæringsfart mot temperatur
  const rt = tegnRateTabell(); if (rt) wrap.appendChild(rt);
  return wrap;
}
/* Ismengde når ønsket vanntemperatur er lavere enn springvannet (~12 °C). */
function isRad(r) {
  if (typeof isAndel !== 'function') return null;
  const spring = 12;
  if (r.vannTemp >= spring - 0.2) return null;
  const andel = isAndel(spring, r.vannTemp);
  const is = Math.max(r.vannHoved, 1) * andel;   // eksakt hovedvann (teknisk #10)
  return h('div', { class: 'varsel', style: 'margin-top:8px' },
    'Vannet skal være kaldere enn springen (', grader(spring, 0), '). Bytt ut ', h('b', null, pst(andel * 100, 0)),
    ' av vannet med is — ca. ', h('b', null, g0(is)), ' isbiter, resten kaldt vann.');
}
/* Etikett og stepper på samme rad, men med luft: tre slike stablet med 6 px
   mellomrom og en etikett som brøt til to linjer ble en tett grøt på 390 px.
   Rytmen ligger i CSS (.ministepper-rad) i stedet for i inline-stiler. */
function miniStepper(label, verdi, felt, min, max, steg, enhet) {
  return h('div', { class: 'ministepper-rad' },
    h('div', { class: 'felt-label' }, label),
    h('div', { class: 'stepper' },
      h('button', { 'aria-label': 'Mindre ' + label, onClick: () => { S[felt] = Math.max(min, (S[felt] || min) - steg); oppdater(); } }, '−'),
      h('input', { type: 'text', inputmode: 'decimal', 'aria-label': label, value: fmt(verdi, steg < 1 ? 1 : 0) + enhet, style: 'font-size:1rem',
        onblur: e => { const v = parseFloat(e.target.value.replace(',', '.')); if (!isNaN(v)) S[felt] = Math.min(max, Math.max(min, v)); oppdater(); } }),
      h('button', { 'aria-label': 'Mer ' + label, onClick: () => { S[felt] = Math.min(max, (S[felt] || min) + steg); oppdater(); } }, '+')));
}
function legendePrikk(farge, tekst) {
  return h('span', { style: 'display:inline-flex;align-items:center;gap:5px' },
    h('span', { style: 'width:10px;height:3px;border-radius:2px;background:' + farge }), tekst);
}
/* Forklarer den valgte eltemaskinen: hva den er, friksjonstallet, den levende
   utregningen (friksjon × min → Wh/kg) og en sammenligning av alle maskinene. */
/* Fasene som minutter. `andel` av eltetiden, men aldri under `min` — samling
   tar den tiden den tar selv om totalen er kort. Siste fase får resten, så
   summen alltid er nøyaktig eltetiden og ikke et avrundingsavvik. */
function fartFaser(faser, totalMin) {
  const ut = faser.map(f => ({ fart: f.fart, hva: f.hva, min: Math.max(f.min || 0, Math.round(totalMin * f.andel)) }));
  const sum = ut.reduce((s2, f) => s2 + f.min, 0);
  if (ut.length && sum !== totalMin) {
    const siste = ut[ut.length - 1];
    siste.min = Math.max(1, siste.min + (totalMin - sum));
  }
  return ut;
}
/* ---------- Kalibrering av maskinens friksjon ----------
   Friksjonstallet styrer vanntemperaturen i hele appen, og tabellverdiene er
   KLASSEANSLAG — for Ooni Halo Pro finnes det ingen produsentoppgitt verdi i
   det hele tatt (se PARAMETERREVISJON.md, 31.07.2026). Å måle sin egen tar to
   avlesninger, og da er tallet ekte i stedet for et snitt av andres maskiner.

   Regnestykket er (etter − før) / minutter, og ingenting mer. Det ligger her og
   ikke i engine.js fordi det ikke er en modell — det er en divisjon på to tall
   brukeren nettopp har lest av. */
let _kalibAapen = false;
function tegnKalibrering(r) {
  if (S.maskin === 'hand' || (S.friksjonKalibrert && S.maskin === 'egen')) return null;
  /* Fire målefelt midt i tidsplanen er for mye for den som bare vil bake.
     Boksen åpnes av den som vil måle, og står åpen når målingen er i gang. */
  if (!_kalibAapen && !Object.keys(S.kalib || {}).length && S.maskin !== 'egen')
    return h('button', { class: 'btn-ghost', style: 'margin-top:8px;min-height:44px;font-size:.82rem', onClick: () => { _kalibAapen = true; render(); } }, 'Har du steketermometer? Mål din egen maskin ›');
  const k = S.kalib || {};
  const sett = (nokkel, v) => { S.kalib = Object.assign({}, S.kalib, { [nokkel]: v }); oppdater(); };
  const boks = h('div', { class: 'kort', style: 'margin-top:12px;background:var(--color-accent-2-100)' },
    h('div', { class: 'kort-num' }, 'Kalibrer maskinen din'),
    h('div', { class: 'hjelpetekst', style: 'margin-top:4px' },
      'Tallene i lista er anslag for maskintypen, ikke for akkurat din. Mål din egen én gang, så treffer vanntemperaturen resten av tiden.'));

  /* Protokollen måler ETTER sammenblanding, ikke før.
     Første utgave ba om «deigtemp før elting», og det finnes ikke: før maskinen
     har gått er det mel og vann, ikke deig, og et termometer i en tørr melhaug
     måler ingenting brukbart. Nullpunktet er derfor deigen slik den er når alt
     akkurat er samlet.

     Tre korte drag i stedet for ett langt: friksjonen er ikke den samme på lav
     og høy fart, og med tre punkter ser man forskjellen i stedet for å måtte tro
     på ett tall. Appen bruker MIDDELS, fordi det er der utviklingen skjer og der
     mesteparten av eltetiden ligger. */
  boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:8px' },
    h('b', null, 'Slik gjør du det: '),
    'bland mel og vann til det ikke er tørt mel igjen, og la maskinen stå. Nå har du en deig, og nå måler du. Kjør så to minutter på hver fart og mål på nytt mellom hver.'));

  boks.appendChild(h('div', { class: 'gramrad' },
    h('span', { class: 'gramrad-lab' }, 'Deigvekt du målte på'),
    gramFelt(k.vekt != null ? k.vekt : Math.round(r.totalVekt), v => sett('vekt', v), 'Deigvekt i gram'),
    h('span', { class: 'gramrad-enhet' }, 'g')));
  boks.appendChild(h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:2px;line-height:1.4' },
    'Vekten betyr noe: samme maskin varmer en liten deig raskere per minutt enn en stor, fordi effekten fordeles på mindre masse. Måler du på ' +
    g0(k.vekt != null ? k.vekt : r.totalVekt) + ', gjelder tallet best rundt den størrelsen.'));

  boks.appendChild(h('div', { class: 'gramrad', style: 'margin-top:12px' },
    h('span', { class: 'gramrad-lab' }, h('b', null, 'Start'), ' — deigen akkurat samlet'),
    gramFelt(k.t0 != null ? k.t0 : '', v => sett('t0', v), 'Temperatur ved start'),
    h('span', { class: 'gramrad-enhet' }, '°C')));

  const FARTER = [
    { n: 'lav', lab: 'Lav fart', min: 2 },
    { n: 'mid', lab: 'Middels fart', min: 2 },
    { n: 'hoy', lab: 'Høy fart', min: 2 }
  ];
  const temp = n => (n === 'start' ? k.t0 : k['t_' + n]);
  const forrige = i => (i === 0 ? k.t0 : k['t_' + FARTER[i - 1].n]);
  FARTER.forEach((f, i) => {
    boks.appendChild(h('div', { class: 'gramrad' },
      h('span', { class: 'gramrad-lab' }, 'Etter ' + f.min + ' min på ' + f.lab.toLowerCase()),
      gramFelt(k['t_' + f.n] != null ? k['t_' + f.n] : '', v => sett('t_' + f.n, v), 'Temperatur etter ' + f.lab),
      h('span', { class: 'gramrad-enhet' }, '°C')));
    const fra = forrige(i), til = k['t_' + f.n];
    if (isFinite(fra) && isFinite(til)) {
      const rate = (til - fra) / f.min;
      boks.appendChild(h('div', { style: 'font-size:.76rem;color:var(--color-neutral-700);margin:-2px 0 6px;padding-left:2px;font-variant-numeric:tabular-nums' },
        '→ ' + fmt(rate, 2) + ' °C/min' + (f.n === 'mid' ? ' — dette er tallet appen bruker' : '')));
    }
  });

  const midRate = (isFinite(k.t_lav) && isFinite(k.t_mid)) ? (k.t_mid - k.t_lav) / 2 : null;
  if (midRate != null && midRate > 0) {
    boks.appendChild(h('button', { class: 'btn btn-primary btn-full', style: 'margin-top:10px',
      onClick: () => {
        S.egenFriksjon = Math.round(midRate * 100) / 100;
        /* Hvilken maskin målingen GJELDER, tas vare på før valget bytter til
           «egen». Uten den vet appen etterpå bare at tallet er målt — ikke hva
           det er målt på, og da kan det ikke deles med andre som har samme
           maskin. */
        S.kalibFor = S.maskin && S.maskin !== 'egen' ? S.maskin : (S.kalibFor || null);
        S.kalibVekt = isFinite(k.vekt) ? k.vekt : Math.round(r.totalVekt);
        S.maskin = 'egen'; S.friksjonKalibrert = true; oppdater();
      } }, 'Bruk ' + fmt(midRate, 2) + ' °C/min for maskinen min'));
  } else {
    boks.appendChild(h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:8px' },
      'Fyll inn start og de to første fartene, så regner appen ut friksjonen. Høy fart er valgfri — den er der for å vise deg forskjellen.'));
  }
  if (midRate != null && midRate <= 0) boks.appendChild(h('div', { class: 'varsel fare' },
    'Temperaturen gikk ikke opp mellom lav og middels. Enten gikk det for kort tid, eller så er kjøkkenet kaldere enn deigen — mål på nytt med litt lengre drag.'));
  boks.appendChild(h('button', { class: 'btn-ghost', style: 'margin-top:6px;font-size:.78rem',
    onClick: () => { S.friksjonKalibrert = true; oppdater(); } }, 'Ikke nå — bruk tabellverdien'));
  return boks;
}

function maskinInfoPanel(r) {
  const mid = S.maskin || 'spiralHjemme';
  const info = (typeof MASKIN_INFO !== 'undefined') && MASKIN_INFO[mid];
  if (!info) return null;
  const min = S.eltMin || 13;
  // Samme rangering som motoren bruker: egen måling → delt måling → anslag.
  const delt = (S.delteKalib && S.delteKalib[mid] && isFinite(S.delteKalib[mid].friksjon)) ? +S.delteKalib[mid].friksjon : null;
  const frik = mid === 'egen' ? (S.egenFriksjon || 0.4) : (delt != null ? delt : info.friksjon);
  /* Wh/kg-sonen gjelder MASKINELTING. Målsonen 3–8,3 Wh/kg kommer fra
     spiralelting, og for hånd er den meningsløs: tallet er lavt fordi hendene
     tilfører lite varme, ikke fordi deigen er underutviklet. Sto det «under
     målsonen» på håndelting, leste det som en feil å rette opp — og svaret ville
     vært å elte hardere, som er nøyaktig feil råd. */
  const forHand = mid === 'hand';
  const sone = forHand
    ? ['gjelder ikke for hånd', 'var(--color-neutral-600)']
    : r.wh < 3 ? ['under målsonen', 'var(--color-accent-700)'] : r.wh > 8.3 ? ['over metning', 'var(--color-danger)'] : ['i målsonen', 'var(--color-accent-2-700)'];

  const panel = h('div', { class: 'maskin-info' },
    h('div', { class: 'mi-topp' },
      h('b', null, info.navn),
      /* Et tall her leses som «slik er DIN maskin». Er det bare et
         klasseanslag, står det ikke noe tall — det står at kalibreringen
         mangler. Regnestykket bruker anslaget videre (ellers kan appen ikke
         regne vanntemperatur i det hele tatt), men den later ikke som. */
      mid === 'egen'
        ? h('span', { class: 'mi-frik' }, 'målt ' + fmt(frik, 2) + ' °C/min')
        : (S.delteKalib && S.delteKalib[mid])
          ? h('span', { class: 'mi-frik' }, fmt(S.delteKalib[mid].friksjon, 2) + ' °C/min · delt måling')
          : forHand ? null : h('span', { class: 'mi-frik mi-ukalibrert' }, 'mangler kalibrering')),
    h('div', { class: 'mi-hva' }, info.hva),
    h('div', { class: 'mi-hva', style: 'margin-top:4px' }, info.tid),
    // Hastighet som FASER med minutter, regnet av eltetiden du faktisk har satt.
    // Prosasetningen ligger under som begrunnelse.
    info.faser ? h('div', { style: 'margin-top:8px' },
      h('div', { class: 'felt-label', style: 'font-weight:800' }, 'Hastighet — ' + min + ' min fordelt'),
      ...fartFaser(info.faser, min).map((f, i) => h('div', { class: 'fart-fase' },
        h('span', { class: 'ff-nr' }, String(i + 1)),
        h('span', { class: 'ff-fart' }, f.fart),
        h('span', { class: 'ff-min' }, f.min + ' min'),
        h('span', { class: 'ff-hva' }, f.hva)))) : null,
    info.fart ? h('div', { class: 'mi-hva', style: 'margin-top:6px' }, info.fart) : null,
    info.anslag && mid !== 'egen' && !(S.delteKalib && S.delteKalib[mid])
      ? h('div', { class: 'mi-hva', style: 'margin-top:6px;color:var(--color-accent-700)' },
          'Vanntemperaturen under er regnet med et anslag for maskintypen.' + (forHand ? '' : ' Mål din egen under, så blir den din.'))
      : null,
    // Den levende utregningen — samme tall som varmebalansen bruker.
    h('div', { class: 'mi-regn' },
      h('span', null, fmt(frik, 2), ' °C/min × ', String(min), ' min = '),
      h('b', null, '+' + fmt(r.friksjon, 1) + ' °C'),
      h('span', null, ' → ÷ 1,29 = '),
      h('b', { style: 'color:' + sone[1] }, fmt(r.wh, 1) + ' Wh/kg'),
      h('span', { style: 'color:' + sone[1] }, ' (' + sone[0] + ')')),
    forHand ? h('div', { class: 'mi-hva', style: 'margin-top:4px' },
      'Wh/kg måler arbeidet en maskin tilfører deigen. Elter du for hånd, er tallet lavt av natur — det er ikke noe å rette opp. Dømm på deigen: strekk-og-brett til den er smidig og holder fasongen.') : null,
    h('div', { class: 'mi-note' }, info.note));

  /* Del målingen.
     Knappen vises bare for den som faktisk har skrivetilgang i den delte
     tabellen (RLS slipper gjennom én e-post, se SUPABASE.md). For alle andre
     ville den bare gitt en avvisning fra serveren, og da er det ærligere å ikke
     tilby den. Selve sperren ligger i databasen — dette skjuler bare en knapp. */
  if (mid === 'egen' && S.kalibFor && typeof Sky !== 'undefined' && Sky.kanPublisere && Sky.kanPublisere()) {
    const forNavn = (MASKIN_INFO[S.kalibFor] || {}).navn || S.kalibFor;
    panel.appendChild(h('button', { class: 'btn-ghost', style: 'margin-top:8px;font-size:.78rem',
      onClick: async () => {
        const svar = await Sky.lagreKalibrering(S.kalibFor, S.egenFriksjon || 0.4, S.kalibVekt || null);
        S.kalibDelt = svar && svar.feil ? svar.feil : 'Delt — alle med ' + forNavn + ' får nå ' + fmt(S.egenFriksjon || 0.4, 2) + ' °C/min.';
        oppdater();
        hentDelteKalibreringer();
      } }, 'Del målingen med alle som har ' + forNavn));
    if (S.kalibDelt) panel.appendChild(h('div', { class: 'mi-hva', style: 'margin-top:4px' }, S.kalibDelt));
  }

  // Sammenlign alle maskinene ved gjeldende eltetid.
  const vis = !!S.visMaskiner;
  panel.appendChild(h('button', { class: 'btn-ghost', style: 'margin-top:8px;font-size:.76rem', onClick: () => { S.visMaskiner = !vis; oppdater(); } },
    vis ? 'Skjul sammenligning' : 'Sammenlign maskinene ved ' + min + ' min ›'));
  if (vis) {
    const rader = ['hand', 'spiral', 'spiralHjemme', 'planet', 'spiralProff'].map(id => {
      const m = MASKIN_INFO[id];
      const stig = m.friksjon * min, wh = stig / 1.29;
      return h('div', { class: 'mi-rad' + (id === mid ? ' paa' : '') },
        h('span', { class: 'mi-navn' }, m.navn),
        h('span', { class: 'mi-tall' }, fmt(m.friksjon, 2) + ' °C/min'),
        h('span', { class: 'mi-tall' }, '+' + fmt(stig, 1) + ' °C'),
        h('span', { class: 'mi-tall' }, fmt(wh, 1) + ' Wh/kg'));
    });
    panel.appendChild(h('div', { class: 'mi-tabell' },
      h('div', { class: 'mi-rad hode' }, h('span', { class: 'mi-navn' }, 'Maskin'), h('span', { class: 'mi-tall' }, 'friksjon'), h('span', { class: 'mi-tall' }, 'ved ' + min + ' min'), h('span', { class: 'mi-tall' }, 'arbeid')),
      ...rader,
      h('div', { class: 'mi-note', style: 'margin-top:6px' }, 'Målsonen for åpen krumme er 3–5 Wh/kg; metning ved 8,3. Samme eltetid gir helt ulikt arbeid — derfor må vanntemperaturen følge maskinvalget.')));
  }
  return panel;
}
/* SVG-graf: fasebånd, temp- og gjæringsakser, gjæringsfart (areal), akkumulert
   dose (hovedkurve), deigtemp, halvveismerke, klokkeslett og «nå»-markør.
   `bulkStart` er Date-en for når gjæringen (bulk) begynner — gir ekte klokke. */
function gjaeringsGraf(pts, r, bulkStart, visNaa, K, stor) {
  const NS = 'http://www.w3.org/2000/svg';
  // `stor` = fullskjerm: { W, H, form }. Flere enheter i bredden, samme skriftstørrelse.
  // I kortet er én enhet én piksel ved vanlig tekststørrelse, så teksten blir aldri under 12.
  const W = stor.W, H = stor.H, f = stor.smal ? 12 : 9.5, tegnB = f * .56;
  const form = stor.form;
  const pad = stor.smal ? { l: 32, r: 38, t: 56, b: 22 } : { l: 40, r: 48, t: 46, b: 24 };
  const iW = W - pad.l - pad.r, iH = H - pad.t - pad.b;
  const trinn = r.planTrinn || [];
  const totalT = pts[pts.length - 1].t || 1;
  const doseMax = pts[pts.length - 1].dose || 1;
  const fartMax = Math.max(...pts.map(p => p.fart), 1e-6);
  const tempMax = Math.max(30, Math.ceil(Math.max(...pts.map(p => p.temp)) / 5) * 5);
  const startMs = bulkStart ? bulkStart.getTime() : Date.now();
  /* Tidslinja skal dekke HELE prosessen, ikke bare deigen etter elting. Med
     forferment starter baket mange timer før bulk — uten den perioden i grafen
     stemte ikke aksens klokkeslett med planen over (vindu-start 10:51, graf fra
     23:06), og det leste som en feil. Forfermentens tider hentes fra KJEDEN
     (samme kilde som stegene), så de følger enhver endring lengre opp. */
  const ffSteg = (K && K.find) ? K.find(x => x.id === 'ff') : null;
  /* Eltingen ligger FØR bulk. Uten forferment begynte aksen først etterpå, og
     eltingen var ikke med i det hele tatt. */
  const eltSteg = (K && K.find) ? K.find(x => x.id === 'elt') : null;
  const timerFraBulk = steg => (steg.tid.getTime() - startMs) / 3600000;
  const elt = eltSteg ? { fra: timerFraBulk(eltSteg), til: timerFraBulk(eltSteg) + eltSteg.varighet / 60 } : null;
  const tMin = Math.min(0, ffSteg ? timerFraBulk(ffSteg) : 0, elt ? elt.fra : 0);
  let ffLes = null;   // forfermentens verdier til avlesningen i fullskjerm
  const span = totalT - tMin || 1;
  /* Forfermentens DEL av totalgjæringen. Motoren senker deigens måldose når
     forfermenten bidrar (maalDoseFor), så andelen er differansen mellom målet
     uten og med forferment. Den grønne akkumulert-kurven skal starte HER ved
     bulkstart — ikke på 0 % — for gjæringen begynte da forfermenten ble satt
     (Bjørn 01.08: «burde ikke den vært med fra forfermenteringen?»). */
  const ffShare = (ffSteg && (r.ffAndelEffektiv || 0) > 0)
    ? Math.min(0.6, 0.6 * r.ffAndelEffektiv)
    : 0;
  // Total gjæring 0–1: forfermentens del først, deigens dose skalert inn etterpå.
  const Ytot = andel => Yd(ffShare + (1 - ffShare) * andel);
  const X = t => pad.l + (t - tMin) / span * iW;
  const Yt = v => pad.t + (1 - v / tempMax) * iH;   // temperatur 0..tempMax (venstre)
  const Yd = f => pad.t + (1 - f) * iH;             // gjæringsandel 0..1 (høyre)
  const klAv = t => klHM(startMs + t * 3600000);
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const n = v => v.toFixed(1);
  let s = '';
  /* Navn og tid over hvert bånd. Får navnet ikke plass, prøves den korte
     utgaven, og ellers hoppes det over: båndet og aksen sier det samme. */
  let sistHoyre = -Infinity;
  const baandNavn = (x0, x1, fullt, under) => {
    const bredde = t => Math.max(t.length * 1.06, under.length) * tegnB, kort = String(fullt).split(/[,·(]/)[0].trim();
    for (const navn of [String(fullt), kort]) {
      const b = bredde(navn);
      if (b > Math.max(x1 - x0, 0) + (navn === kort ? 24 : 0)) continue;
      const midt = Math.min(Math.max((x0 + x1) / 2, b / 2), W - b / 2);
      if (midt - b / 2 < sistHoyre + 6) continue;
      s += `<text x="${n(midt)}" y="${n(f)}" fill="var(--color-neutral-700)" font-size="${f}" font-weight="700" text-anchor="middle">${esc(navn)}</text>`;
      s += `<text x="${n(midt)}" y="${n(f * 2.15)}" fill="var(--color-neutral-500)" font-size="${f}" text-anchor="middle">${esc(under)}</text>`;
      sistHoyre = midt + b / 2;
      return;
    }
  };

  // Forfermenten i grafen: skravert bånd med navn, temperaturkurve (venstre
  // akse) OG dens egen modningskurve (høyre akse, 0–100 % av dens ferdige
  // modning). Forfermenten gjærer for fullt hele tiden den står — det er hele
  // poenget med den — men den gjærer i egen bolle mot sitt eget mål, så kurven
  // er normalisert mot dens egen modning, ikke deigens doseskala.
  if (ffSteg && r.forferment) {
    const ff = r.forferment;
    const ffTimer = (ffSteg.varighet || 0) / 60;
    const ffSlutt = tMin + ffTimer;
    const kaldFf = ff.temp <= 12;
    s += `<rect x="${n(X(tMin))}" y="${pad.t}" width="${n(X(ffSlutt) - X(tMin))}" height="${iH}" fill="${kaldFf ? 'var(--color-accent-2-500)' : 'var(--color-accent-500)'}" opacity="0.09"/>`;
    s += `<line x1="${n(X(ffSlutt))}" y1="${pad.t}" x2="${n(X(ffSlutt))}" y2="${pad.t + iH}" stroke="var(--color-neutral-300)" stroke-dasharray="3 3"/>`;
    baandNavn(X(tMin), X(ffSlutt), r.ffT ? r.ffT.navn : 'Forferment', `${fmt(ffTimer, ffTimer < 10 ? 1 : 0)} t · ${fmt(ff.temp, 0)}°`);
    // Temperaturbanen: blandes varm (mikstemp), står evt. romTid timer varmt,
    // og kjøles så mot skapet — samme modell som kjølebanen i motoren.
    const masse = ((ff.mel || 0) + (ff.vann || 0)) / 1000;
    const tau = (typeof tauHours === 'function') ? tauHours(Math.max(masse, 0.1), { lokk: true }) : 4;
    const T0 = (ff.mikstemp != null && isFinite(ff.mikstemp)) ? ff.mikstemp : ff.temp;
    const romTid = ff.romTid || 0;
    const dt = ffTimer / 40;
    const temps = [];
    for (let i = 0; i <= 40; i++) {
      const t = i * dt;
      temps.push(ff.temp >= T0 - 0.05 ? ff.temp
        : (t < romTid ? T0 : (typeof doughTempAt === 'function' ? doughTempAt(t - romTid, T0, ff.temp, tau) : ff.temp)));
    }
    let ftl = '';
    temps.forEach((temp, i) => { ftl += `${i ? 'L' : 'M'} ${n(X(tMin + i * dt))} ${n(Yt(temp))} `; });
    s += `<path d="${ftl}" fill="none" stroke="var(--color-neutral-500)" stroke-width="1.6" stroke-dasharray="5 3" opacity="0.7"/>`;
    // Modningskurven: akkumulert gjæringsaktivitet langs temperaturbanen (samme
    // rateFactor som motoren). Kurven stiger fra 0 til forfermentens ANDEL av
    // totalgjæringen (ffShare) — så deigens kurve kan fortsette derfra, som én
    // sammenhengende historie på samme akse.
    if (typeof rateFactor === 'function' && ffShare > 0) {
      const akk = [0];
      for (let i = 1; i <= 40; i++) akk.push(akk[i - 1] + rateFactor((temps[i - 1] + temps[i]) / 2) * dt);
      const tot = akk[40] || 1;
      let ml = '';
      ffLes = t => { const i = Math.min(40, Math.max(0, Math.round((t - tMin) / dt))); return { temp: temps[i], andel: ffShare * akk[i] / tot }; };
      akk.forEach((a, i) => { ml += `${i ? 'L' : 'M'} ${n(X(tMin + i * dt))} ${n(Yd(ffShare * a / tot))} `; });
      s += `<path d="${ml}" fill="none" stroke="var(--color-accent-2-500)" stroke-width="1.8" stroke-dasharray="4 3" opacity="0.75"/>`;
      // Bind sammen med deigkurven over elte-gapet (samme nivå, ingen gjæring
      // regnes i selve eltingen).
      s += `<path d="M ${n(X(ffSlutt))} ${n(Yd(ffShare))} L ${n(X(0))} ${n(Yd(ffShare))}" fill="none" stroke="var(--color-accent-2-500)" stroke-width="1.8" stroke-dasharray="2 3" opacity="0.6"/>`;
    }
    /* Overgangen forferment → deig: en stiplet bro fra forfermentens siste
       temperatur opp til deigens starttemp. Det er ELTINGEN som løfter den —
       varmt vann + friksjon — og uten broen så spranget ut som et hull i
       kurven (Bjørn 01.08). Broen starter der forfermenten slutter og lander
       der deigens tempkurve begynner (bulkstart). */
    if (pts.length) {
      s += `<path d="M ${n(X(ffSlutt))} ${n(Yt(temps[40]))} L ${n(X(0))} ${n(Yt(pts[0].temp))}" fill="none" stroke="var(--color-neutral-500)" stroke-width="1.4" stroke-dasharray="2 4" opacity="0.8"/>`;
    }
    s += `<line x1="${n(X(0))}" y1="${pad.t}" x2="${n(X(0))}" y2="${pad.t + iH}" stroke="var(--color-neutral-400)" stroke-dasharray="3 3"/>`;
  }

  // Fasebånd med navn, tid og temperatur — kald heving (≤12 °C) i grønt, varm i terrakotta.
  let acc = 0;
  trinn.forEach((tr, i) => {
    const x0 = X(acc), x1 = X(acc + (tr.timer || 0)), br = x1 - x0;
    const kald = tr.miljo <= 12;
    s += `<rect x="${n(x0)}" y="${pad.t}" width="${n(br)}" height="${iH}" fill="${kald ? 'var(--color-accent-2-500)' : 'var(--color-accent-500)'}" opacity="${i % 2 ? 0.06 : 0.11}"/>`;
    if (i > 0) s += `<line x1="${n(x0)}" y1="${pad.t}" x2="${n(x0)}" y2="${pad.t + iH}" stroke="var(--color-neutral-300)" stroke-dasharray="3 3"/>`;
    baandNavn(x0, x1, trinnNavn(tr, form), `${fmt(tr.timer, tr.timer < 10 ? 1 : 0)} t · ${fmt(tr.miljo, 0)}°`);
    acc += tr.timer || 0;
  });

  // Vannrett rutenett + temperaturakse (venstre).
  for (let v = 0; v <= tempMax; v += 10) {
    s += `<line x1="${pad.l}" y1="${n(Yt(v))}" x2="${pad.l + iW}" y2="${n(Yt(v))}" stroke="var(--color-neutral-200)"/>`;
    s += `<text x="${pad.l - 5}" y="${n(Yt(v) + f * .35)}" fill="var(--color-neutral-500)" font-size="${f}" text-anchor="end">${v}°</text>`;
  }
  // Gjæringsakse (høyre): 0 / 50 / 100 %.
  //
  // Aksene farges som hver sin kurve, og det er ikke pynt. De to skalaene deler
  // tegneflate: 0–tempMax til venstre, 0–100 % til høyre. Den akkumulerte
  // gjæringskurven ender ALLTID på taket (den er normalisert mot sin egen
  // sluttverdi), og taket ligger på samme høyde som «30°»-linja i rutenettet.
  // Leser man den mot venstre akse, ser det ut som deigen når 30 °C mens den
  // står i kjøleskapet. Fargen knytter hvert tall til riktig kurve.
  [0, 50, 100].forEach(p => s += `<text x="${pad.l + iW + 5}" y="${n(Yd(p / 100) + f * .35)}" fill="var(--color-accent-2-700)" font-weight="700" font-size="${f}">${p}%</text>`);

  // Eltingen: smal på en lang tidslinje, derfor kraftig farge og minst 4 enheter bred.
  if (elt) {
    const b = Math.max(4, X(elt.til) - X(elt.fra)), x = (X(elt.fra) + X(elt.til)) / 2 - b / 2;
    s += `<rect class="graf-elt" x="${n(x)}" y="${pad.t}" width="${n(b)}" height="${iH}" fill="var(--color-accent-700)" opacity="0.5"/>`;
  }

  // Gjæringsfart som areal — arealet under kurven ER dosen.
  let area = `M ${n(X(0))} ${n(pad.t + iH)}`;
  pts.forEach(p => area += ` L ${n(X(p.t))} ${n(pad.t + iH - (p.fart / fartMax) * iH * 0.5)}`);
  area += ` L ${n(X(totalT))} ${n(pad.t + iH)} Z`;
  s += `<path d="${area}" fill="var(--color-accent-500)" opacity="0.18"/>`;

  // Akkumulert gjæring (hovedkurven, høyre akse). Starter på forfermentens
  // andel (ffShare), ikke på null — den gjæringen er alt gjort når deigen eltes.
  let dl = ''; pts.forEach((p, i) => dl += `${i ? 'L' : 'M'} ${n(X(p.t))} ${n(Ytot(p.dose / doseMax))} `);
  s += `<path d="${dl}" fill="none" stroke="var(--color-accent-2-500)" stroke-width="2.6"/>`;

  // Deigtemperatur (venstre akse, stiplet).
  let tl = ''; pts.forEach((p, i) => tl += `${i ? 'L' : 'M'} ${n(X(p.t))} ${n(Yt(p.temp))} `);
  s += `<path d="${tl}" fill="none" stroke="var(--color-neutral-500)" stroke-width="1.6" stroke-dasharray="5 3"/>`;

  // Halvveismerke — når er 50 % av HELE gjæringen gjort (forfermenten medregnet)?
  // Med stor forferment-andel flytter det seg mot venstre; bidrar den over
  // halvparten, ligger halvveis inne i forfermentperioden og merket droppes
  // (kurven der er en modellert modningsbane, ikke et klokkeslett å planlegge mot).
  const halvAndel = ffShare < 0.5 ? (0.5 - ffShare) / (1 - ffShare) : null;
  const halv = halvAndel != null ? pts.find(p => p.dose >= doseMax * halvAndel) : null;
  if (halv) {
    s += `<line x1="${n(X(halv.t))}" y1="${pad.t}" x2="${n(X(halv.t))}" y2="${pad.t + iH}" stroke="var(--color-accent-2-700)" stroke-width="1" stroke-dasharray="2 3"/>`;
    s += `<circle cx="${n(X(halv.t))}" cy="${n(Yd(0.5))}" r="3.4" fill="var(--color-accent-2-700)"/>`;
    const ank = X(halv.t) > pad.l + iW - 14 * tegnB - 12 ? 'end' : 'start', dx = ank === 'end' ? -6 : 6;
    s += `<text x="${n(X(halv.t) + dx)}" y="${n(Yd(0.5) - 6)}" fill="var(--color-accent-2-700)" font-size="${f}" font-weight="700" stroke="var(--flate)" stroke-width="3" paint-order="stroke" text-anchor="${ank}">halvveis ${klAv(halv.t)}</text>`;
  }

  // «Nå»-markør — bare når prosessen er startet OG vi står inne i vinduet
  // (forfermentperioden regnes med: står poolishen, er prosessen i gang).
  const naaT = (Date.now() - startMs) / 3600000;
  if (visNaa && naaT > tMin + 0.02 && naaT < totalT) {
    s += `<line x1="${n(X(naaT))}" y1="${pad.t - 2}" x2="${n(X(naaT))}" y2="${pad.t + iH}" stroke="var(--color-danger)" stroke-width="1.4"/>`;
    s += `<circle cx="${n(X(naaT))}" cy="${pad.t - 2}" r="2.6" fill="var(--color-danger)"/>`;
    s += `<text x="${n(X(naaT))}" y="${pad.t - 7}" fill="var(--color-danger)" font-size="${f}" font-weight="800" text-anchor="middle">nå</text>`;
  }

  // X-akse med klokkeslett — fra prosessens FAKTISKE start (forfermenten om den
  // er med), så aksen viser de samme klokkeslettene som planen over.
  s += `<line x1="${pad.l}" y1="${pad.t + iH}" x2="${pad.l + iW}" y2="${pad.t + iH}" stroke="var(--color-neutral-400)"/>`;
  const steg = [1, 2, 3, 4, 6, 8, 12].find(v => span / v * 48 <= iW) || 24;
  for (let t = tMin; t <= totalT + 0.01; t += steg) {
    s += `<line x1="${n(X(t))}" y1="${pad.t + iH}" x2="${n(X(t))}" y2="${pad.t + iH + 4}" stroke="var(--color-neutral-400)"/>`;
    s += `<text x="${n(X(t))}" y="${pad.t + iH + f + 5}" fill="var(--color-neutral-500)" font-size="${f}" text-anchor="middle">${klAv(t)}</text>`;
  }
  // Aksetitler. «gjæring» og ikke «gjær»: tallet er hvor stor andel av hele
  // planens gjæring som er unnagjort, ikke en mengde gjær og ikke en temperatur.
  s += `<text x="0" y="${n(pad.t - f)}" fill="var(--color-neutral-600)" font-weight="700" font-size="${f}">°C deig</text>`;
  s += `<text x="${W}" y="${n(pad.t - f)}" fill="var(--color-accent-2-700)" font-weight="700" font-size="${f}" text-anchor="end">% gjæring</text>`;

  // Eltemerket tegnes til slutt, så ingen kurve går over teksten.
  if (elt) {
    const tekst = 'Elting ' + klAv(elt.fra) + '–' + klAv(elt.til), b = tekst.length * tegnB + 12;
    const midt = (X(elt.fra) + X(elt.til)) / 2;
    const x = Math.min(Math.max(midt - b / 2, pad.l), pad.l + iW - b);
    s += `<rect x="${n(x)}" y="${pad.t + 2}" width="${n(b)}" height="${n(f + 5)}" rx="${n((f + 5) / 2)}" fill="var(--gull)"/>`;
    s += `<text x="${n(x + b / 2)}" y="${n(pad.t + f + 2.5)}" fill="#111" font-size="${f}" font-weight="800" text-anchor="middle">${tekst}</text>`;
  }

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
  svg.setAttribute('width', '100%');
  if (stor.smal) svg.setAttribute('height', '100%');
  svg.setAttribute('style', 'display:block;overflow:visible');
  svg.innerHTML = s;
  if (!stor.smal) svg._avles = enhetX => {
    const t = Math.min(totalT, Math.max(tMin, tMin + (enhetX - pad.l) / iW * span));
    const steget = (K || []).filter(x => timerFraBulk(x) <= t + 1e-6).pop();
    const p = t >= 0 ? pts.reduce((a, b) => Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a) : null;
    const v = p ? { temp: p.temp, andel: ffShare + (1 - ffShare) * p.dose / doseMax }
      : ffLes && t <= tMin + ffSteg.varighet / 60 ? ffLes(t) : null;
    return { x: X(t), topp: pad.t, bunn: pad.t + iH, hoyre: pad.l + iW, venstre: pad.l,
      yTemp: v ? Yt(v.temp) : null, yAndel: v ? Yd(v.andel) : null,
      linjer: [klAv(t) + (steget ? ' ' + steget.navn : ''), v ? grader(v.temp, 0) + (t < 0 ? ' i forfermenten' : ' i deigen') : null, v ? fmt(v.andel * 100, 0) + ' % gjæring' : null].filter(Boolean) };
  };
  return svg;
}

/* ---------- Grafen i fullskjerm ----------
   Et eget lag over hele appen, tegnet på nytt i skjermens egne mål. På en
   telefon som holdes stående ligger grafen på tvers, så den får hele lengden:
   appen er låst til stående, og snur seg ikke selv når telefonen snus. */
let _graf = null;   // { args, form, tilbake }
const _grafMaaler = typeof ResizeObserver === 'function' ? new ResizeObserver(l => l.forEach(x => x.target._tegn())) : null;
const tegnGrafer = () => document.querySelectorAll('.graf-flate').forEach(e => e._tegn());
function grafMedKnapp(tittel, ...args) {
  const form = S.form;
  const apne = e => {
    e.stopPropagation();   // arket under lukker seg ellers ved trykk
    _graf = { args, form, tilbake: knapp };
    // Eget steg i historikken, så tilbakeknappen lukker grafen og ikke appen.
    try { history.pushState({ skjerm: S.skjerm, graf: true }, ''); } catch (x) {}
    tegnGrafStor();
    byId('grafstor').querySelector('.gs-lukk').focus();
  };
  // Tegnes når bredden er kjent. Høyden er fast, så siden flytter seg ikke.
  const flate = h('div', { class: 'graf-flate', onClick: apne });
  flate._tegn = () => {
    const k = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, W = Math.round(flate.clientWidth / k), H = Math.round(flate.clientHeight / k);
    if (!W || flate._mal === W + 'x' + H) return;
    flate._mal = W + 'x' + H;
    flate.replaceChildren(gjaeringsGraf(...args, { W, H, form, smal: true }));
  };
  if (_grafMaaler) _grafMaaler.observe(flate);
  const knapp = h('button', { class: 'graf-knapp', 'aria-label': 'Vis grafen i fullskjerm', onClick: apne }, ikonSvg('fullskjerm'), 'Fullskjerm');
  return [h('div', { class: 'graf-hode' }, tittel, knapp),
    flate];
}
function lukkGraf() { if (history.state && history.state.graf) history.back(); else fjernGraf(); }
function fjernGraf() {
  const lag = byId('grafstor'); if (lag) lag.remove();
  if (_graf && _graf.tilbake.isConnected) _graf.tilbake.focus();
  _graf = null;
}
function tegnGrafStor() {
  const gml = byId('grafstor'); if (gml) gml.remove();
  if (!_graf) return;
  const [, r, , visNaa] = _graf.args;
  const snudd = innerWidth < 600 && innerHeight > innerWidth;
  const flate = h('div', { class: 'gs-flate' }), lest = h('div', { class: 'gs-lest', 'aria-live': 'polite' });
  const lag = h('div', { class: 'grafstor' + (snudd ? ' snudd' : ''), id: 'grafstor', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Gjæringen over tid i fullskjerm',
    style: snudd ? 'width:' + innerHeight + 'px;height:' + innerWidth + 'px;left:' + innerWidth + 'px' : null },
    h('div', { class: 'gs-topp' }, h('h2', null, 'Gjæringen over tid'), lest,
      h('button', { class: 'gs-lukk', 'aria-label': 'Lukk fullskjerm', onClick: lukkGraf }, '✕')),
    flate, grafLegende(r, visNaa));
  byId('telefon').appendChild(lag);
  const skala = flate.clientWidth > 1000 ? 1.6 : 1.3;
  const mal = { W: Math.round(flate.clientWidth / skala), H: Math.round(flate.clientHeight / skala), form: _graf.form };
  const svg = gjaeringsGraf(..._graf.args, mal);
  /* Avlesningen: strek, punkt på hver kurve og en boks med tallene ved streken. */
  const merke = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  merke.setAttribute('class', 'gs-merke');
  svg.appendChild(merke);
  lest.textContent = window.matchMedia('(hover: hover)').matches ? 'Flytt musa over grafen for å se tallene' : 'Dra fingeren over grafen for å se tallene';
  let sted = null;
  const vis = x => {
    const a = svg._avles(x); sted = a.x;
    const b = Math.max(...a.linjer.map(l => l.length)) * 5.6 + 16, hoyde = a.linjer.length * 14 + 9;
    const bx = a.x + 10 + b > a.hoyre ? a.x - 10 - b : a.x + 10, by = a.topp + 20;
    merke.replaceChildren(); lest.textContent = '';
    const ny = (navn, attr, tekst) => { const e = document.createElementNS(merke.namespaceURI, navn); for (const k in attr) e.setAttribute(k, attr[k]); if (tekst) e.textContent = tekst; merke.appendChild(e); };
    ny('line', { x1: a.x, x2: a.x, y1: a.topp, y2: a.bunn, stroke: 'var(--color-text)', 'stroke-width': 1 });
    if (a.yTemp != null) {
      ny('circle', { cx: a.x, cy: a.yTemp, r: 4, fill: 'var(--color-neutral-600)', stroke: '#fff', 'stroke-width': 1.5 });
      ny('circle', { cx: a.x, cy: a.yAndel, r: 4, fill: 'var(--color-accent-2-500)', stroke: '#fff', 'stroke-width': 1.5 });
    }
    ny('rect', { x: bx, y: by, width: b, height: hoyde, rx: 7, fill: 'var(--flate)', stroke: 'var(--color-neutral-300)' });
    a.linjer.forEach((l, i) => ny('text', { x: bx + 8, y: by + 15 + i * 14, 'font-size': 10.5, 'font-weight': i ? 600 : 800,
      fill: ['var(--color-text)', 'var(--color-neutral-700)', 'var(--color-accent-2-700)'][i] }, l));
  };
  const les = e => {
    const k = flate.getBoundingClientRect();
    vis((snudd ? e.clientY - k.top : e.clientX - k.left) / skala);
  };
  flate.addEventListener('pointerdown', les); flate.addEventListener('pointermove', les);
  _graf.flytt = d => vis((sted == null ? mal.W / 2 : sted) + d * mal.W / 120);
  flate.appendChild(svg);
}
window.addEventListener('resize', () => { if (_graf) tegnGrafStor(); });
function grafLegende(r, visNaa) {
  return h('div', { class: 'graf-legende' },
    legendePrikk('var(--color-accent-2-500)', 'Akkumulert gjæring (høyre)'),
    legendePrikk('var(--color-neutral-500)', 'Deigtemp (venstre)'),
    legendePrikk('var(--color-accent-500)', 'Gjæringsfart'),
    legendePrikk('var(--color-accent-700)', 'Elting'),
    legendePrikk('var(--color-accent-2-700)', 'Halvveis'),
    r.ffPaa ? legendePrikk('var(--color-accent-2-500)', 'Forfermentens del (stiplet)') : null,
    visNaa ? legendePrikk('var(--color-danger)', 'Nå') : null);
}
/* Memoiser plan-forhåndsvisningene (teknisk #7): signaturen utelater melTemp,
   eltMin og maskin fordi de bare påvirker vanntemperaturen — ikke løft, gjær
   eller total tid. Dermed slipper vi 5 gjennomregninger ved hvert trykk på de
   varmebalanse-kontrollene. */
let _planMemo = { sig: null, data: {} };
function planForhaandsvis(tpId, ferdigMs) {
  // `heveplan` er UTE av signaturen: forhåndsvisningen regner alltid med
  // planens egne trinn, fordi det er dem klikket gir.
  const sig = JSON.stringify([S.brotype, S.grov, S.hyd, S.ff, S.ffType, S.tillegg, S.antall, S.vekt,
    // Rom og kjøleskap MÅ være med: de flytter hvert eneste trinns miljø, og uten
    // dem viste forhåndsvisningen tallene fra før man skrudde på temperaturen.
    S.startTemp, S.saltPct, S.lokk, S.fulltKjol, S.stekeProfil, S.autolyseMin, S.ffTemp, S.ffTimer,
    S.romTemp, S.kjolskapTemp, ferdigMs]);
  if (_planMemo.sig !== sig) _planMemo = { sig, data: {} };
  if (!_planMemo.data[tpId]) {
    const st = Object.assign({}, S, { tid: tpId, heveplan: null });
    const prov = regn(st);
    const pK = kjede(st, prov, ferdigMs);
    _planMemo.data[tpId] = { prov, pK };
  }
  return _planMemo.data[tpId];
}
function klHM(ms) { return new Date(ms).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' }); }
/* <input type="time">-verdien for et tidsstempel, og veien tilbake: nytt
   stempel med samme DATO som det gamle, bare klokkeslettet byttet. Datoen
   beholdes med vilje — man korrigerer «krysset av 14:30, var ferdig 14:10»,
   ikke hvilken dag baket skjedde. */
function tilKlokkeVerdi(ms) { const d = new Date(ms), p = n => String(n).padStart(2, '0'); return p(d.getHours()) + ':' + p(d.getMinutes()); }
function medKlokkeslett(ms, hhmm) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm || '');
  if (!m) return null;
  const d = new Date(ms); d.setHours(+m[1], +m[2], 0, 0);
  return d.getTime();
}
/* Lokal tid på formen datetime-local krever: YYYY-MM-DDTHH:MM (uten sekunder). */
function tilDatoLokal(ms) {
  const d = new Date(ms), p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
}
/* Dato og klokkeslett som TO kontroller: <input type="date"> pluss en <select>
   med kvarters oppløsning. Ett datetime-local-felt ga i praksis fritekst-følelse
   på telefon; date-feltet og select-en åpner hver sitt NATIVE hjul, som er det
   som faktisk fungerer med melete fingre. Kvarter er finmasket nok for en
   bakeplan, og står klokka utenfor kvartersnettet (f.eks. satt av «Start nå»),
   beholdes den eksakte tiden som eget valg øverst til man velger noe annet. */
function datoTidVelger(ms, onSet, aria) {
  const p = n => String(n).padStart(2, '0');
  const d = new Date(ms);
  const naa = p(d.getHours()) + ':' + p(d.getMinutes());
  const tider = [];
  if (d.getMinutes() % 15 !== 0) tider.push(naa);
  for (let m = 0; m < 24 * 60; m += 15) tider.push(p(Math.floor(m / 60)) + ':' + p(m % 60));
  return h('div', { style: 'display:flex;gap:8px' },
    // width:auto i style: .dato-inp har width:100 % i CSS-en, og i en flex-rad
    // ville to 100 %-bredder lagt seg utenfor kortet. Style-attributtet vinner.
    h('input', { type: 'date', class: 'dato-inp', style: 'flex:1.3;min-width:0;width:auto', 'aria-label': aria + ' — dato',
      value: tilDatoLokal(ms).slice(0, 10),
      onchange: e => {
        const [y, mn, dg] = String(e.target.value).split('-').map(Number);
        if (!y || !mn || !dg) return;
        const ny = new Date(ms); ny.setFullYear(y, mn - 1, dg); onSet(ny.getTime());
      } }),
    h('select', { class: 'dato-inp', style: 'flex:1;min-width:0;width:auto', 'aria-label': aria + ' — klokkeslett',
      onchange: e => {
        const [t, m] = String(e.target.value).split(':').map(Number);
        if (!isFinite(t) || !isFinite(m)) return;
        const ny = new Date(ms); ny.setHours(t, m, 0, 0); onSet(ny.getTime());
      } },
      ...tider.map(t => h('option', { value: t, selected: t === naa ? 'selected' : null }, t))));
}
/* Full dato med ukedag — baken går over døgnskiller, så «17:00» alene sier ikke
   hvilken dag. «fredag 31. juli, 17:00». */
function klDato(ms) {
  const dag = new Date(ms).toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' });
  return dag.charAt(0).toUpperCase() + dag.slice(1) + ', kl. ' + klHM(ms);
}
function ukedagKort(ms) { return new Date(ms).toLocaleDateString('nb-NO', { weekday: 'short' }).replace(/\.$/, ''); }
/* Ukedagen skrevet ut («Lørdag»), og datoen kort («1. aug.») — de står i hver
   sin kolonne i start/ferdig-oppsummeringen, så de må være hver sin verdi og
   ikke én ferdig sammensatt setning. */
function ukedagLang(ms) {
  const d = new Date(ms).toLocaleDateString('nb-NO', { weekday: 'long' });
  return d.charAt(0).toUpperCase() + d.slice(1);
}
function datoKort(ms) {
  return new Date(ms).toLocaleDateString('nb-NO', { day: 'numeric', month: 'short' });
}
/* Dato på en loggpost, skrevet så man ser NÅR PÅ ÅRET det var — «14. februar
   2026», ikke «14.2.2026». Poenget med datoen i loggen er å kunne kjenne igjen
   årstiden: melet, romtemperaturen og kjøkkenet er ikke det samme i februar som
   i august, og det forklarer ofte hvorfor et bak oppførte seg som det gjorde.

   `laget` er tidsstempelet i ms. Eldre poster har bare `dato` som tekst, og da
   vises den som den er — bedre enn å gjette. */
function loggDato(b) {
  const ms = lagetMs(b);
  if (ms > 0) {
    const d = new Date(ms);
    const naa = new Date();
    const dager = Math.floor((naa - d) / 86400000);
    const full = d.toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' });
    if (dager <= 0) return 'i dag';
    if (dager === 1) return 'i går';
    if (dager < 7) return 'for ' + dager + ' dager siden';
    return full;
  }
  return (b && b.dato) || '';
}
/* Antall døgnskiller mellom to tidspunkt (0 = samme dag). */
function dagSpenn(startMs, sluttMs) {
  const a = new Date(startMs); a.setHours(0, 0, 0, 0);
  const b = new Date(sluttMs); b.setHours(0, 0, 0, 0);
  return Math.round((b.getTime() - a.getTime()) / 86400000);
}
function flyttFerdig(min) {
  const base = S.ferdigMs != null ? S.ferdigMs : standardFerdig();
  // I vindu-modus flyttes hele vinduet (både start og ferdig), så baken beholder
  // lengden sin — du skyver bare når den skjer. Ellers flyttes bare ferdig.
  if (S.tidModus === 'vindu' && S.vinduStart != null) {
    settVindu(S.vinduStart + min * 60000, base + min * 60000);
    return;
  }
  S.ferdigMs = base + min * 60000; oppdater();
}

/* ============================================================
   4 · PROSESS
   ============================================================ */
/* Timer bundet til TOPPLINJA: alltid synlig, på alle skjermer, så lenge en
   timer går. Ringer en timer, blir stripa en rød alarm med «Skru av». Ellers
   viser den nærmeste nedtellingen, og et trykk tar deg til prosess-steget. */
function tegnTopplinjeTimer() {
  const timere = (S.timere || []).slice().sort((a, b) => a.slutt - b.slutt);
  if (!timere.length) return null;
  const now = Date.now();
  const ringer = timere.filter(t => now >= t.slutt && !t.kvittert);
  const gaaTil = t => { S.skjerm = 'prosess'; if (t.stegId) { S.aktivStegId = t.stegId; S.aktivSteg = 0; } oppdater(); };
  if (ringer.length) {
    const t = ringer[0];
    return h('div', { class: 'topp-timer alarm' },
      h('button', { class: 'topp-timer-hoved', onClick: () => gaaTil(t) },
        h('span', { class: 'topp-timer-ikon', 'aria-hidden': 'true' }, '⏰'),
        h('span', { class: 'topp-timer-navn' }, t.navn + (ringer.length > 1 ? '  +' + (ringer.length - 1) : ''))),
      h('button', { class: 'topp-timer-av', onClick: () => avbrytTimer(t.id) }, 'Skru av'));
  }
  const t = timere[0];
  return h('div', { class: 'topp-timer' },
    h('button', { class: 'topp-timer-hoved', onClick: () => gaaTil(t) },
      h('span', { class: 'topp-timer-ikon', 'aria-hidden': 'true' }, '⏰'),
      h('span', { class: 'topp-timer-navn' }, t.navn),
      h('span', { class: 'topp-timer-tid', 'data-timer': t.id }, timerTekst(t.slutt - now)),
      timere.length > 1 ? h('span', { class: 'topp-timer-flere' }, '+' + (timere.length - 1)) : null));
}

/* Timer-panelet: pågående baketimere med levende nedtelling. Ligger øverst på
   prosess-skjermen så «hvor lenge igjen» er ett blikk unna. */
function tegnTimerpanel() {
  const now = Date.now();
  /* STABIL rekkefølge (slik de ble startet), IKKE sortert på gjenstående tid.
     Sorterte man på tid, hoppet radene om plass i det du justerte: trykket du
     +5 til én timer passerte en annen, byttet radene stå, og neste trykk på
     samme skjermplass traff plutselig en ANNEN timer — «man flytter på flere
     timere samtidig». Fast rekkefølge holder raden (og +5/−5) på sin egen timer. */
  const timere = (S.timere || []).slice();
  if (!timere.length) return null;
  const boks = h('div', { class: 'timer-panel' },
    h('div', { class: 'seksjonstittel', style: 'margin:2px 2px 6px' }, timere.length > 1 ? timere.length + ' timere' : 'Timer'),
    ...timere.map(t => {
      const ferdig = t.slutt <= now;
      return h('div', { class: 'timerrad' + (ferdig ? ' ferdig' : '') },
        h('div', { style: 'flex:1;min-width:0' },
          h('div', { class: 'timer-navn' }, t.navn),
          h('div', { class: 'timer-tid', 'data-timer': t.id }, ferdig ? 'ferdig' : timerTekst(t.slutt - now))),
        ferdig ? null : h('button', { class: 'timer-juster', 'aria-label': 'Fem minutter mindre', onClick: () => justerTimer(t.id, -5) }, '−5'),
        ferdig ? null : h('button', { class: 'timer-juster', 'aria-label': 'Fem minutter mer', onClick: () => justerTimer(t.id, 5) }, '+5'),
        h('button', { class: 'timer-avbryt', 'aria-label': ferdig ? 'Fjern timer' : 'Avbryt timer', onClick: () => avbrytTimer(t.id) }, '×'));
    }));
  // Ærlig om hva som skal til for at det faktisk ringer på telefonen.
  if (varslingStottes() && Notification.permission === 'default') {
    boks.appendChild(h('button', { class: 'btn btn-primary', style: 'width:100%;margin-top:8px;font-size:.82rem',
      onClick: async () => { await beOmVarsling(); (S.timere || []).forEach(planleggVarsel); await meldInnVarsel(); oppdater(); } },
      '🔔 Slå på varsling — så ringer det på telefonen'));
  } else if (varslingStottes() && Notification.permission === 'denied') {
    boks.appendChild(h('div', { class: 'timer-hint' },
      'Varsling er avslått for denne siden — timeren teller ned her, men ringer ikke. Slå den på igjen i nettleserens innstillinger.'));
  } else if (varslingStottes() && Notification.permission === 'granted' && !planlagteVarslerStottes() && !(varselEnhet() || {}).token) {
    // Bare en telefon som er meldt inn hos varseltjenesten, ringer når den er låst
    // (se «Varsel på låst telefon»). Ellers må skjermen holdes på til timeren er ute.
    boks.appendChild(h('div', { class: 'timer-hint' },
      'Telefonen holder skjermen på mens en timer går, så alarmen ringer. Låser du telefonen selv, kan varselet utebli. La appen ligge åpen, eller legg planen i kalenderen nederst på Prosess.'));
  }
  return boks;
}

function aktivtSteg(K) {
  const i = K.findIndex(x => x.id === S.aktivStegId);
  return i >= 0 ? i : Math.min(Math.max(0, S.aktivSteg || 0), K.length - 1);
}
function settAktivtSteg(K, j) {
  const n = Math.min(Math.max(0, j), K.length - 1);
  S.aktivSteg = n; S.aktivStegId = K[n] ? K[n].id : null; oppdater();
}
/* ---------- Tidslinja (PC) ----------
   Øverst over hele bredden på alle skjermene: dagen, om det er natt, morgen, dag
   eller kveld, og stegene under. Aksen er strukket: hvert steg har en minste
   bredde så navnet kan leses, og resten av plassen fordeles etter varighet.
   Dagene og døgndelene tegnes på samme akse, så de står alltid riktig mot stegene. */
const DOEGN = [[0, 'natt', 'Natt'], [6, 'morgen', 'Morgen'], [10, 'dag', 'Dag'], [18, 'kveld', 'Kveld'], [24]];
function tidsakse(K) {
  const n = K.length, t = K.map(s => s.tid.getTime());
  t.push(t[n - 1] + Math.max(K[n - 1].varighet || 0, 60) * 60000);
  const hel = t[n] - t[0];
  // Plassen til tidspunktet: `m` minstebredder pluss andelen `f` av resten.
  const sted = ms => {
    const x = Math.min(Math.max(ms, t[0]), t[n]);
    let i = 0; while (i < n - 1 && x >= t[i + 1]) i++;
    const d = t[i + 1] - t[i], f = (x - t[0]) / hel;
    return { m: i + (d > 0 ? (x - t[i]) / d : 0) - f * n, f };
  };
  const css = p => 'calc(' + p.m.toFixed(4) + ' * var(--tl-min) + ' + (p.f * 100).toFixed(4) + '%)';
  return { fra: t[0], til: t[n], venstre: ms => css(sted(ms)), felt: (a, b) => { const p = sted(a), q = sted(b); return 'left:' + css(p) + ';width:' + css({ m: q.m - p.m, f: q.f - p.f }); } };
}
function tegnTidslinje(K) {
  const akse = _tlAkse = tidsakse(K), i = aktivtSteg(K), dager = [], deler = [];
  const idag = new Date(); idag.setHours(0, 0, 0, 0);
  for (const d = new Date(akse.fra); d.setHours(0, 0, 0, 0) < akse.til; d.setDate(d.getDate() + 1)) {
    const kl = t => { const x = new Date(d); x.setHours(t); return x.getTime(); };
    const legg = (liste, fra, til, ...e) => { const a = Math.max(fra, akse.fra), b = Math.min(til, akse.til); if (b > a) liste.push([a, b, ...e]); };
    const avstand = Math.round((d - idag) / 864e5);
    legg(dager, kl(0), kl(24), (avstand === 0 ? 'I dag, ' : avstand === 1 ? 'I morgen, ' : '') + d.toLocaleDateString('nb-NO', { weekday: 'long' }), d.toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' }));
    DOEGN.slice(0, 4).forEach(([t, id, navn], j) => legg(deler, kl(t), kl(DOEGN[j + 1][0]), id, navn));
  }
  return h('div', { class: 'tl-akse', style: '--tl-antall:' + K.length },
    h('div', { class: 'tl-dager' }, ...dager.map(([a, b, ukedag, dato]) => h('div', { class: 'tl-dag', style: akse.felt(a, b) },
      h('span', null, h('b', null, ukedag.charAt(0).toUpperCase() + ukedag.slice(1)), h('span', { class: 'tl-dato' }, dato))))),
    h('div', { class: 'tl-deler' }, ...deler.map(([a, b, id, navn]) => h('div', { class: 'tl-del ' + id, title: navn, style: akse.felt(a, b) },
      h('span', null, ikonSvg(id), h('span', { class: 'tl-delnavn' }, navn))))),
    h('ol', { class: 'tl-steg' }, ...K.map((s, j) => {
      const gjort = stegGjort(s.id), kv = stegKv(s.id);
      return h('li', { class: (gjort ? 'gjort' : '') + (j === i ? ' paa' : ''), style: akse.felt(s.tid.getTime(), j < K.length - 1 ? K[j + 1].tid.getTime() : akse.til) },
        h('button', { 'aria-current': j === i ? 'step' : null, title: s.navn + ', ' + klokke(s.tid) + (kv && kv.notat ? '. ' + kv.notat : ''),
          onClick: () => { if (S.skjerm !== 'prosess') bytt('prosess'); settAktivtSteg(K, j); } },
          h('span', { class: 'tl-topp' }, hake('steg:' + s.id, gjort, String(j + 1)), h('span', { class: 'tl-kl' }, klHM(s.tid.getTime()))),
          h('span', { class: 'tl-navn' }, s.navn)));
    })),
    h('div', { class: 'tl-naa', 'aria-hidden': 'true' }, h('span', null, 'Nå')));
}
function settTidslinje(akse) {
  let e = byId('tidslinje');
  if (!akse) { if (e) e.remove(); return; }
  const ny = !e, foer = e ? e.scrollLeft : 0;
  if (ny) { e = h('section', { id: 'tidslinje', 'aria-label': 'Tidslinje for bakingen' }); byId('telefon').insertBefore(e, byId('topp')); }
  const valgt = e.dataset.valgt || '';
  e.replaceChildren(akse); e.scrollLeft = foer;
  flyttNaa();
  const a = akse.querySelector('.tl-steg .paa');
  e.dataset.valgt = S.aktivStegId || '';
  if (a && (ny || valgt !== e.dataset.valgt)) e.scrollLeft = a.offsetLeft - e.clientWidth / 2 + a.clientWidth / 2;
}
/* Streken for klokka nå. Skjult når planen ikke har begynt eller er over. */
let _tlAkse = null;
function flyttNaa() {
  const m = document.querySelector('.tl-naa'); if (!m || !_tlAkse) return;
  const t = Date.now(); m.hidden = t < _tlAkse.fra || t > _tlAkse.til;
  m.style.left = _tlAkse.venstre(t);
}
setInterval(flyttNaa, 30000);
function tegnProsess(r, K) {
  const wrap = h('div');
  const tp = tegnTimerpanel();
  if (tp) wrap.appendChild(tp);
  /* «Dette må være i huset» er steg null: å oppdage at melet ikke rekker etter
     at forfermenten står, hjelper ingen. Den lå som et sammenklappet kort
     NEDERST — altså etter alt man skulle gjort med varene.

     Den ligger med vilje UTENFOR `kjede()`: kjeden eier de tidsatte stegene, og
     et steg uten varighet der ville forskjøvet klokkeslettene i alt som leser
     den (Tid, grafen, totaltiden). */
  const handleliste = tegnHandleliste(r);
  if (handleliste) wrap.appendChild(handleliste);
  /* Aktivt steg identifiseres på ID, ikke posisjon.
     Slår man på autolyse eller et frøtillegg, settes et nytt steg inn FORAN i
     kjeden, og den lagrede indeksen pekte plutselig på et helt annet steg. */
  const i = aktivtSteg(K);
  const settSteg = j => settAktivtSteg(K, j);
  /* Grønn hake kommer fra KVITTERINGEN, ikke fra hvor du står i lista: et steg
     er gjort når du har fullført (eller hoppet over) det med knapp — å bla seg
     forbi teller ikke (Bjørn 01.08). */
  // På PC står alle stegene på tidslinja (tegnTidslinje), så prikkene og lista utgår.
  if (!erPC.matches) wrap.appendChild(h('div', { style: 'display:flex;align-items:center;gap:10px;margin-bottom:12px' },
    h('div', { class: 'framdrift', style: 'flex:1;margin:0' }, ...K.map((s, j) =>
      h('div', { class: 'prikk' + (stegGjort(s.id) ? ' gjort' : j === i ? ' naa' : '') }))),
    h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);white-space:nowrap;font-variant-numeric:tabular-nums' }, 'steg ' + (i + 1) + ' av ' + K.length)));

  wrap.appendChild(stegKort(K[i], 'I GANG', { harFlere: i < K.length - 1 }));

  wrap.appendChild(h('div', { style: 'display:flex;gap:8px;margin:6px 0 14px' },
    h('button', { class: 'btn', style: 'flex:1', disabled: i === 0 ? '' : null, onClick: () => settSteg(i - 1) }, '‹ Forrige'),
    h('button', { class: 'btn' + (stegGjort(K[i].id) ? ' btn-primary' : ''), style: 'flex:1', disabled: i === K.length - 1 ? '' : null, onClick: () => settSteg(i + 1) }, 'Neste ›')));

  nySpalte(wrap);
  if (!erPC.matches) wrap.appendChild(h('div', { class: 'seksjonstittel' }, 'Hele prosessen · totalt ' + fmt(K.totalT, 1) + ' t'));
  if (!erPC.matches) K.forEach((s, j) => {
    const gjort = stegGjort(s.id);
    const kvI = stegKv(s.id);
    wrap.appendChild(h('button', { class: 'valgkort' + (j === i ? ' paa' : ''), style: 'min-height:48px;margin-bottom:6px', onClick: () => settSteg(j) },
      hake('steg:' + s.id, gjort, String(j + 1)),
      h('span', { style: 'flex:1;min-width:0;font-size:.86rem;font-weight:600' }, s.navn,
        kvI && kvI.notat ? h('span', { style: 'display:block;font-size:.76rem;font-weight:400;color:var(--color-neutral-600);overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, '💬 ' + kvI.notat) : null),
      h('span', { style: 'font-size:.76rem;color:var(--color-neutral-600);font-variant-numeric:tabular-nums' }, klokke(s.tid))));
  });

  const paaminnelse = tegnPaaminnelse(K);
  if (paaminnelse) wrap.appendChild(paaminnelse);

  /* SISTE STEG: loggfør baket. Prosessen ender der brødet gjør det — med at
     du skriver ned hva som skjedde, mens du står med det. Nummeret følger
     lista over (K.length + 1) selv om steget ikke er en del av `kjede()`. */
  wrap.appendChild(h('div', { class: 'seksjonstittel', style: 'margin-top:18px' },
    'Steg ' + (K.length + 1) + ' · når brødet er ute av ovnen'));
  wrap.appendChild(loggSkjema(r));

  // Diskré vei tilbake til handlelista når den er kvittert bort — den skal ikke
  // stå over stegene, men den skal fortsatt være å finne.
  if (S.handlelisteOk) {
    wrap.appendChild(h('button', { class: 'btn-ghost', style: 'margin-top:14px',
      onClick: () => { S.handlelisteOk = false; oppdater(); } }, 'Vis handlelista igjen'));
  }

  return wrap;
}
function tegnHandleliste(r) {
  // Kvittert bort? Da forsvinner den helt fra toppen — den lå bare i veien over
  // stegene. En diskré vei tilbake ligger nederst på prosess-skjermen.
  if (S.handlelisteOk) return null;
  const d = h('div', { class: 'kort', style: 'padding:0;margin-bottom:12px' });
  d.appendChild(h('div', { style: 'padding:14px 16px 0' },
    h('div', { class: 'kort-num' }, 'Før du starter · dette må være i huset'),
    h('div', { class: 'hjelpetekst', style: 'margin-top:4px' },
      'Sjekk at du har alt før du setter i gang — det er for sent å oppdage at melet ikke rekker når deigen står.')));
  const kropp = h('div', { style: 'padding:0 16px 14px' });
  const seksjon = (tittel, rader) => {
    if (!rader.length) return;
    kropp.appendChild(h('div', { class: 'felt-label', style: 'margin-top:10px;font-weight:800' }, tittel));
    rader.forEach(([k, v]) => kropp.appendChild(h('div', { class: 'tallrad' }, h('span', null, k), h('b', null, v))));
  };
  seksjon('Mel', r.mel.map(m => [m.navn, veiG(m.gram)]));
  seksjon('Væske og gjær', [['Vann', veiG(r.vannTotal)], ['Salt', veiG(r.salt)], ['Tørrgjær', veiG(r.gjaerTotal)]]);
  seksjon('Frø og korn', r.fro.filter(f => f.gram > 0).map(f => [f.navn, veiG(f.gram)]));
  const smakRader = [];
  if (r.honning > 0.1) smakRader.push(['Honning', veiG(r.honning)]);
  if (r.olje > 0.1) smakRader.push(['Olje', veiG(r.olje)]);
  if (r.malt > 0.01) smakRader.push(['Malt', veiG(r.malt)]);
  seksjon('Smak', smakRader);
  const u = (typeof UTSTYR !== 'undefined') && UTSTYR.find(x => x.id === S.utstyr);
  const vektNavn = vektTrinnNaa() >= 1 ? 'hele gram' : '0,1 g';
  const utstyrRader = [['Stekeutstyr', u ? u.navn : '—']];
  // Hevekurv er bare relevant når brukeren faktisk velger form (bygg-ruta),
  // ikke for presets som skjuler form/kurv (teknisk #6).
  if (r.bt.rute !== 'preset') utstyrRader.push(['Hevekurv', (FORMER.find(f => f.id === S.form) || {}).navn || '—']);
  utstyrRader.push(['Vekt', 'som viser ' + vektNavn]);
  seksjon('Utstyr', utstyrRader);
  kropp.appendChild(h('button', { class: 'btn btn-primary btn-full', style: 'margin-top:14px',
    onClick: () => { S.handlelisteOk = true; oppdater(); } }, 'Jeg har alt — start prosessen'));
  d.appendChild(kropp);
  return d;
}
/* ---------- MÅLEKRUKKA — heveindikatoren ----------
   Kjernen i appens filosofi: klokka styrer rekkefølgen, men DEIGEN bestemmer.
   Står det 4 t bulk og krukka har nådd hevemålet etter 3, er den ferdig. Blir
   klokka og krukka uenige, har krukka rett.

   Metoden: ta en liten, RETT-SIDET beholder (et lite glass, en målekrukke), legg
   i en klump deig, trykk flat og merk av startnivået — eller merk av nivået på
   selve deigen i en rett bøtte. Når nivået har steget måltallet, er den klar.

   Verktøyet gjør to ting: viser målet visuelt som en krukke, og regner om
   startnivået DITT (ml, cm, hva du enn leser av) til nivået du baker ut på — så
   du slipper hoderegning ved benken. `steg.maalRise` er måltallet i prosent. */
function tegnKrukke(steg) {
  const lo = steg.maalRise, hi = steg.maalRise * 1.2;      // båndet, som «Mål stigning»
  const loF = lo / 100, hiF = hi / 100;
  const snittF = (loF + hiF) / 2;
  // Visuell krukke: start ligger på en fast andel, målet stiger derfra.
  const startFrac = 0.40;
  const maalFrac = Math.min(0.94, startFrac * (1 + snittF));

  const jug = h('div', { class: 'krukke-jug' },
    h('div', { class: 'krukke-deig', style: 'height:' + (startFrac * 100).toFixed(0) + '%' }),
    h('div', { class: 'krukke-startlinje', style: 'bottom:' + (startFrac * 100).toFixed(0) + '%' }),
    h('div', { class: 'krukke-maallinje', style: 'bottom:' + (maalFrac * 100).toFixed(0) + '%' },
      h('span', { class: 'krukke-maal-tag' }, 'bak ut')));

  // Kalkulator: startnivå → utbaknivå, i brukerens egen enhet.
  const utEl = h('div', { class: 'krukke-ut' });
  const settUt = v => {
    if (v > 0) {
      utEl.replaceChildren(
        h('span', null, 'Bak ut når krukka når '),
        h('b', null, fmt(v * (1 + loF), 0) + '–' + fmt(v * (1 + hiF), 0)),
        h('span', { style: 'color:var(--color-neutral-600)' }, ' (fra ' + fmt(v, 0) + ')'));
    } else {
      utEl.replaceChildren(h('span', { style: 'color:var(--color-neutral-600)' },
        'Skriv startnivået du merker av, så regner jeg ut hvor høyt det skal stige.'));
    }
  };
  const inn = h('input', {
    // Full bredde: .gramfelt er 5,2 em, og der ble selv plassholderen «f.eks.
    // 500» kuttet — raden har hele kortbredden å ta av (Bjørn 01.08).
    class: 'gramfelt', type: 'number', inputmode: 'numeric', min: 0, step: 10,
    style: 'flex:1;width:auto;min-width:0;text-align:left',
    value: S.krukkeStart != null ? S.krukkeStart : '', placeholder: 'f.eks. 500',
    'aria-label': 'Startnivå i målekrukka',
    onchange: e => {
      const raw = String(e.target.value).replace(',', '.').trim();
      const v = parseFloat(raw);
      S.krukkeStart = (raw === '' || !isFinite(v) || v < 0) ? null : v;
      // Oppdater bare tallet, ikke hele skjermen — så fokus ikke rykker vekk.
      settUt(S.krukkeStart || 0);
    }
  });
  settUt(S.krukkeStart || 0);

  const hode = h('div', { class: 'krukke-hode' },
    h('span', { class: 'krukke-ikon', 'aria-hidden': 'true' }, '🫙'),
    h('div', null,
      h('div', { class: 'krukke-tittel' }, 'Målekrukka avgjør'),
      h('div', { class: 'krukke-under' }, 'Deigen skal vokse ', h('b', null, steg.maalRiseTxt))));

  const nullstill = S.krukkeStart != null
    ? h('button', { class: 'm-fjern', 'aria-label': 'Nullstill startnivå',
        onClick: () => { S.krukkeStart = null; oppdater(); } }, '×')
    : null;

  const hoyre = h('div', { class: 'krukke-hoyre' },
    h('div', { class: 'krukke-metode' },
      'Legg en klump deig i et rett-sidet glass, trykk flat og merk av nivået — eller merk av på selve deigen i en rett bøtte.'),
    h('div', { class: 'felt-label', style: 'margin-top:10px' }, 'Startnivå (ml, cm — din enhet)'),
    h('div', { style: 'display:flex;align-items:center;gap:8px' }, inn, nullstill),
    utEl);

  return h('div', { class: 'krukke-kort' },
    hode,
    h('div', { class: 'krukke-rad' }, jug, hoyre),
    h('div', { class: 'krukke-note' },
      'Klokka styrer rekkefølgen, men deigen bestemmer. Har krukka nådd målet før klokka, er den likevel ferdig — og blir de uenige, har krukka rett.'));
}

/* ---------- Kvittering per steg ----------
   Hvert steg eier sin egen kvittering (Bjørn 01.08): ingrediensene hakes av,
   steget fullføres (eller hoppes over) med knapp, og først da får det grønn
   hake — tid alene gjør ikke et steg «gjort». Kvitteringene bor i `stegKvitt`
   (data, synkes), nullstilles av nyBakst/bakPaaNytt, og notatene følger med
   inn i loggposten når baket lagres. */
function stegKv(id) { return (S.stegKvitt && S.stegKvitt[id]) || null; }
function settKv(id, endr) {
  const gml = stegKv(id) || { ing: {}, ok: null, hoppet: false, notat: '', avvikOk: false };
  S.stegKvitt = Object.assign({}, S.stegKvitt, { [id]: Object.assign({}, gml, endr) });
  oppdater();
}
function stegGjort(id) { const kv = stegKv(id); return !!(kv && (kv.ok || kv.hoppet)); }
/* Avvik mot planen i minutter: + = ferdig ETTER planlagt slutt, − = før.
   Regnes av kvitteringstidspunktet, så tallet står i ro etterpå. */
function stegAvvikMin(steg) {
  const kv = stegKv(steg.id);
  if (!kv || !kv.ok) return 0;
  return Math.round((kv.ok - (steg.tid.getTime() + steg.varighet * 60000)) / 60000);
}

function stegKort(steg, status, ctx) {
  const kropp = h('div', { class: 'kropp' });
  if (steg.hoved) {
    kropp.appendChild(h('div', { style: 'display:flex;align-items:flex-end;gap:12px' },
      h('div', { style: 'flex:1;min-width:0' },
        h('div', { class: 'hovedtall' }, steg.hoved),
        steg.hovedNote ? h('div', { class: 'hovednote' }, steg.hovedNote) : null),
      steg.sideV ? h('div', { style: 'text-align:right' },
        h('div', { style: 'font-size:.76rem;font-weight:800;letter-spacing:.06em;color:var(--color-neutral-600);text-transform:uppercase' }, steg.sideK || ''),
        h('div', { style: 'font-size:1.15rem;font-weight:800;font-variant-numeric:tabular-nums' }, steg.sideV)) : null));
  }
  /* Ingrediens-sjekklista — bare på det AKTIVE steget (status satt). Hver rad
     er en avkryssbar knapp; «tall»-radene under er referanse, dette er
     handlingene. Avhukingen huskes i stegKvitt. */
  const kv = stegKv(steg.id);
  if (status && steg.ingredienser && steg.ingredienser.length) {
    const liste = h('div', { class: 'sjekkliste' },
      h('div', { class: 'felt-label', style: 'font-weight:800;margin-bottom:4px' }, 'Ingredienser i dette steget — huk av'));
    steg.ingredienser.forEach(([navn, mengde]) => {
      const paa = !!(kv && kv.ing && kv.ing[navn]);
      liste.appendChild(h('button', { class: 'sjekkrad' + (paa ? ' paa' : ''),
        'aria-pressed': paa ? 'true' : 'false',
        onClick: () => settKv(steg.id, { ing: Object.assign({}, (kv && kv.ing) || {}, { [navn]: !paa }) }) },
        hake('ing:' + steg.id + ':' + navn, paa),
        h('span', { style: 'flex:1;min-width:0;text-align:left' }, navn),
        h('span', { style: 'font-weight:800;font-variant-numeric:tabular-nums' }, mengde)));
    });
    kropp.appendChild(liste);
  }
  if (steg.tall && steg.tall.length) kropp.appendChild(h('div', { style: 'margin-top:8px' }, ...steg.tall.map(([k, v]) => h('div', { class: 'tallrad' }, h('span', null, k), h('b', null, v)))));
  if (steg.gjor) kropp.appendChild(h('div', { class: 'instruks' }, h('span', { class: 'lab' }, 'Slik gjør du'), steg.gjor));
  if (steg.sjekk) kropp.appendChild(h('div', { class: 'instruks sjekk' }, h('span', { class: 'lab' }, 'Sjekk'), steg.sjekk));
  // Målekrukka: bare på gjæringstrinn der man faktisk kan følge stigningen, og
  // bare på det AKTIVE steget (status satt) — ikke i hele-prosessen-lista.
  if (steg.krukke && steg.maalRise && status) kropp.appendChild(tegnKrukke(steg));
  // Timer for det aktive steget: setter en nedtelling på stegets varighet, som
  // ringer på telefonen når det er tid å sjekke. Ikke på forvarmingen (den
  // overlapper), og ikke der en timer alt er satt for steget.
  // `ingenTimer`: steg som er en HANDLING (snitt og sett inn) har ingenting å
  // telle ned — en timer der er støy (Bjørn 02.08).
  if (status && steg.varighet >= 1 && steg.id !== 'ovn' && !steg.ingenTimer) {
    const alt = (S.timere || []).some(t => t.stegId === steg.id);
    /* Timeren teller den KONKRETE ventingen i steget (steg.timerMin — f.eks.
       benkehvilen på 15 min i formingen), ikke stegets totale varighet med
       veiing og håndarbeid rundt (Bjørn 02.08). Uten eget timer-mål er hele
       varigheten ventingen (heving, autolyse, steking), og da brukes den. */
    const tMin = steg.timerMin != null ? steg.timerMin : Math.round(steg.varighet);
    const navn = steg.timerNavn ? steg.timerNavn
               : steg.id === 'stek' ? 'Brødet er ferdig — sjekk kjernetemperaturen'
               : steg.id === 'kjol' ? 'Brødet er avkjølt — nå kan du skjære'
               : (steg.krukke ? 'Sjekk deigen: ' : '') + steg.navn;
    kropp.appendChild(h('div', { style: 'margin-top:12px' },
      alt
        ? h('div', { class: 'timer-satt' }, '⏰ Timer i gang — se øverst på skjermen')
        : h('button', { class: 'btn timer-start', style: 'width:100%',
            onClick: () => startTimer(navn, tMin, steg.id) },
            '⏰ Sett timer på ' + fmtTimer(tMin / 60) +
            (steg.timerMin != null && Math.round(steg.varighet) !== steg.timerMin ? ' — ' + navn.split(' — ')[0].toLowerCase() : ''))));
  }
  /* Kvittering: fullfør (grønn hake) eller hopp over. Fullføring før/etter
     planlagt slutt utløser tilbudet om å FLYTTE resten av planen tilsvarende —
     eksempelet fra virkeligheten: bulken trengte 3 timer, ikke 4, og da skal
     resten av kjeden rykke fram i stedet for å lyve om klokkeslettene. Flyttingen
     gjøres ved å justere ferdig-ankeret (kjeden regnes bakover fra det), så alle
     gjenstående steg følger med. Kommentarfeltet lagres per steg og følger med
     inn i loggposten — det er slik appen skal lære av bakene. */
  if (status) {
    const gjort = stegGjort(steg.id);
    const kvitt = h('div', { style: 'margin-top:12px' });
    if (!gjort) {
      const alleIng = steg.ingredienser && steg.ingredienser.length
        ? Object.fromEntries(steg.ingredienser.map(([navn]) => [navn, true])) : null;
      kvitt.appendChild(h('div', { style: 'display:flex;gap:8px' },
        h('button', { class: 'btn' + (S.handlelisteOk ? ' btn-primary' : ''), style: 'flex:1.4', onClick: () => {
          settKv(steg.id, Object.assign({ ok: Date.now() }, alleIng ? { ing: alleIng } : {}));
        } }, alleIng ? '✓ Alt i — fullfør steget' : '✓ Fullfør steget'),
        h('button', { class: 'btn', style: 'flex:1', onClick: () => settKv(steg.id, { hoppet: true }) }, 'Hopp over')));
    } else {
      const avvik = stegAvvikMin(steg);
      /* Klokkeslettet er REDIGERBART: man krysser gjerne av lenge etter at
         steget faktisk var ferdig («deigen kom i kjøleskapet 21:40, jeg tok
         telefonen 23:15»), og da lyver både avviket og loggen. Datoen står —
         det er klokkeslettet man korrigerer. `avvikOk` nullstilles så
         flytt-planen-tilbudet kan komme opp igjen med det riktige avviket. */
      kvitt.appendChild(h('div', { style: 'display:flex;align-items:center;gap:8px' },
        h('span', { class: 'pille', style: 'background:var(--color-accent-2-100);color:var(--color-accent-2-700)' },
          kv && kv.hoppet && !kv.ok ? 'HOPPET OVER' : '✓ FULLFØRT'),
        kv && kv.ok ? h('input', { type: 'time', class: 'steg-tid', value: tilKlokkeVerdi(kv.ok),
          'aria-label': 'Når ble ' + steg.navn + ' fullført',
          onchange: e => { const ny = medKlokkeslett(kv.ok, e.target.value); if (ny != null) settKv(steg.id, { ok: ny, avvikOk: false }); } }) : null,
        h('button', { class: 'btn-ghost', style: 'margin-left:auto;font-size:.76rem',
          onClick: () => settKv(steg.id, { ok: null, hoppet: false, avvikOk: false }) }, 'Angre')));
      // Plan-korrigeringen: vis når avviket er reelt (>20 min), ikke avfeid, og
      // det finnes gjenstående steg å flytte.
      if (kv && kv.ok && !kv.avvikOk && Math.abs(avvik) > 20 && steg.id !== 'kjol' && ctx && ctx.harFlere) {
        const foer = avvik < 0;
        kvitt.appendChild(h('div', { class: 'varsel', style: 'margin-top:8px' },
          h('b', null, 'Du ble ferdig ' + fmtTimer(Math.abs(avvik) / 60) + (foer ? ' FØR' : ' ETTER') + ' planen. '),
          'Skal resten av planen flyttes tilsvarende, så klokkeslettene stemmer igjen?',
          h('div', { style: 'display:flex;gap:8px;margin-top:8px' },
            h('button', { class: 'btn btn-primary', style: 'flex:1.4;font-size:.8rem', onClick: () => {
              S.ferdigMs = (S.ferdigMs != null ? S.ferdigMs : standardFerdig()) + avvik * 60000;
              if (S.tidModus === 'vindu') S.tidModus = 'ferdig';   // vinduet er historie når man justerer underveis
              oppdater();
            } }, 'Flytt planen ' + fmtTimer(Math.abs(avvik) / 60) + (foer ? ' fram' : ' bak')),
            h('button', { class: 'btn', style: 'flex:1;font-size:.8rem', onClick: () => settKv(steg.id, { avvikOk: true }) }, 'Behold planen'))));
      }
    }
    /* Kommentar til steget — lagres i loggen sammen med baket. EKSPLISITT
       Lagre-knapp, ikke blur: på mobil er blur usynlig og upålitelig, og man
       skal SE at kommentaren kom inn (Bjørn 02.08). Lagret kommentar vises som
       tekst med Rediger-knapp. */
    const harNotat = !!(kv && kv.notat);
    const redigerer = S.stegNotatRediger === steg.id;
    if (harNotat && !redigerer) {
      kvitt.appendChild(h('div', { class: 'steg-notat-vis' }, '💬 ' + kv.notat));
      kvitt.appendChild(h('button', { class: 'btn-ghost', style: 'font-size:.78rem;margin-top:2px',
        onClick: () => { S.stegNotatRediger = steg.id; oppdater(); } }, 'Rediger kommentar'));
    } else {
      const felt = h('textarea', { class: 'steg-notat autovoks', rows: 2,
        placeholder: 'Kommentar til steget — hva skjedde? (lagres i loggen)',
        'aria-label': 'Kommentar til steget ' + steg.navn,
        oninput: e => voksFelt(e.target)
      }, (kv && kv.notat) || '');
      kvitt.appendChild(felt);
      kvitt.appendChild(h('div', { style: 'display:flex;gap:8px;margin-top:6px' },
        h('button', { class: 'btn', style: 'flex:1.4;font-size:.8rem', onClick: () => {
          S.stegNotatRediger = null;
          settKv(steg.id, { notat: felt.value.trim() });
        } }, harNotat ? 'Lagre endringen' : 'Lagre kommentar'),
        redigerer ? h('button', { class: 'btn-ghost', style: 'flex:1;font-size:.8rem',
          onClick: () => { S.stegNotatRediger = null; oppdater(); } }, 'Avbryt') : null));
    }
    kropp.appendChild(kvitt);
  }
  const gjortNaa = stegGjort(steg.id);
  const pilleBg = status === 'I GANG'
    ? (gjortNaa ? 'background:var(--color-accent-2-500);color:var(--pa-ok)' : 'background:var(--color-accent-2-100);color:var(--color-accent-2-700)')
    : 'background:var(--color-neutral-200);color:var(--color-neutral-700)';
  return h('div', { class: 'stegkort ' + (steg.tone || 'noytral') },
    h('div', { style: 'display:flex;align-items:center;padding:14px 16px 2px' },
      status ? h('span', { class: 'pille', style: pilleBg }, gjortNaa && status === 'I GANG' ? '✓ GJORT' : status) : null,
      h('span', { style: 'margin-left:auto;font-size:.76rem;color:var(--color-neutral-600);font-variant-numeric:tabular-nums' }, klokke(steg.tid) + ' · ' + fmtTimer(steg.varighet / 60))),
    h('div', { style: 'font-family:var(--font-heading);font-weight:800;font-size:1.3rem;line-height:1.15;padding:2px 16px 6px' }, steg.navn),
    kropp);
}

/* ============================================================
   5 · LOGG
   ============================================================ */
/* ---------- Loggskjemaet ----------
   Bor på PROSESS, som siste steg — det er der man er når brødet kommer ut av
   ovnen, og «loggfør baket» er den siste handlingen i baket, ikke et oppslag
   man går til (Bjørn 02.08: «det blir bedre oppsett»). Logg-skjermen er da
   ren historikk. Utenfor `kjede()` av samme grunn som handlelista er det: et
   steg uten varighet der ville forskjøvet klokkeslettene i alt som leser
   kjeden (Tid, grafen, totaltiden). */
function loggSkjema(r) {
  const form = h('div', { class: 'kort' },
    h('div', { class: 'kort-num' }, 'Loggfør dette baket'),
    h('div', { class: 'hjelpetekst', style: 'margin-top:6px' }, 'Forskjellen mellom en god og en fantastisk gjærbaker er en loggbok, ikke en surdeig. Endre én variabel per bak.'),
    h('input', { class: 'sok', style: 'margin-top:10px', placeholder: 'Navn — f.eks. Halvgrovt med svedjerug', value: S.lgNavn,
      // onblur lagrer: drepes fanen midt i et mange-timers bak (vanlig på
      // mobil), skal ikke navnet være borte (ux-review 01.08).
      oninput: e => { S.lgNavn = e.target.value; }, onblur: () => lagre() }),
    h('div', { style: 'display:flex;align-items:center;gap:12px;margin-top:4px' },
      h('div', { class: 'felt-label', style: 'flex:1' }, 'Karakter'),
      h('div', { class: 'stepper', style: 'width:170px' },
        h('button', { onClick: () => { S.lgKar = Math.max(1, S.lgKar - 1); oppdater(); }, 'aria-label': 'Lavere karakter' }, '−'),
        h('input', { type: 'text', inputmode: 'numeric', 'aria-label': 'Karakter fra 1 til 10', value: String(S.lgKar), onblur: e => { const v = parseInt(e.target.value); if (!isNaN(v)) S.lgKar = Math.min(10, Math.max(1, v)); oppdater(); } }),
        h('button', { onClick: () => { S.lgKar = Math.min(10, S.lgKar + 1); oppdater(); }, 'aria-label': 'Høyere karakter' }, '+'))),
    hevValg(S.lgHev, v => { S.lgHev = v; oppdater(); }));
  /* Lås oppskriften til DETTE baket. Deigen står og hever i timevis, og appen
     brukes gjerne i mellomtiden — til å prøve «hva om 80 % hydrering?» eller
     planlegge neste bak. Uten låsen lagret loggposten oppskriften slik appen
     TILFELDIGVIS sto ved lagring, ikke slik brødet ble bakt (Bjørn 02.08).
     Låsen fryser avtrykket og måletallene nå; «Lagre baket» bruker dem. */
  if (S.lgLaas) {
    form.appendChild(h('div', { class: 'info-boks', style: 'margin-top:10px' },
      h('div', { style: 'font-weight:800;font-size:.82rem' }, '✓ Oppskriften er låst til dette baket — kl. ' + klHM(S.lgLaas.nar)),
      h('div', { class: 'hjelpetekst', style: 'margin-top:2px' },
        'Endringer du gjør i appen nå påvirker ikke loggposten: den lagres med oppskriften slik den var da du låste.'),
      h('button', { class: 'btn-ghost', style: 'font-size:.78rem;margin-top:4px',
        onClick: () => { S.lgLaas = null; oppdater(); } }, 'Lås opp — følg appen igjen')));
  } else {
    form.appendChild(h('button', { class: 'btn btn-full', style: 'margin-top:10px;font-size:.82rem', onClick: () => {
      S.lgLaas = { nar: Date.now(), grov: fmt(r.brodskala.pct, 0), hyd: fmt(r.hyd * 100, 0),
        loft: r.loft.loft, dose: fmt(r.doseProfil.dose, 2), oppskrift: oppskriftAvtrykk() };
      oppdater();
    } }, 'Lås oppskriften til dette baket'));
    form.appendChild(h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:4px;line-height:1.45' },
      'Skal du justere noe i appen mens baket pågår, lås oppskriften her først — da logges brødet slik det faktisk ble bakt, ikke slik appen står ved lagring.'));
  }
  form.appendChild(tegnLoggBrod());
  form.appendChild(tegnBildeVelger());
  // Lagres automatisk med baket
  const auto = h('div', { class: 'info-boks', style: 'margin-top:12px' },
    h('div', { style: 'font-size:.76rem;font-weight:800;letter-spacing:.06em;color:var(--color-neutral-600);text-transform:uppercase;margin-bottom:6px' }, 'Lagres automatisk med baket'));
  [['Gjæringsdose', fmt(r.doseProfil.dose, 2)],
   ['Hydrering (effektiv)', fmt(r.hyd * 100, 0) + ' % (' + fmt(r.effektivHydrering * 100, 1) + ' %)'],
   ['Grovhet', fmt(r.brodskala.pct, 0) + ' % · ' + r.brodskala.kort.toLowerCase()],
   ['Tørrgjær', fmt(r.gjaerTorr, 3) + ' % = ' + veiG(r.gjaerTotal)],
   ['Deigtemp ut av maskin', grader(S.startTemp || 24, 1)],
   ['Løftindeks', r.loft.loft + ' / 100']
  ].forEach(([k, v]) => auto.appendChild(h('div', { class: 'tallrad' }, h('span', null, k), h('b', null, v))));
  form.appendChild(auto);
  form.appendChild(h('button', { class: 'btn btn-full' + (stegGjort('stek') ? ' btn-primary' : ''), style: 'margin-top:12px', onClick: () => lagreBak(r) }, 'Lagre baket'));
  /* Standardbrødet: oppskriften appen åpner på når det ikke ligger noe påbegynt
     der fra før. Samme avtrykk som loggposten bruker, så de kan ikke drifte. */
  const erStandard = S.standardBrod && JSON.stringify(S.standardBrod) === JSON.stringify(oppskriftAvtrykk());
  form.appendChild(h('button', { class: 'btn btn-full', style: 'margin-top:8px;font-size:.82rem',
    onClick: () => { S.standardBrod = erStandard ? null : oppskriftAvtrykk(); oppdater(); } },
    erStandard ? '✓ Dette er standardbrødet ditt — trykk for å fjerne' : 'Lagre dette som standardbrød'));
  form.appendChild(h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:6px;line-height:1.45' },
    S.standardBrod
      ? 'Appen åpner på dette brødet når du starter på nytt uten noe påbegynt.'
      : 'Da åpner appen på dette brødet neste gang du starter uten noe påbegynt fra før.'));
  return form;
}

function tegnLogg(r) {
  const wrap = h('div');
  /* Skjemaet ligger på Prosess nå. Veien dit skal likevel være åpenbar herfra
     — den som står i Logg og leter etter «hvor loggfører jeg?» skal finne
     svaret, ikke lete gjennom fanene. */
  wrap.appendChild(h('button', { class: 'valgkort', style: 'margin-bottom:12px', onClick: () => bytt('prosess') },
    h('span', { style: 'flex:1' },
      h('span', { class: 'tittel', style: 'font-size:.95rem' }, 'Loggfør baket du holder på med'),
      h('span', { class: 'undertittel' }, 'Skjemaet er siste steg i Prosess — der du er når brødet kommer ut av ovnen.')),
    h('span', { class: 'rad-pil' }, '›')));

  if (!S.loggListe.length) {
    wrap.appendChild(h('div', { class: 'tomkort', style: 'margin-top:12px' },
      h('div', { class: 'hjelpetekst' }, 'Ingen bak logget ennå. Lagre det første når brødet er ute av ovnen — så kan du alltid hente oppskriften tilbake med «Bak dette på nytt».')));
  } else {
    wrap.appendChild(h('div', { class: 'seksjonstittel' }, 'Tidligere bakeøkter'));
    // Nyeste først, men med den EKTE indeksen i behold — reverse() på en kopi
    // ville gitt feil rad ved rediger/slett.
    for (let i = S.loggListe.length - 1; i >= 0; i--) {
      if (i === Math.floor(S.loggListe.length / 2) - 1) nySpalte(wrap);
      wrap.appendChild(loggPost(S.loggListe[i], i));
    }
  }
  // NB: tegnUtenKonto() returnerer null når man er utlogget eller bøtta er tom,
  // og appendChild(null) kaster. h() tåler null-barn; appendChild gjør det ikke.
  const slettet = tegnSlettede();
  if (slettet) wrap.appendChild(slettet);
  const utenKonto = tegnUtenKonto();
  if (utenKonto) wrap.appendChild(utenKonto);
  return wrap;
}
/* ---------- Per brød: stekemetode og kommentar ----------
   Ett bak er ofte FLERE brød stekt ulikt — fire emner der ett får klokka, ett
   står i glasset og to steker åpent — og da er «én metode per bak» ikke en
   ærlig logg (Bjørn 02.08). Radene følger antallet i oppskriften. Metode ''
   betyr «som oppsettet» og løses til gjeldende stekeprofil idet baket lagres,
   så loggposten sier hva som faktisk ble gjort, ikke en peker som kan drifte. */
function stekeMetodeNavn(id) {
  const p = (typeof BAKE_PROFILES !== 'undefined') && BAKE_PROFILES.find(x => x.id === id);
  return p ? p.navn : (id || '—');
}
function settLgBrod(i, felt, verdi) {
  const rader = (S.lgBrod || []).slice();
  while (rader.length <= i) rader.push({ metode: '', kommentar: '', bilder: [] });
  rader[i] = Object.assign({}, rader[i], { [felt]: verdi });
  S.lgBrod = rader;
}
/* Miniatyrrad for ETT brøds bilder: fjern-kryss på hver, + så lenge det er
   plass. Gjenbrukes av skjemaet og redigeringen — de skal se og oppføre seg
   likt, ellers lærer man UI-et to ganger. Maks 4 per brød (var 2 — «skorpe og
   krumme» holdt ikke: skorpe, bunn, krumme OG smøreprøven er et helt vanlig
   bak, Bjørn 02.08). Kvotevernet i skalerBilde() er den egentlige grensa;
   helhetsbildene av baket har sin egen velger med plass til 3. */
const MAKS_BRODBILDER = 4;
function brodBildeRad(nr, bilder, leggTil, fjern) {
  /* To veier inn, ikke én: 📷 med `capture` går RETT i kameraet (brødet står
     nystekt på benken — det er dét man vil), + åpner galleriet for bilder som
     alt er tatt. Uten capture landet man i filvelgeren og måtte lete seg fram
     til kameraet derfra (Bjørn 02.08). På PC ignoreres capture og begge åpner
     filvelgeren — ufarlig. */
  const inpKam = h('input', { type: 'file', accept: 'image/*', capture: 'environment', style: 'display:none',
    'aria-label': 'Ta bilde til brød ' + nr,
    onchange: e => skalerBilde(e.target.files && e.target.files[0], d => leggTil(nyttBilde(d))) });
  const inpVelg = h('input', { type: 'file', accept: 'image/*', style: 'display:none',
    'aria-label': 'Velg bilde til brød ' + nr,
    onchange: e => skalerBilde(e.target.files && e.target.files[0], d => leggTil(nyttBilde(d))) });
  const rad = h('div', { class: 'logg-bilder', style: 'margin-top:6px' });
  bilder.forEach((b, k) => rad.appendChild(h('div', { style: 'position:relative' },
    h('img', { src: bildeSrc(b), alt: 'Bilde ' + (k + 1) + ' av brød ' + nr, class: 'brod-mini' }),
    h('button', { class: 'bilde-fjern', 'data-hold': 'rund', 'aria-label': 'Fjern bilde ' + (k + 1) + ' av brød ' + nr,
      onClick: () => { slettSkyBilde(b); fjern(k); } }, '×'))));
  if (bilder.length < MAKS_BRODBILDER) {
    rad.appendChild(h('button', { class: 'brod-mini-ny',
      'aria-label': 'Ta bilde av brød ' + nr, onClick: () => inpKam.click() }, kameraIkon(20)));
    rad.appendChild(h('button', { class: 'brod-mini-ny',
      'aria-label': 'Legg til bilde av brød ' + nr, onClick: () => inpVelg.click() }, '+'));
  }
  rad.appendChild(inpKam); rad.appendChild(inpVelg);
  return rad;
}
function tegnLoggBrod() {
  const antall = Math.max(1, S.antall || 1);
  const boks = h('div', { style: 'margin-top:10px' },
    h('div', { class: 'felt-label' }, 'Brød for brød'),
    h('div', { class: 'hjelpetekst', style: 'margin-top:2px' },
      'Stekes brødene ulikt, velg metode og noter hva du gjorde per brød. Legg gjerne ved bilde av hvert brød. Radene følger antallet i oppskriften (' + antall + ').'));
  for (let i = 0; i < antall; i++) {
    const rad = (S.lgBrod || [])[i] || { metode: '', kommentar: '', bilder: [] };
    boks.appendChild(h('div', { class: 'felt-label', style: 'margin-top:8px' }, 'Brød ' + (i + 1)));
    boks.appendChild(h('select', { class: 'sok', 'aria-label': 'Stekemetode for brød ' + (i + 1),
      onchange: e => { settLgBrod(i, 'metode', e.target.value); oppdater(); } },
      h('option', { value: '', selected: !rad.metode ? 'selected' : null },
        'Som oppsettet — ' + stekeMetodeNavn(S.stekeProfil)),
      ...(typeof BAKE_PROFILES !== 'undefined' ? BAKE_PROFILES : []).map(p =>
        h('option', { value: p.id, selected: rad.metode === p.id ? 'selected' : null }, p.navn))));
    /* Textarea, ikke input: en kommentar på tre setninger skal bryte til nye
       linjer og vokse, ikke scrolles fram sidelengs. Innholdet står som
       tekstBARN — `value` som attributt gjør ingenting på en textarea, og
       feltet ville stått tomt etter neste render. */
    boks.appendChild(h('textarea', { class: 'sok autovoks', rows: 1, style: 'margin-top:6px',
      placeholder: 'Kommentar — f.eks. glasset av etter 18 min',
      'aria-label': 'Kommentar til brød ' + (i + 1),
      // onblur lagrer, av samme grunn som navnefeltet: drepes fanen midt i
      // et mange-timers bak, skal ikke notatet være borte.
      oninput: e => { settLgBrod(i, 'kommentar', e.target.value); voksFelt(e.target); },
      onblur: () => lagre() }, rad.kommentar || ''));
    /* Bildene leses fra S i det bildet er ferdig skalert, ikke fra closure-
       `rad`: skaleringen er asynkron, og i mellomtiden kan andre felt på raden
       ha endret seg. `lagre()` med én gang — bildet tas gjerne timer før baket
       lagres, og skal ikke være borte om fanen drepes. */
    boks.appendChild(brodBildeRad(i + 1, rad.bilder || [],
      data => { settLgBrod(i, 'bilder', (((S.lgBrod || [])[i] || {}).bilder || []).concat([data])); lagre(); oppdater(); },
      k => { settLgBrod(i, 'bilder', ((((S.lgBrod || [])[i] || {}).bilder) || []).filter((_, m) => m !== k)); oppdater(); }));
  }
  return boks;
}

/* Feltene som SKAL til for å bake det samme igjen. Bevisst en hviteliste og
   ikke «hele S minus litt»: visningstilstand, logg, favoritter og kontoting har
   ingenting i en oppskrift å gjøre, og en svarteliste ville sluppet gjennom
   hvert nytt felt som legges til senere. */
const OPPSKRIFT_FELT = ['brotype', 'grov', 'hyd', 'tid', 'ff', 'ffType', 'ffTemp', 'ffRomTemp', 'ffRomTid', 'ffTimer', 'ffKjol',
  'tillegg', 'antall', 'vekt', 'startTemp', 'melTemp', 'maskin', 'eltMin', 'romTemp', 'kjolskapTemp',
  'stekeProfil', 'stekeProfilManuell', 'lokk', 'fulltKjol', 'form', 'utstyr', 'pyrexIOvn',
  'saltPct', 'heveplan', 'melOverstyr', 'okDeig', 'froVannPaaToppen', 'vinduStart'];
function oppskriftAvtrykk() {
  const o = {};
  OPPSKRIFT_FELT.forEach(k => { if (S[k] !== undefined) o[k] = S[k]; });
  try { return JSON.parse(JSON.stringify(o)); } catch (e) { return null; }
}
/* ---------- Loggen lærer appen kjøkkenet ----------
   Hevemodellen er kalibrert på ett kjøkken. Et annet kjøkken har en annen
   gjær, et annet rom og et annet termometer, og det ene bakeren faktisk SER er
   om brødet ble under- eller overhevet. Svaret blir et tilbud, aldri en stille
   endring: appen foreslår 10 % mer eller mindre gjær, og bakeren sier ja. */
const HEVING = {
  under: { navn: 'Underhevet', tegn: 'tett krumme, sprekker i siden', f: 1.1 },
  passe: { navn: 'Passe hevet', tegn: 'jevn krumme, fint løft', f: 1 },
  over: { navn: 'Overhevet', tegn: 'flatt brød, falt sammen', f: 0.9 }
};
function hevValg(verdi, sett) {
  return h('div', { style: 'margin-top:12px' },
    h('div', { class: 'felt-label' }, 'Hvordan var hevingen?'),
    h('div', { class: 'hev-valg', role: 'group', 'aria-label': 'Hvordan var hevingen?' },
      ...Object.keys(HEVING).map(k => h('button', { class: verdi === k ? 'paa' : '',
        'aria-pressed': verdi === k ? 'true' : 'false', onClick: () => sett(verdi === k ? null : k) },
        h('b', null, HEVING[k].navn), h('span', null, HEVING[k].tegn)))));
}
function hevTilbud(b) {
  const v = HEVING[b.hev];
  if (!v || v.f === 1 || b.hevSvart) return null;
  // Bare det nyeste baket gir råd, og bare så lenge gjæren står der den sto da
  // det ble bakt: et eldre svar gjelder en justering som ikke finnes lenger.
  const nyest = S.loggListe.reduce((a, x) => (x.laget || 0) > (a.laget || 0) ? x : a, b);
  if (nyest.id !== b.id) return null;
  const fra = gjaerJusterTrygg(S.gjaerJuster);
  if (Math.abs(gjaerJusterTrygg(b.hevJuster) - fra) > 0.001) return null;
  const til = Math.round(gjaerJusterTrygg(fra * v.f) * 100) / 100;
  if (til === fra) return h('div', { class: 'info-boks', style: 'margin-top:8px;font-size:.84rem;line-height:1.45' },
    'Gjæren er alt justert så langt appen går. Mål romtemperaturen og deigtemperaturen: er de noe annet enn det som står på Tid, er det der feilen ligger.');
  const svar = juster => {
    if (juster) S.gjaerJuster = til;
    S.loggListe = S.loggListe.map(x => x.id === b.id ? Object.assign({}, x, { hevSvart: true, endret: Date.now() }) : x);
    oppdater();
  };
  return h('div', { class: 'info-boks', style: 'margin-top:8px' },
    h('div', { style: 'font-size:.84rem;line-height:1.45' }, h('b', null, v.navn + '. '),
      'Vil du bruke ' + (v.f > 1 ? 'litt mer' : 'litt mindre') + ' gjær fra nå av? Sjekk først at romtemperaturen på Tid stemmer med termometeret.'),
    h('div', { style: 'display:flex;gap:8px;margin-top:8px' },
      h('button', { class: 'btn btn-primary', style: 'flex:1', onClick: () => svar(true) }, (v.f > 1 ? '10 % mer' : '10 % mindre') + ' gjær'),
      h('button', { class: 'btn', style: 'flex:1', onClick: () => svar(false) }, 'La den stå')));
}
function lagreBak(r) {
  const naa = Date.now();
  /* Stegnotatene og avvikene fra prosess-skjermen følger med inn i posten —
     «bulken trengte 3 t, ikke 4» skal kunne leses ut igjen senere og gjøre
     neste bak (og appen) bedre (Bjørn 01.08). Navnene hentes fra kjeden slik
     den så ut da baket ble lagret. */
  const K = kjede(S, r, S.ferdigMs != null ? S.ferdigMs : standardFerdig());
  const stegNotater = K.map(s => {
    const kv = stegKv(s.id);
    if (!kv || (!kv.notat && !kv.hoppet && !(kv.ok && Math.abs(stegAvvikMin(s)) > 20))) return null;
    return {
      steg: s.navn,
      notat: kv.notat || '',
      hoppet: !!kv.hoppet && !kv.ok,
      avvikMin: kv.ok ? stegAvvikMin(s) : null,
      // Selve klokkeslettet, ikke bare avviket: «bulken var ferdig 14:32» er
      // det man faktisk slår opp når neste bak skal planlegges.
      ...(kv.ok ? { ferdig: kv.ok } : {})
    };
  }).filter(Boolean);
  /* Låst oppskrift vinner over appens nå-tilstand: låsen ble satt fordi appen
     skulle få lov til å endre seg uten at loggen ble med (Bjørn 02.08). */
  const laas = (S.lgLaas && S.lgLaas.oppskrift) ? S.lgLaas : null;
  const stdProfil = laas ? (laas.oppskrift.stekeProfil || S.stekeProfil) : S.stekeProfil;
  /* Brød-radene: '' løses til gjeldende stekeprofil NÅ, så posten står på egne
     bein. Lagres bare når radene faktisk sier noe — en kommentar, et bilde
     eller en metode som avviker fra oppsettet — ellers er de bare støy i
     loggen. Tomt bilder-felt utelates av samme grunn. */
  const brodRader = [];
  const brodAntall = Math.max(1, (laas ? laas.oppskrift.antall : S.antall) || 1);
  for (let i = 0; i < brodAntall; i++) {
    const rad = (S.lgBrod || [])[i] || {};
    const bilder = (rad.bilder || []).slice();
    brodRader.push({ metode: rad.metode || stdProfil, kommentar: (rad.kommentar || '').trim(),
      ...(bilder.length ? { bilder } : {}) });
  }
  const brodVerdt = brodRader.some(x => x.kommentar || (x.bilder && x.bilder.length) || x.metode !== stdProfil);
  S.loggListe = S.loggListe.concat([{
    id: 'b' + naa,
    laget: naa, endret: naa,
    // Hvem baket dette. `null` = loggført uten konto, og de postene hører til
    // ENHETEN, ikke til den første som måtte logge inn på den etterpå.
    konto: naaKonto(),
    navn: S.lgNavn || ('Bak #' + (S.loggListe.length + 1)),
    kar: S.lgKar, ...(S.lgHev ? { hev: S.lgHev, hevJuster: gjaerJusterTrygg(S.gjaerJuster) } : {}), dato: new Date().toLocaleDateString('nb-NO'),
    grov: laas ? laas.grov : fmt(r.brodskala.pct, 0), hyd: laas ? laas.hyd : fmt(r.hyd * 100, 0),
    loft: laas ? laas.loft : r.loft.loft, dose: laas ? laas.dose : fmt(r.doseProfil.dose, 2),
    bilder: (S.lgBilder || []).slice(),
    ...(stegNotater.length ? { stegNotater } : {}),
    ...(brodVerdt ? { brod: brodRader } : {}),
    // Selve oppskriften, ikke bare måletallene — det er dette «Bak dette på
    // nytt» henter tilbake. Poster fra før dette feltet fantes kan ikke
    // gjenskapes, og da vises knappen med vilje ikke.
    oppskrift: laas ? laas.oppskrift : oppskriftAvtrykk()
  }]);
  S.lgNavn = ''; S.lgHev = null; S.lgBilder = []; S.lgBrod = []; S.lgLaas = null;
  S.varselPlan = false;
  S.stegKvitt = {};             // kvitteringene er levert — neste bak starter blankt
  /* Lagret fra Prosess (der skjemaet bor): gå til Logg og VIS posten. Uten
     dette ble man stående på et tomt skjema uten kvittering på at baket
     faktisk kom inn. */
  if (S.skjerm === 'prosess') { bytt('logg'); return; }
  oppdater();
}
/* Bak dette på nytt: legg oppskriften tilbake i tilstanden og gå til Brød.
   Loggen, favorittene, utstyret og maskinen røres ikke — de er dine, ikke
   bakstens (samme skille som `nyBakst()` gjør ved brødtypebytte). */
function bakPaaNytt(b) {
  if (!b || !b.oppskrift) return;
  Object.keys(b.oppskrift).forEach(k => { S[k] = b.oppskrift[k]; });
  S.skjerm = 'brodet';
  S.lgRediger = null; S.lgSlett = null; S.byttBekreft = null;
  S.varselPlan = false;
  S.stegKvitt = {};             // nytt bak, blanke kvitteringer
  oppdater();
}

/* ---------- Én post i bakeloggen: vis, rediger eller bekreft sletting ----------
   `i` er den EKTE indeksen i S.loggListe. Redigering identifiseres likevel på
   `id`, ikke indeks, så en synk fra skyen midt i redigeringen ikke flytter deg
   over på en annen post. */
function loggPost(b, i) {
  if (S.lgSlett === b.id) return loggSlettBekreft(b, i);
  if (S.lgRediger === b.id) return loggRediger(b, i);
  /* Datoen står på EGEN linje, ikke klemt inn ved siden av navn og karakter:
     «14. februar 2026» er for langt til å dele rad med dem på 390 px, og det er
     nettopp den lange formen som gjør at man ser hvilken årstid baket var. */
  const kortEl = h('div', { class: 'kort' },
    h('div', { style: 'display:flex;align-items:baseline;gap:8px' },
      h('span', { style: 'font-family:var(--font-heading);font-weight:800;font-size:1.05rem;flex:1;min-width:0' }, b.navn || 'Uten navn'),
      h('span', { class: 'badge' }, b.kar + ' / 10')),
    h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:3px' }, loggDato(b)),
    h('div', { style: 'font-size:.8rem;color:var(--color-neutral-700);margin-top:4px;font-variant-numeric:tabular-nums' },
      b.grov + ' % grovt · ' + b.hyd + ' % vann · løft ' + b.loft + ' · dose ' + b.dose,
      HEVING[b.hev] ? ' · ' + HEVING[b.hev].navn.toLowerCase() : null));
  const tilbud = hevTilbud(b);
  if (tilbud) kortEl.appendChild(tilbud);
  if (b.notat) kortEl.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:6px' }, b.notat));
  /* Stegnotatene fra prosessen: hva som faktisk skjedde, steg for steg —
     avvik («1 t 0 min før planen»), hoppede steg og kommentarene. Det er
     læringsdataene for neste bak. */
  if (b.stegNotater && b.stegNotater.length) {
    const sn = h('div', { class: 'info-boks', style: 'margin-top:8px' },
      h('div', { style: 'font-size:.76rem;font-weight:800;letter-spacing:.06em;color:var(--color-neutral-600);text-transform:uppercase;margin-bottom:4px' }, 'Fra prosessen'));
    b.stegNotater.forEach(n => sn.appendChild(h('div', { style: 'font-size:.78rem;line-height:1.45;margin-top:4px' },
      h('b', null, n.steg + ': '),
      [n.hoppet ? 'hoppet over' : null,
       n.ferdig ? 'ferdig kl. ' + klHM(n.ferdig) : null,
       (n.avvikMin != null && Math.abs(n.avvikMin) > 20) ? fmtTimer(Math.abs(n.avvikMin) / 60) + (n.avvikMin < 0 ? ' før planen' : ' etter planen') : null,
       n.notat || null].filter(Boolean).join(' — '))));
    kortEl.appendChild(sn);
  }
  /* Brød for brød: fire brød fra samme deig kan være stekt på fire måter, og
     det er nettopp de sammenligningene loggen skal kunne svare på senere.
     Brødets bilder står under sin egen rad, ikke i samlerekka nederst — det er
     koblingen bilde↔brød som er poenget. Indeksen inn i fullskjermviseren
     teller gjennom postBilder(), som legger bakstbildene først. */
  if (b.brod && b.brod.length) {
    const bb = h('div', { class: 'info-boks', style: 'margin-top:8px' },
      h('div', { style: 'font-size:.76rem;font-weight:800;letter-spacing:.06em;color:var(--color-neutral-600);text-transform:uppercase;margin-bottom:4px' }, 'Brød for brød'));
    let visIdx = (b.bilder || []).length;
    b.brod.forEach((rad, j) => {
      bb.appendChild(h('div', { style: 'font-size:.78rem;line-height:1.45;margin-top:4px' },
        h('b', null, 'Brød ' + (j + 1) + ': '),
        [stekeMetodeNavn(rad.metode), rad.kommentar || null].filter(Boolean).join(' — ')));
      if (rad.bilder && rad.bilder.length) {
        const start = visIdx;
        bb.appendChild(h('div', { class: 'logg-bilder', style: 'margin-top:4px' },
          ...rad.bilder.map((bl, k) => h('button', { class: 'logg-bilde liten',
            'aria-label': 'Vis bilde ' + (k + 1) + ' av brød ' + (j + 1) + ' i stort format',
            onClick: () => { S.bildeVis = { id: b.id, i: start + k }; oppdater(); } },
            h('img', { src: bildeSrc(bl), alt: 'Brød ' + (j + 1) + ', bilde ' + (k + 1) })))));
      }
      visIdx += (rad.bilder || []).length;
    });
    kortEl.appendChild(bb);
  }
  if (b.bilder && b.bilder.length) kortEl.appendChild(h('div', { class: 'logg-bilder' },
    ...b.bilder.map((bl, j) => h('button', { class: 'logg-bilde', 'aria-label': 'Vis bilde ' + (j + 1) + ' i stort format',
      onClick: () => { S.bildeVis = { id: b.id, i: j }; oppdater(); } },
      h('img', { src: bildeSrc(bl), alt: 'Bilde ' + (j + 1) + ' av ' + (b.navn || 'baket') })))));
  // «Bak dette på nytt» — hovedveien tilbake til et bak som funket. Erstatter
  // startblokka på Brød-skjermen, som pekte på et forvalg i stedet for på noe
  // Bjørn faktisk hadde bakt.
  if (b.oppskrift) {
    kortEl.appendChild(h('button', { class: 'btn btn-full', style: 'margin-top:10px;font-size:.82rem',
      onClick: () => bakPaaNytt(b) }, '↻ Bak dette på nytt'));
    /* Historikken i tall og kurve: posten bærer hele oppskriften, så
       deigregnskapet og gjæringskurven kan regnes ut på nytt — nøyaktig slik
       de sto da baket ble planlagt. Samme ark som stripa nederst drar opp. */
    kortEl.appendChild(h('button', { class: 'btn btn-full', style: 'margin-top:8px;font-size:.82rem',
      onClick: () => { S.lgRegnskap = b.id; oppdater(); } }, '⌃ Deigregnskap og hevekurve'));
    kortEl.appendChild(delKnapp(b.id, () => b.navn || 'Uten navn', () => b.oppskrift, () => { const f = postBilder(b)[0]; return f ? bildeSrc(f.b) : null; }));
  } else {
    kortEl.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:8px' },
      'Denne posten ble lagret før appen tok vare på selve oppskriften, så den kan ikke hentes tilbake. Nye bak kan.'));
  }
  /* Fullført-vernet: når baket ER ferdig, merkes posten — og da forsvinner
     Rediger og Slett bak en bevisst opplåsing. Poenget er å ikke kunne kødde
     til en ferdig logg ved et uhell når appen brukes videre til neste bak
     (Bjørn 02.08). Låsen er reversibel, men krever et eget, tydelig trykk. */
  const settFullfort = v => {
    S.loggListe = S.loggListe.map(x => x.id === b.id ? Object.assign({}, x, { fullfort: v, endret: Date.now() }) : x);
    S.lgRediger = null; S.lgSlett = null; oppdater();
  };
  if (b.fullfort) {
    kortEl.appendChild(h('div', { style: 'display:flex;align-items:center;gap:8px;margin-top:10px' },
      h('span', { class: 'pille', style: 'background:var(--color-accent-2-100);color:var(--color-accent-2-700)' },
        '✓ FULLFØRT ' + new Date(b.fullfort).toLocaleDateString('nb-NO')),
      h('button', { class: 'btn-ghost', style: 'margin-left:auto;font-size:.76rem',
        onClick: () => settFullfort(null) }, 'Lås opp for å endre')));
  } else {
    kortEl.appendChild(h('button', { class: 'btn btn-full', style: 'margin-top:8px;font-size:.82rem',
      onClick: () => settFullfort(Date.now()) }, '✓ Merk baket som fullført'));
    kortEl.appendChild(h('div', { style: 'display:flex;gap:8px;margin-top:6px' },
      h('button', { class: 'btn-ghost', style: 'font-size:.78rem;padding:4px 0', onClick: () => { S.lgRediger = b.id; S.lgSlett = null; oppdater(); } }, 'Rediger'),
      h('button', { class: 'btn-ghost', style: 'font-size:.78rem;padding:4px 0;margin-left:auto;color:var(--color-danger)', onClick: () => { S.lgSlett = b.id; S.lgRediger = null; oppdater(); } }, 'Slett')));
  }
  return kortEl;
}
function loggSlettBekreft(b, i) {
  // Teller ALLE bildene — også dem som ligger på brød-radene, ikke bare
  // samlerekka. «1 bilde» når det ryker tre hadde vært en løgn i en
  // sletteadvarsel.
  const antBilder = postBilder(b).length;
  return h('div', { class: 'kort' },
    h('div', { style: 'font-weight:800;font-size:.9rem' }, 'Slette «' + (b.navn || 'Uten navn') + '»?'),
    h('div', { class: 'hjelpetekst', style: 'margin-top:4px' },
      'Baket' + (antBilder ? ' og ' + antall(antBilder, 'bilde', 'bilder') : '') + ' blir borte fra loggen på alle enhetene dine. Du kan hente det tilbake under «Nylig slettet» i 30 dager.'),
    h('div', { style: 'display:flex;gap:8px;margin-top:10px' },
      h('button', { class: 'btn btn-fare', 'data-hold': '', style: 'flex:1;font-size:.82rem',
        onClick: () => {
          // Gravsteinen er det som gjør sletting varig: uten den ville posten
          // kommet tilbake neste gang en annen enhet synket sin kopi opp.
          /* Filtrer på ID, ikke indeks. En synk fra en annen enhet kan bytte
             ut hele lista mens bekreftelsesdialogen står åpen, og da peker
             indeksen på en helt annen post enn den man ba om å slette. */
          // Bildefilene ligger til posten tømmes for godt etter 30 dager.
          S.loggSlettet = (S.loggSlettet || []).concat([b.id]);
          S.loggListe = S.loggListe.filter(x => x.id !== b.id);
          S.lgSlett = null; oppdater();
        } }, 'Slett baket'),
      h('button', { class: 'btn', style: 'flex:1;font-size:.82rem', onClick: () => { S.lgSlett = null; oppdater(); } }, 'Avbryt')));
}
/* Redigerbart er det du selv har skrevet: navn, karakter, notat og bilder.
   Tallene under (dose, hydrering, løft) er MÅLT fra baket og skal ikke kunne
   endres i ettertid — da ville loggen sluttet å være et ærlig referansepunkt. */
function loggRediger(b, i) {
  const settFelt = (felt, verdi) => {
    // På ID, av samme grunn som slettingen: indeksen kan ha flyttet seg.
    // `endret` stemples fordi det er den som avgjør hvem som vinner når samme
    // post er redigert på to enheter.
    S.loggListe = S.loggListe.map(x =>
      x.id === b.id ? Object.assign({}, x, { [felt]: verdi, endret: Date.now() }) : x);
  };
  const inpKam = h('input', { type: 'file', accept: 'image/*', capture: 'environment', style: 'display:none',
    'aria-label': 'Ta bilde', onchange: e => leggTilBilde(e.target.files && e.target.files[0], i) });
  const inpFil = h('input', { type: 'file', accept: 'image/*', style: 'display:none',
    'aria-label': 'Velg bilde', onchange: e => leggTilBilde(e.target.files && e.target.files[0], i) });
  const boks = h('div', { class: 'kort', style: 'border-color:var(--color-accent-300);box-shadow:0 0 0 3px var(--color-accent-100)' },
    h('div', { class: 'kort-num' }, 'Redigerer'),
    h('input', { class: 'sok', style: 'margin-top:8px', placeholder: 'Navn', value: b.navn || '', 'data-fokus': 'lgnavn',
      oninput: e => settFelt('navn', e.target.value) }),
    h('div', { style: 'display:flex;align-items:center;gap:12px' },
      h('div', { class: 'felt-label', style: 'flex:1' }, 'Karakter'),
      h('div', { class: 'stepper', style: 'width:170px' },
        h('button', { 'aria-label': 'Lavere karakter', onClick: () => { settFelt('kar', Math.max(1, (b.kar || 1) - 1)); oppdater(); } }, '−'),
        h('input', { type: 'text', inputmode: 'numeric', 'aria-label': 'Karakter', value: String(b.kar),
          onblur: e => { const v = parseInt(e.target.value); if (!isNaN(v)) settFelt('kar', Math.min(10, Math.max(1, v))); oppdater(); } }),
        h('button', { 'aria-label': 'Høyere karakter', onClick: () => { settFelt('kar', Math.min(10, (b.kar || 0) + 1)); oppdater(); } }, '+'))),
    hevValg(b.hev, v => { settFelt('hev', v); settFelt('hevJuster', gjaerJusterTrygg(S.gjaerJuster)); settFelt('hevSvart', false); oppdater(); }),
    h('div', { class: 'felt-label', style: 'margin-top:10px' }, 'Notat — hva lærte du?'),
    /* Innholdet som tekstBARN, ikke `value`-attributt: på en textarea gjør
       attributtet ingenting, og notatet VISTES tomt etter neste render selv
       om det lå trygt i tilstanden (latent til 02.08 — voksefeltene avslørte
       den). Vokser med teksten som de andre kommentarfeltene. */
    h('textarea', { class: 'sok autovoks', rows: 2, 'data-fokus': 'lgnotat',
      placeholder: 'F.eks. for tett krumme, prøv 3 pp mer vann',
      oninput: e => { settFelt('notat', e.target.value); voksFelt(e.target); } }, b.notat || ''));
  /* Brød for brød redigeres i ettertid med vilje: brødene stekes til ulik tid,
     så «glasset av etter 18 min» på brød 3 finnes ofte ikke før timer etter at
     posten ble lagret. Radene leses fra S.loggListe og ikke fra closure-`b` —
     to tastetrykk i hver sin rad ville ellers overskrevet hverandre, siden
     visningen ikke tegnes om for hvert tegn. */
  const brodNaa = () => {
    const post = S.loggListe.find(x => x.id === b.id);
    return ((post && post.brod) || []).map(x => Object.assign({}, x));
  };
  const settBrodRad = (j, felt, verdi) => {
    const rader = brodNaa();
    if (!rader[j]) return;
    rader[j][felt] = verdi;
    settFelt('brod', rader);
  };
  boks.appendChild(h('div', { class: 'felt-label' }, 'Brød for brød — metode og kommentar'));
  (b.brod || []).forEach((rad, j) => {
    boks.appendChild(h('div', { style: 'display:flex;align-items:baseline;gap:8px;margin-top:8px' },
      h('div', { class: 'felt-label', style: 'margin:0;flex:1' }, 'Brød ' + (j + 1)),
      h('button', { class: 'btn-ghost', style: 'font-size:.76rem;padding:2px 0;color:var(--color-danger)',
        'aria-label': 'Fjern brød ' + (j + 1), 'data-hold': '',
        onClick: () => { slettSkyBilde((rad.bilder || []).slice()); settFelt('brod', brodNaa().filter((_, k) => k !== j)); oppdater(); } }, 'Fjern')));
    boks.appendChild(h('select', { class: 'sok', 'aria-label': 'Stekemetode for brød ' + (j + 1),
      onchange: e => { settBrodRad(j, 'metode', e.target.value); oppdater(); } },
      ...(typeof BAKE_PROFILES !== 'undefined' ? BAKE_PROFILES : []).map(p =>
        h('option', { value: p.id, selected: rad.metode === p.id ? 'selected' : null }, p.navn))));
    boks.appendChild(h('textarea', { class: 'sok autovoks', rows: 1, style: 'margin-top:6px',
      placeholder: 'Kommentar — f.eks. glasset av etter 18 min',
      'aria-label': 'Kommentar til brød ' + (j + 1),
      oninput: e => { settBrodRad(j, 'kommentar', e.target.value); voksFelt(e.target); } }, rad.kommentar || ''));
    /* Bilde per brød også i ettertid — krummen ser man først når brødet
       skjæres, gjerne dagen etter at posten ble lagret. Leses via brodNaa()
       når skaleringen er ferdig, av samme grunn som tekstfeltene. */
    boks.appendChild(brodBildeRad(j + 1, rad.bilder || [],
      data => { const rader = brodNaa(); if (!rader[j]) return;
        rader[j].bilder = (rader[j].bilder || []).concat([data]);
        settFelt('brod', rader); oppdater(); },
      k => { const rader = brodNaa(); if (!rader[j]) return;
        rader[j].bilder = (rader[j].bilder || []).filter((_, m) => m !== k);
        settFelt('brod', rader); oppdater(); }));
  });
  boks.appendChild(h('button', { class: 'btn btn-full', style: 'margin-top:8px;font-size:.8rem',
    onClick: () => {
      const rader = brodNaa();
      rader.push({ metode: (b.oppskrift && b.oppskrift.stekeProfil) || S.stekeProfil, kommentar: '' });
      settFelt('brod', rader); oppdater();
    } }, '+ Legg til brød'));
  boks.appendChild(h('div', { class: 'felt-label' }, 'Bilder'));
  const rad = h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:6px' });
  (b.bilder || []).forEach((bl, j) => rad.appendChild(h('div', { style: 'position:relative' },
    h('img', { src: bildeSrc(bl), alt: 'Bilde ' + (j + 1), style: 'width:64px;height:64px;object-fit:cover;border-radius:12px;border:1px solid var(--color-kant);display:block' }),
    h('button', { 'aria-label': 'Fjern bilde ' + (j + 1), class: 'bilde-fjern', 'data-hold': 'rund',
      onClick: () => { slettSkyBilde(bl); settFelt('bilder', (b.bilder || []).filter((_, k) => k !== j)); oppdater(); } }, '×'))));
  if ((b.bilder || []).length < 3) {
    rad.appendChild(h('button', { class: 'bilde-ny', 'aria-label': 'Ta bilde', onClick: () => inpKam.click() }, kameraIkon(22)));
    rad.appendChild(h('button', { class: 'bilde-ny', 'aria-label': 'Legg til bilde', onClick: () => inpFil.click() }, '+'));
  }
  boks.appendChild(rad);
  boks.appendChild(inpKam); boks.appendChild(inpFil);
  boks.appendChild(h('div', { style: 'display:flex;gap:8px;margin-top:12px' },
    h('button', { class: 'btn btn-primary', style: 'flex:1;font-size:.82rem', onClick: () => { S.lgRediger = null; oppdater(); } }, 'Ferdig'),
    h('button', { class: 'btn btn-fare', style: 'flex:0 0 auto;font-size:.82rem', onClick: () => { S.lgSlett = b.id; S.lgRediger = null; oppdater(); } }, 'Slett')));
  boks.appendChild(h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:8px' },
    'Endringene lagres mens du skriver. Måletallene (dose, hydrering, løft) kan ikke endres — de er hentet fra baket slik det faktisk var.'));
  return boks;
}

/* ---------- Historisk deigregnskap fra loggen ----------
   «Hvordan så deigen og hevingen ut den gangen?» Posten bærer hele oppskriften
   og motoren er deterministisk, så regnskapet og gjæringskurven regnes ut på
   nytt fra den — samme ark og samme funksjoner som stripa nederst drar opp,
   ingen kopi som kan drifte. regn/kjede/regnskapInnmat leser alle den globale
   S, så S byttes midlertidig til postens oppskrift; byttet er synkront og
   settes ALLTID tilbake i finally — et unntak underveis skal ikke kunne la
   appen bli stående på en gammel oppskrift.
   `vinduStart` og `ferdigMs` nulles: de peker på klokkeslett i fortiden, og å
   strekke planen mot dem I DAG ville gitt en annen kurve enn den som ble bakt
   etter. Kurven viser forløpet (timer og temperaturer), ikke datidens klokke. */
function tegnLoggRegnskap() {
  const gmlA = byId('loggArk'); if (gmlA) gmlA.remove();
  const gmlT = byId('loggArkTeppe'); if (gmlT) gmlT.remove();
  if (!S.lgRegnskap) return;
  // Arket hører til Logg-skjermen: bytter man skjerm med det åpent, skal det
  // ikke bli liggende over Deig eller Tid — der finnes det ekte regnskapet.
  if (S.skjerm !== 'logg') { S.lgRegnskap = null; return; }
  const b = S.loggListe.find(x => x.id === S.lgRegnskap);
  if (!b || !b.oppskrift) { S.lgRegnskap = null; return; }
  const lukk = () => { S.lgRegnskap = null; oppdater(); };
  let innmat;
  const ekteS = S;
  try {
    S = Object.assign({}, ekteS, b.oppskrift, { ferdigMs: null, tidModus: 'ferdig', vinduStart: null });
    const r2 = regn(S);
    const K2 = kjede(S, r2, standardFerdig());
    innmat = regnskapInnmat(r2, K2);
  } catch (e) {
    innmat = [h('div', { class: 'hjelpetekst' },
      'Fikk ikke regnet ut denne posten — oppskriften ser ut til å mangle noe fra en eldre versjon av appen.')];
  } finally {
    S = ekteS;
  }
  byId('telefon').appendChild(h('div', { class: 'regnskap-bakteppe logg-teppe', id: 'loggArkTeppe', onClick: lukk }));
  byId('telefon').appendChild(h('div', { class: 'regnskap-ark logg-ark', id: 'loggArk', role: 'dialog',
    'aria-label': 'Deigregnskap for ' + (b.navn || 'Uten navn'), onClick: lukk },
    h('div', { class: 'ark-hank' }),
    h('div', { class: 'ark-tittel' }, 'Deigregnskap — ' + (b.navn || 'Uten navn') + ' · ' + loggDato(b)),
    h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin:-2px 0 8px;line-height:1.45' },
      'Regnet ut på nytt fra oppskriften slik den ble lagret. Kurven viser forløpet, ikke klokkeslettene den gangen.'),
    ...innmat));
}

/* ---------- Bildet i stort format ----------
   Ligger inne i #telefon (som klipper alt annet), over bunnmenyen. Trykk hvor
   som helst, Esc eller ✕ lukker; piler bytter bilde når posten har flere. */
/* ALLE bildene på en post, i fast rekkefølge: bakstbildene først, så brødenes
   i radrekkefølge. Viseren, pilene og sletteadvarselen teller gjennom denne
   ene lista — miniatyrenes indekser i loggPost() må følge samme rekkefølge. */
function postBilder(b) {
  const liste = ((b && b.bilder) || []).map(bl => ({ b: bl, brod: null }));
  ((b && b.brod) || []).forEach((rad, j) =>
    ((rad && rad.bilder) || []).forEach(bl => liste.push({ b: bl, brod: j + 1 })));
  return liste;
}
function tegnBildeVis() {
  const gml = byId('bildevis'); if (gml) gml.remove();
  if (!S.bildeVis) return;
  const post = S.loggListe.find(b => b.id === S.bildeVis.id);
  const bilder = post ? postBilder(post) : [];
  if (!bilder.length) { S.bildeVis = null; return; }
  const idx = Math.max(0, Math.min(S.bildeVis.i, bilder.length - 1));
  const bytt = d => { S.bildeVis = { id: S.bildeVis.id, i: (idx + d + bilder.length) % bilder.length }; oppdater(); };
  const stopp = e => e.stopPropagation();
  const merke = bilder[idx].brod ? ' · brød ' + bilder[idx].brod : '';
  const lag = h('div', { class: 'bildevis', id: 'bildevis', role: 'dialog', 'aria-label': 'Bilde i stort format',
    onClick: () => { S.bildeVis = null; oppdater(); } },
    h('img', { src: bildeSrc(bilder[idx].b), alt: (post.navn || 'Baket') + (merke ? ', brød ' + bilder[idx].brod : '') + ', bilde ' + (idx + 1), onClick: stopp }),
    h('button', { class: 'bv-lukk', 'aria-label': 'Lukk' }, '✕'),
    h('div', { class: 'bv-tekst' }, (post.navn || 'Uten navn') + ' · ' + post.dato + merke +
      (bilder.length > 1 ? ' · ' + (idx + 1) + ' av ' + bilder.length : '')),
    bilder.length > 1 ? h('button', { class: 'bv-pil venstre', 'aria-label': 'Forrige bilde',
      onClick: e => { stopp(e); bytt(-1); } }, '‹') : null,
    bilder.length > 1 ? h('button', { class: 'bv-pil hoyre', 'aria-label': 'Neste bilde',
      onClick: e => { stopp(e); bytt(1); } }, '›') : null);
  byId('telefon').appendChild(lag);
}
/* Bilder av baket — designfasen hadde dem i loggen; nå er de tilbake. Skaleres
   ned til maks 1280 px JPEG før lagring. Maks 3 per bak. */
function tegnBildeVelger() {
  const boks = h('div', { style: 'margin-top:12px' });
  boks.appendChild(h('div', { class: 'felt-label' }, 'Bilder av baket'));
  // 📷 rett i kameraet, + i galleriet — samme par som per-brød-radene.
  const inpKam = h('input', { type: 'file', accept: 'image/*', capture: 'environment', style: 'display:none',
    'aria-label': 'Ta bilde', onchange: e => leggTilBilde(e.target.files && e.target.files[0]) });
  const inp = h('input', { type: 'file', accept: 'image/*', style: 'display:none',
    'aria-label': 'Velg bilde', onchange: e => leggTilBilde(e.target.files && e.target.files[0]) });
  const rad = h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;margin-top:6px' });
  (S.lgBilder || []).forEach((b, i) => rad.appendChild(h('div', { style: 'position:relative' },
    h('img', { src: bildeSrc(b), alt: 'Bilde ' + (i + 1), style: 'width:64px;height:64px;object-fit:cover;border-radius:12px;border:1px solid var(--color-kant);display:block' }),
    h('button', { 'aria-label': 'Fjern bilde ' + (i + 1), 'data-hold': 'rund',
      style: 'position:absolute;top:-8px;right:-8px;width:24px;height:24px;border-radius:999px;border:1px solid var(--color-kant);background:var(--flate);color:var(--color-danger);font-weight:800;line-height:1;cursor:pointer;padding:0',
      onClick: () => { slettSkyBilde(b); S.lgBilder = (S.lgBilder || []).filter((_, j) => j !== i); oppdater(); } }, '×'))));
  if ((S.lgBilder || []).length < 3) {
    rad.appendChild(h('button', { class: 'bilde-ny', 'aria-label': 'Ta bilde', onClick: () => inpKam.click() }, kameraIkon(22)));
    rad.appendChild(h('button', { class: 'bilde-ny', 'aria-label': 'Legg til bilde', onClick: () => inp.click() }, '+'));
  }
  boks.appendChild(rad);
  boks.appendChild(inpKam); boks.appendChild(inp);
  return boks;
}
/* ---------- Bildene mot skyen ----------
   Visning: bildeSrc() svarer alltid synkront — lokal data først, deretter
   øktens nedlastingsminne, ellers en nøytral plassholder mens fila hentes fra
   bøtta i bakgrunnen. Nedlastet innhold holdes i MINNET, ikke i localStorage:
   kvoten på 5 MB skal ikke spises av kopier som alltid kan hentes på nytt. */
const _bildeHenter = {};       // sti → true mens nedlastingen pågår
const BILDE_VENTER = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" fill="#ede3d3"/><circle cx="12" cy="13" r="3.2" fill="none" stroke="#c9b99f" stroke-width="1.4"/><path d="M8 8.5l1.6-2h4.8l1.6 2" fill="none" stroke="#c9b99f" stroke-width="1.4" stroke-linecap="round"/></svg>');
function bildeSrc(b) {
  if (!b) return BILDE_VENTER;
  if (b.data) return b.data;
  if (b.sti) {
    if (_bildeMinne[b.sti]) return _bildeMinne[b.sti];
    hentBilde(b.sti);
  }
  return BILDE_VENTER;
}
function hentBilde(sti) {
  if (_bildeHenter[sti] || typeof Sky === 'undefined' || !Sky.klar() || !Sky.bruker()) return;
  _bildeHenter[sti] = true;
  Sky.lastNedBilde(sti).then(blob => {
    if (!blob) { delete _bildeHenter[sti]; return; }    // prøves igjen ved neste visning
    const les = new FileReader();
    les.onload = () => { _bildeMinne[sti] = les.result; render(); };
    les.readAsDataURL(blob);
  }).catch(() => { delete _bildeHenter[sti]; });
}
function dataTilBlob(dataUrl) {
  const deler = dataUrl.split(','), bin = atob(deler[1]);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return new Blob([buf], { type: (deler[0].match(/data:([^;]+)/) || [])[1] || 'image/jpeg' });
}
/* Opplasteren: hvert bilde med data men uten sti går som FIL til bøtta, og
   sti-en stemples på objektet. Sekvensielt og selvhelende — feiler et kall
   (nett nede, bøtta mangler), stopper runden og neste lagre() prøver igjen.
   `endret` stemples på posten så en annen enhet adopterer sti-versjonen. */
let _lasterOppBilder = false;
async function synkBilder() {
  if (_lasterOppBilder || !kanSynke()) return;
  const uid = naaKonto();
  if (!uid) return;
  const venter = alleBilder(S).filter(x => x.b.data && !x.b.sti);
  if (!venter.length) return;
  _lasterOppBilder = true;
  try {
    for (const { b, post } of venter) {
      const sti = uid + '/' + b.id + '.jpg';
      const res = await Sky.lastOppBilde(sti, dataTilBlob(b.data));
      if (res && res.feil) return;
      delete b.venter;
      b.sti = sti;
      /* Base64-en SLIPPES naar boetta har den. Den ble liggende i tilstanden for
         alltid, og siden lagre() serialiserer hele S ved hvert eneste trykk, ble
         hvert bilde skrevet til localStorage paa nytt for hver beroering: ~60 kB
         per bilde, ganget med alt man har tatt, ganget med hvert tapp. Det er
         baade treigheten paa Logg og grunnen til at kvoten til slutt gikk full
         (_lagringFull). tilSky() strippet allerede skyraden — den lokale
         skrivingen var den ene veien som ikke gjorde det.
         Bildet flyttes til oektminnet, ikke bort: bildeSrc() leser _bildeMinne
         naar data mangler, saa visningen ikke blafrer mens skykopien overtar. */
      _bildeMinne[sti] = b.data;
      delete b.data;
      if (post) post.endret = Date.now();
    }
  } finally {
    _lasterOppBilder = false;
  }
  lagre();       // sti-ene lokalt + strippet skyrad
}
/* Beste-forsøks sletting i bøtta når et bilde (eller en post med bilder)
   fjernes i appen. Uten konto/nett: ingenting å gjøre — da ligger det heller
   ingenting oppe. */
function slettSkyBilde(x) {
  const stier = (Array.isArray(x) ? x : [x]).map(b => b && b.sti).filter(Boolean);
  if (!stier.length || typeof Sky === 'undefined' || !Sky.klar() || !Sky.bruker()) return;
  /* Etter at kalleren har tatt bildet ut av tilstanden: samme bilde kan være
     brukt i et annet bak, eller i et slettet bak som fortsatt kan hentes. */
  setTimeout(() => {
    const iBruk = new Set(alleBilder(S).map(b => b.b.sti));
    Sky.slettede().forEach(s => alleBilder({ loggListe: [s.post] }).forEach(b => iBruk.add(b.b.sti)));
    const bort = stier.filter(st => !iBruk.has(st));
    if (bort.length) Sky.slettBilder(bort);
  }, 0);
}

/* Skaler ned og lever et data-URL. Felles for alle bildeveiene (baket, per
   brød, redigering) — grensa og kvotevernet skal ikke kunne drifte fra
   hverandre. `ferdig` kalles kun når bildet faktisk fikk plass. */
/* Kort beskjed øverst i appen, til den lukkes. */
let _melding = null;
function visMelding(t) { _melding = t; render(); }
function skalerBilde(fil, ferdig) {
  if (!fil) return;
  const les = new FileReader();
  les.onload = () => {
    const img = new Image();
    img.onload = () => {
      const lagJpeg = (maks, kval) => {
        const sk = Math.min(1, maks / Math.max(img.width, img.height, 1));
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.width * sk));
        c.height = Math.max(1, Math.round(img.height * sk));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        return c.toDataURL('image/jpeg', kval);
      };
      // Vern mot full localStorage: nekt heller ett nytt bilde enn å miste alt.
      // Målt mot ALT appen lagrer i origin (hovedtilstand + logg-arkiver +
      // enhetsbøtte), ikke bare hovednøkkelen — arkivene kan alene doble
      // forbruket, og da slapp vakten gjennom bilder som sprengte 5 MB-kvoten
      // i stillhet (release-review 01.08).
      let brukt = 0;
      try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('forgebakery') === 0) brukt += (localStorage.getItem(k) || '').length; } }
      catch (e) { brukt = JSON.stringify(S).length; }
      /* Bildet ligger i nettleserens lager bare til det er lastet opp. Blir det
         trangt (mange bilder uten nett), tas det heller i mindre størrelse. */
      let data = lagJpeg(1280, 0.8);
      if (brukt + data.length > 3000000) data = lagJpeg(640, 0.7);
      if (brukt + data.length > 4200000) {
        visMelding('Det er ikke plass til flere bilder før de som venter, er lastet opp. Koble til nett og trykk «Synk nå» under Innstillinger.');
        return;
      }
      ferdig(data);
    };
    img.onerror = () => visMelding('Bildet lot seg ikke åpne. Prøv et JPEG- eller PNG-bilde.');
    img.src = les.result;
  };
  les.readAsDataURL(fil);
}
/* `loggIdx` utelatt = bildet hører til skjemaet for det neste baket. Er den satt,
   legges bildet på en allerede lagret loggpost i stedet. */
function leggTilBilde(fil, loggIdx) {
  skalerBilde(fil, data => {
    if (loggIdx == null) {
      S.lgBilder = (S.lgBilder || []).concat([nyttBilde(data)]);
    } else if (S.loggListe[loggIdx]) {
      // `endret` MÅ stemples: flettingen avgjør duellen på det feltet, og en
      // post med nytt bilde tapte mot en uendret kopi på en annen enhet.
      const maalId = S.loggListe[loggIdx].id;
      S.loggListe = S.loggListe.map(x => x.id === maalId
        ? Object.assign({}, x, { bilder: (x.bilder || []).concat([nyttBilde(data)]), endret: Date.now() })
        : x);
    }
    oppdater();
  });
}
/* «Du har N bak loggført uten konto — ta dem med inn?»
   Vises bare når man ER innlogget og det faktisk ligger noe i enhetsbøtta. Sier
   man nei, blir de liggende der og dukker opp igjen når man logger ut — de er
   ikke slettet, bare holdt utenfor kontoen. */
function tegnUtenKonto() {
  const uid = naaKonto();
  if (!uid) return null;
  const anon = lesAnon();
  if (!anon.poster.length || anon.avslaatt) return null;
  const n = anon.poster.length;
  const boks = h('div', { class: 'varsel' },
    h('div', { style: 'font-weight:800;margin-bottom:4px' },
      n + (n === 1 ? ' bak er loggført uten konto' : ' bak er loggført uten konto')),
    h('div', { style: 'font-size:.8rem;line-height:1.45' },
      'De ligger på denne enheten, ikke i kontoen din. Vil du ta dem med inn i ' +
      (Sky.status().epost || 'kontoen') + '? Sier du nei, blir de liggende her og dukker opp igjen når du logger ut.'));
  boks.appendChild(h('div', { style: 'display:flex;gap:8px;margin-top:10px' },
    h('button', { class: 'btn btn-primary', style: 'flex:1;font-size:.82rem', onClick: () => {
      const naa = Date.now();
      const kjent = new Set((S.loggListe || []).map(b => b.id));
      const tas = anon.poster.filter(b => !kjent.has(b.id)).map(b => ({ ...b, konto: uid, endret: naa }));
      S.loggListe = flettLogg(S.loggListe || [], tas, S.loggSlettet || []);
      skrivAnon({ poster: [], avslaatt: false });
      oppdater();
    } }, 'Ja, ta dem med'),
    h('button', { class: 'btn', style: 'flex:1;font-size:.82rem', onClick: () => {
      skrivAnon({ poster: anon.poster, avslaatt: true });
      oppdater();
    } }, 'Nei, hold dem utenfor')));
  return boks;
}

const kopi = { jobber: null, feil: null, svar: null, fil: null };
function tegnBackup() {
  const inpFil = h('input', { type: 'file', accept: '.json,application/json', style: 'display:none',
    'aria-label': 'Velg sikkerhetskopi', onchange: e => lesKopi(e.target.files && e.target.files[0]) });
  const boks = kort('Sikkerhetskopi', null);
  boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:6px' },
    'Last ned alt i én fil, også bildene. Å hente inn en kopi legger til det som mangler, og sletter ingenting.'));
  boks.appendChild(h('div', { class: 'knapperad' },
    h('button', { class: 'btn', disabled: kopi.jobber ? '' : null, onClick: lastNedKopi }, kopi.jobber ? venter(kopi.jobber) : 'Last ned kopi'),
    h('button', { class: 'btn', disabled: kopi.jobber ? '' : null, onClick: () => inpFil.click() }, 'Hent inn kopi')));
  boks.appendChild(inpFil);
  if (kopi.fil) {
    const n = (kopi.fil.loggListe || []).length;
    boks.appendChild(h('div', { class: 'varsel' }, 'Kopien har ' + antall(n, 'bak', 'bak') + ' og ' + antall(alleBilder(kopi.fil).length, 'bilde', 'bilder') + '. Vil du også bruke oppskriften og innstillingene fra kopien?',
      h('div', { class: 'knapperad' },
        h('button', { class: 'btn btn-primary', onClick: () => hentInnKopi(false) }, 'Bare bakene'),
        h('button', { class: 'btn', onClick: () => hentInnKopi(true) }, 'Alt'),
        h('button', { class: 'btn', onClick: () => { kopi.fil = null; render(); } }, 'Avbryt'))));
  }
  if (kopi.feil) boks.appendChild(h('div', { class: 'varsel fare', role: 'alert' }, kopi.feil));
  if (kopi.svar) boks.appendChild(h('div', { class: 'konsekvens', role: 'status', style: 'margin-top:8px' }, kopi.svar));
  return boks;
}
/* Fila er tilstanden slik appen lagrer den, pluss `_bilder` med innholdet i
   hvert bilde. Eldre versjoner av appen kan også lese den. */
/* Bakeplanen som kalenderfil. En nettapp får ikke vekke en låst telefon uten en
   egen varslingstjeneste, men det gjør kalenderen. Tidene skrives i UTC, så de
   stemmer uansett tidssone, og UID er stabil per steg og dag, så samme plan
   hentet to ganger ikke gir doble avtaler. */
function planSomIcs(K, naa) {
  const utc = d => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const esc = t => String(t).replace(/[\\;,]/g, '\\$&').replace(/\n/g, '\\n');
  // RFC 5545: en linje er maks 75 byte, og fortsettelsen starter med mellomrom.
  const enc = new TextEncoder();
  const brett = l => {
    let ut = '', n = 0;
    for (const c of l) { const b = enc.encode(c).length; if (n + b > 74) { ut += '\r\n '; n = 1; } ut += c; n += b; }
    return ut;
  };
  const steg = K.filter(s => +s.tid > naa && !stegGjort(s.id));
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Forge Bakery//Bakeplan//NO', 'CALSCALE:GREGORIAN'];
  steg.forEach(s => L.push('BEGIN:VEVENT',
    'UID:' + s.id + '-' + utc(s.tid).slice(0, 8) + '@forge-bakery', 'DTSTAMP:' + utc(naa),
    'DTSTART:' + utc(s.tid), 'DTEND:' + utc(+s.tid + 10 * 60000),
    'SUMMARY:' + esc('Brød: ' + s.navn), 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(s.navn), 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT'));
  L.push('END:VCALENDAR');
  return { antall: steg.length, tekst: L.map(brett).join('\r\n') + '\r\n' };
}
function lastNedPlan(K) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([planSomIcs(K, Date.now()).tekst], { type: 'text/calendar' }));
  a.download = 'bakeplan.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function lastNedKopi() {
  kopi.feil = kopi.svar = null; kopi.jobber = 'Samler …'; render();
  const ut = JSON.parse(JSON.stringify(S)), _bilder = {}; let mangler = 0;
  const alle = alleBilder(ut);
  for (let i = 0; i < alle.length; i++) {
    const b = alle[i].b;
    kopi.jobber = 'Bilde ' + (i + 1) + ' av ' + alle.length; render();
    if (_bilder[b.id] || b.data) continue;
    const blob = _bildeMinne[b.sti] ? null : (typeof Sky !== 'undefined' && Sky.klar() ? await Sky.lastNedBilde(b.sti) : null);
    const data = _bildeMinne[b.sti] || (blob && await blobTilData(blob));
    if (data) _bilder[b.id] = data; else mangler++;
  }
  ut._kopi = { versjon: 2, laget: Date.now(), bak: S.loggListe.length, bilder: alle.length - mangler };
  ut._bilder = _bilder;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(ut)], { type: 'application/json' }));
  const d = new Date(), p = n => String(n).padStart(2, '0');
  a.download = 'forge-bakery-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  kopi.jobber = null;
  if (mangler) kopi.feil = 'Kopien mangler ' + antall(mangler, 'bilde', 'bilder') + ' som ikke lot seg hente. Prøv igjen med nett.';
  else kopi.svar = 'Kopien har ' + antall(S.loggListe.length, 'bak', 'bak') + ' og ' + antall(alle.length, 'bilde', 'bilder') + '.';
  render();
}
async function lesKopi(fil) {
  if (!fil) return;
  kopi.feil = kopi.svar = kopi.fil = null;
  try {
    const data = JSON.parse(await fil.text());
    if (!data || typeof data !== 'object' || !('brotype' in data) || !Array.isArray(data.loggListe)) throw 0;
    kopi.fil = data;
  } catch (e) { kopi.feil = 'Dette er ikke en sikkerhetskopi fra Forge Bakery.'; }
  render();
}
async function hentInnKopi(alt) {
  const data = kopi.fil, bilder = data._bilder || {};
  kopi.fil = null; kopi.jobber = 'Henter inn …'; render();
  const uid = naaKonto();
  try {
    const foer = S.loggListe.length;
    delete data._bilder; delete data._kopi;
    const res = await taInn(data, async b => {
      if (bilder[b.id]) return dataTilBlob(bilder[b.id]);
      return b.sti && uid && b.sti.indexOf(uid + '/') === 0 ? Sky.lastNedBilde(b.sti) : null;
    }, { innstillinger: alt, gjenopprett: true, si: t => { kopi.jobber = t; render(); } });
    const nye = S.loggListe.length - foer;
    kopi.svar = (nye ? antall(nye, 'bak', 'bak') + ' ble lagt til.' : 'Alle bakene i kopien lå her fra før.') +
      (res.mangler ? ' ' + antall(res.mangler, 'bilde', 'bilder') + ' finnes ikke i kopien.' : '');
  } catch (e) { kopi.feil = 'Ingenting er endret. ' + ((e && e.message) || 'Kopien lot seg ikke lese.'); }
  kopi.jobber = null; render();
}

/* ============================================================
   6 · OPPSLAG  (gruppering + kryssreferanser tilbake — L: designet strippet dette)
   ============================================================ */
function tegnOppslag(r) {
  if (S.oppslag === 'mel') return oppslagMel();
  if (S.oppslag === 'teknikk') return oppslagTeknikk();
  if (S.oppslag === 'steking') return oppslagSteking(r);
  if (S.oppslag === 'utstyr') return oppslagUtstyr(r);
  if (S.oppslag === 'ordliste') return oppslagOrdliste();
  // Meny
  const wrap = h('div');
  const punkter = [
    ['mel', 'Mel & korn', (typeof FLOURS !== 'undefined' ? FLOURS.length : 30) + ' meltyper: protein, glutenbidrag, absorpsjon, tak og pris. Stjernemerk favorittene.'],
    ['teknikk', 'Teknikk og fagstoff', (typeof TIPS !== 'undefined' ? TIPS.length : 23) + ' seksjoner, verifisert mot forskning.'],
    ['steking', 'Stekeprofiler', 'Temperatur, damp og kjerne per metode — og hvilken planen din bruker. Stjernemerk favorittene.'],
    ['utstyr', 'Stekeutstyr', UTSTYR.length + ' oppsett: bunnvarme, damp og forvarming. Stjernemerk dem du faktisk bruker.'],
    ['ordliste', 'Ordliste', (typeof ORDLISTE !== 'undefined' ? ORDLISTE.length : 44) + ' fagord, gruppert, med kryssreferanser.']
  ];
  punkter.forEach(([id, tit, und]) => wrap.appendChild(h('button', { class: 'valgkort', onClick: () => { S.oppslag = id; S.oppslagSok = ''; oppdater(); } },
    h('span', { style: 'flex:1' }, h('span', { class: 'tittel', style: 'font-size:1rem' }, tit), h('span', { class: 'undertittel' }, und)),
    h('span', { class: 'rad-pil' }, '›'))));
  wrap.appendChild(h('div', { class: 'varsel', style: 'margin-top:12px' },
    'Fagstoffet ligger her, ikke i veien for bakingen. Der et valg har en konsekvens, står forklaringen som ⓘ rett ved valget — ikke som en lenke hit.'));
  return wrap;
}
/* Hvilken versjon kjører jeg? Stempelet settes ved utlegging (verktoy/bygg.js). */
function tegnAppVersjon() {
  const v = window.FB_VERSJON, boks = kort('Appen', null);
  const installer = tegnInstaller();
  if (installer) boks.appendChild(installer);
  boks.appendChild(h('button', { class: 'btn btn-full', onClick: seEtterOppdatering }, 'Se etter oppdatering'));
  boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:8px' }, v ? 'Versjon fra ' + klDato(v.tid) + '. Appen oppdaterer seg selv når du åpner den med nett.' : 'Utviklingsversjon'));
  return boks;
}
async function seEtterOppdatering(e) {
  const knapp = e && e.currentTarget;
  if (knapp) { knapp.replaceChildren(venter('Sjekker …')); knapp.disabled = true; }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) await reg.update();
    }
  } catch (err) {}
  // Omlastingen henter gjennom service workeren, som revaliderer mot serveren —
  // så dette gir siste versjon uten at noe må tømmes for hånd.
  location.reload();
}
function tilbakeknapp() { return h('button', { class: 'btn-ghost', onClick: () => { S.oppslag = 'meny'; oppdater(); } }, '‹ Oppslag'); }
/* Tom-treff-tilstand for Oppslag-søkene. Uten den sto brukeren igjen med et
   søkefelt over et helt tomt område når søket ikke traff noe — det leser som en
   feil, ikke som «ingen treff». */
function tomTreff(sok) {
  return h('div', { class: 'tomkort', style: 'margin-top:10px;text-align:center;color:var(--color-neutral-600);font-size:.86rem' },
    'Ingen treff på «' + sok + '».');
}

function oppslagMel() {
  const wrap = h('div', null, tilbakeknapp());
  wrap.appendChild(h('input', { class: 'sok', 'data-fokus': 'sok', placeholder: 'Søk meltype…', value: S.oppslagSok, oninput: e => { S.oppslagSok = e.target.value; render(); } }));
  const sok = (S.oppslagSok || '').toLowerCase();
  const grupper = {};
  FLOURS.forEach(f => { if (sok && !(f.navn.toLowerCase().includes(sok) || (f.gruppe || '').toLowerCase().includes(sok))) return; (grupper[f.gruppe] = grupper[f.gruppe] || []).push(f); });
  Object.keys(grupper).forEach(gr => {
    wrap.appendChild(h('div', { class: 'seksjonstittel' }, gr));
    grupper[gr].forEach(f => {
      const fav = erFavoritt('mel', f.id);
      const info = (typeof MEL_INFO !== 'undefined') && MEL_INFO[f.id];
      // Klikkbare tall → MELTALL_INFO-forklaring (ⓘ per tall).
      const tallKnapp = (nokkel, lab, verdi) => h('button', {
        style: 'background:none;border:none;padding:0;font:inherit;cursor:pointer;color:inherit;text-align:left',
        'aria-label': lab + ' — forklaring', onClick: () => { S.meltallInfo = S.meltallInfo === (f.id + nokkel) ? null : (f.id + nokkel); oppdater(); } },
        lab + ' ', h('b', null, verdi), h('span', { style: 'display:inline-flex;vertical-align:-2px;margin-left:3px;color:var(--color-neutral-400)' }, infoIkon(12)));
      // Favoritter utheves med ramme rundt hele kortet, ikke bare stjerna.
      const kortEl = h('div', { class: 'kort flat' + (fav ? ' fav' : '') },
        h('div', { style: 'display:flex;align-items:flex-start;gap:10px' },
          kornTegning(f.id),
          h('div', { style: 'flex:1;min-width:0' },
            h('div', { style: 'display:flex;align-items:baseline;gap:8px' },
              h('span', { style: 'font-weight:700;font-size:.92rem;flex:1' }, f.navn),
              info && GLUTENBIDRAG_TEKST[info.glutenbidrag] ? h('span', { class: 'pille', style: 'background:var(--color-accent-2-100);color:var(--color-accent-2-700)' }, GLUTENBIDRAG_TEKST[info.glutenbidrag].navn) : null),
            h('div', { style: 'display:flex;gap:12px;font-size:.76rem;color:var(--color-neutral-600);margin-top:4px;font-variant-numeric:tabular-nums;flex-wrap:wrap' },
              tallKnapp('protein', 'Protein', fmt(f.protein, 1) + ' %'),
              tallKnapp('absorpsjon', 'Absorpsjon', fmt(f.absorpsjon * 100, 0) + ' %'),
              tallKnapp('styrke', 'Styrke', f.styrke),
              tallKnapp('maxPct', 'Tak', f.maxPct + ' %'),
              tallKnapp('pris', 'Pris', fmt(f.kr, 0) + ' kr/kg'))),
          favKnapp('mel', f.id, f.navn)));
      // MELTALL_INFO-utfelling
      const aapenNok = S.meltallInfo && S.meltallInfo.indexOf(f.id) === 0 ? S.meltallInfo.slice(f.id.length) : null;
      if (aapenNok && typeof MELTALL_INFO !== 'undefined' && MELTALL_INFO[aapenNok]) {
        kortEl.appendChild(h('div', { class: 'info-boks' },
          h('div', { style: 'font-weight:800;font-size:.76rem;margin-bottom:4px' }, MELTALL_INFO[aapenNok].navn),
          h('div', { class: 'hjelpetekst', html: MELTALL_INFO[aapenNok].tekst })));
      }
      // plus/minus fra MEL_INFO, ellers notat
      if (info && (info.plus || info.minus)) {
        kortEl.appendChild(h('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:8px' },
          info.plus ? spalte('FORDELER', info.plus, 'var(--color-accent-2-700)') : h('div'),
          info.minus ? spalte('ULEMPER', info.minus, 'var(--color-danger)') : h('div')));
      } else if (f.notat) {
        kortEl.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:6px' }, f.notat));
      }
      wrap.appendChild(kortEl);
    });
  });
  if (sok && !Object.keys(grupper).length) wrap.appendChild(tomTreff(S.oppslagSok));
  return wrap;
}
function oppslagTeknikk() {
  const wrap = h('div', null, tilbakeknapp());
  wrap.appendChild(h('input', { class: 'sok', 'data-fokus': 'sok', placeholder: 'Søk fagstoff…', value: S.oppslagSok, oninput: e => { S.oppslagSok = e.target.value; render(); } }));
  const sok = (S.oppslagSok || '').toLowerCase();
  let antTreff = 0;
  TIPS.forEach(t => {
    const tekst = JSON.stringify(t).toLowerCase();
    if (sok && !tekst.includes(sok)) return;
    antTreff++;
    const motsier = (t.tittel || '').includes('⚠') || (t.ikon === '⚠');
    const boks = h('details', { class: 'kort', style: 'padding:0' });
    boks.appendChild(h('summary', { style: 'padding:14px 16px;cursor:pointer;font-weight:700;font-size:.9rem;list-style:none;display:flex;gap:8px;align-items:center' },
      motsier ? h('span', { class: 'pille', style: 'background:var(--color-accent-200);color:var(--color-accent-900)' }, '⚠ vanlig råd som ikke stemmer') : null,
      t.tittel));
    const kropp = h('div', { style: 'padding:0 16px 14px' });
    (t.punkter || []).forEach(p => {
      if (Array.isArray(p)) kropp.appendChild(h('div', { style: 'margin-top:8px' }, h('b', { style: 'font-size:.84rem' }, p[0]), h('div', { class: 'hjelpetekst', style: 'margin-top:2px' }, p[1])));
      else kropp.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:6px' }, String(p)));
    });
    if (t.intro) kropp.insertBefore(h('div', { class: 'hjelpetekst' }, t.intro), kropp.firstChild);
    boks.appendChild(kropp);
    wrap.appendChild(boks);
  });
  if (sok && !antTreff) wrap.appendChild(tomTreff(S.oppslagSok));
  return wrap;
}
/* Favoritter først. Rekkefølgen er den eneste måten en favoritt faktisk sparer
   noen for arbeid — en stjerne som bare farger et kort er pynt. */
function favForst(liste, ns) {
  return liste.slice().sort((a, b) => (erFavoritt(ns, b.id) ? 1 : 0) - (erFavoritt(ns, a.id) ? 1 : 0));
}
function oppslagSteking(r) {
  const wrap = h('div', null, tilbakeknapp());
  favForst(BAKE_PROFILES, 'steking').forEach(p => {
    const aktiv = r.prof && r.prof.id === p.id;
    wrap.appendChild(h('div', { class: 'kort' + (erFavoritt('steking', p.id) ? ' fav' : '') },
      h('div', { style: 'display:flex;align-items:baseline;gap:8px' },
        h('span', { style: 'font-family:var(--font-heading);font-weight:800;font-size:1.02rem;flex:1' }, p.navn),
        aktiv ? h('span', { class: 'badge' }, 'planen din') : null,
        favKnapp('steking', p.id, p.navn)),
      h('div', { style: 'font-size:.76rem;color:var(--color-neutral-600);margin-top:2px' }, (p.vekt || '') + ' · ' + (p.hydrering || '')),
      p.anbefaltTil ? h('div', { style: 'font-size:.78rem;margin-top:6px' },
        h('span', { class: 'pille', style: 'background:var(--color-accent-2-100);color:var(--color-accent-2-700)' }, 'anbefalt til'), ' ' + p.anbefaltTil) : null,
      h('div', { style: 'margin-top:8px' },
        tallrad('Inn på', p.inn + ' °C'), tallrad('Ned til', p.ned + ' °C'), tallrad('Damp', p.damp), tallrad('Damptid', p.dampTid), tallrad('Kjerne', p.kjerne)),
      p.notat ? h('div', { class: 'hjelpetekst', style: 'margin-top:6px' }, p.notat) : null));
  });
  return wrap;
}
/* Stekeutstyr som eget oppslag. Det manglet helt, og det var her Bjørn fant
   appens egen favorittisering («★ Deig rett på stålet», «det beste oppsettet du
   har»). Merkingen er hans nå — appen oppgir tall og lar ham velge.

   `kontakt`/`effusivitet` kan være null: et tynt stekebrett har ingen ekte
   kontakttemperatur (se kommentaren ved oppsettet i data.js), og da skal det stå
   ingenting i stedet for «null °C». */
function oppslagUtstyr(r) {
  const wrap = h('div', null, tilbakeknapp());
  favForst(UTSTYR, 'utstyr').forEach(u => {
    const brukt = S.utstyr === u.id;
    const kortEl = h('div', { class: 'kort' + (erFavoritt('utstyr', u.id) ? ' fav' : '') },
      h('div', { style: 'display:flex;align-items:baseline;gap:8px' },
        h('span', { style: 'font-family:var(--font-heading);font-weight:800;font-size:1.02rem;flex:1;min-width:0' }, u.navn),
        brukt ? h('span', { class: 'badge' }, 'valgt nå') : null,
        favKnapp('utstyr', u.id, u.navn)),
      h('div', { style: 'margin-top:8px' },
        u.kontakt != null ? tallrad('Kontakttemperatur', u.kontakt + ' °C') : tallrad('Kontakttemperatur', 'ikke meningsfull — ingen lagret varme'),
        tallrad('Forvarming', u.forvarm),
        tallrad('Damp', u.damp),
        tallrad('Best til', u.best)),
      h('div', { class: 'hjelpetekst', style: 'margin-top:8px' }, u.om));
    if (!brukt) kortEl.appendChild(h('button', { class: 'btn', style: 'margin-top:10px;width:100%;font-size:.82rem',
      onClick: () => { S.utstyr = u.id; if (!S.stekeProfilManuell) S.stekeProfil = profilForUtstyr(u.id, S.form); S.skjerm = 'brodet'; oppdater(); } },
      'Bruk dette oppsettet'));
    wrap.appendChild(kortEl);
  });
  return wrap;
}
function oppslagOrdliste() {
  const wrap = h('div', null, tilbakeknapp());
  if (typeof ORDLISTE === 'undefined') return wrap;
  wrap.appendChild(h('input', { class: 'sok', 'data-fokus': 'sok', placeholder: 'Søk ord…', value: S.oppslagSok, oninput: e => { S.oppslagSok = e.target.value; render(); } }));
  const sok = (S.oppslagSok || '').toLowerCase();
  const grupper = {};
  ORDLISTE.forEach(o => {
    if (sok && !((o.ord || o.navn || '').toLowerCase().includes(sok) || (o.def || o.definisjon || '').toLowerCase().includes(sok))) return;
    const gr = o.gr || o.gruppe || 'Annet'; (grupper[gr] = grupper[gr] || []).push(o);
  });
  Object.keys(grupper).sort().forEach(gr => {
    wrap.appendChild(h('div', { class: 'seksjonstittel' }, gr));
    grupper[gr].forEach(o => {
      const se = o.se || o.kryss || [];
      wrap.appendChild(h('div', { class: 'kort flat' },
        h('div', { style: 'font-weight:700;font-size:.9rem' }, o.ord || o.navn),
        h('div', { class: 'hjelpetekst', style: 'margin-top:3px', html: o.def || o.definisjon || '' }),
        (se && se.length) ? h('div', { style: 'margin-top:6px;font-size:.76rem;color:var(--color-neutral-600)' },
          'Se også: ', ...(Array.isArray(se) ? se : [se]).map((ord, k) => h('span', null,
            k ? ', ' : '',
            h('button', { style: 'background:none;border:none;padding:0;font:inherit;font-size:inherit;color:var(--color-accent-700);font-weight:700;cursor:pointer;text-decoration:underline',
              onClick: () => { S.oppslagSok = ord; oppdater(); } }, ord)))) : null));
    });
  });
  if (sok && !Object.keys(grupper).length) wrap.appendChild(tomTreff(S.oppslagSok));
  return wrap;
}

/* ---------- Sky: innlogging, tilgang og synk ---------- */
/* Skjemaene er lokale i modulen (ikke i S), så passordet til den gamle kontoen
   aldri havner i localStorage eller i en sikkerhetskopi. */
const skyForm = { feil: null, jobber: false, utFeil: null, synker: false };
const folk = { data: null, epost: '', feil: null, jobber: false };
let _harHentetNed = false;

function googleMerke() {
  const s = document.createElement('span');
  s.setAttribute('aria-hidden', 'true'); s.className = 'g-merke';
  s.innerHTML = '<img src="icons/google-g.png" width="20" height="20" alt="">';
  return s;
}
const googleKnapp = () => h('button', { class: 'btn btn-full g-knapp', disabled: skyForm.jobber ? '' : null, onClick: loggInnMedGoogle },
  googleMerke(), skyForm.jobber ? venter('Venter på Google …') : 'Logg inn med Google');
let _innNr = 0;
async function loggInnMedGoogle() {
  const nr = ++_innNr;
  husk('sok', '1'); husk('nei', ''); soknad.feil = null;
  skyForm.feil = null; skyForm.jobber = true; render();
  /* Lukker man Googles vindu, får appen ikke alltid vite det. Knappen skal likevel kunne brukes igjen. */
  setTimeout(() => { if (nr === _innNr && skyForm.jobber) { skyForm.jobber = false; render(); } }, 5000);
  const svar = await Sky.loggInnGoogle();
  if (nr !== _innNr) return;
  skyForm.jobber = false; skyForm.feil = svar.avbrutt ? null : svar.feil || null;
  render();
}
function tegnKonto() {
  if (typeof Sky === 'undefined' || !Sky.klar()) return null;
  const st = Sky.status();
  const boks = kort('Konto og sky', null);
  if (st.tilstand === 'utlogget') {
    boks.appendChild(googleKnapp());
    if (skyForm.feil) boks.appendChild(h('div', { class: 'varsel fare', role: 'alert' }, skyForm.feil));
    boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:10px' }, 'Ny her? Når du logger inn, ber du om tilgang.'));
    boks.appendChild(vilkaarslenker());
    return boks;
  }
  if (!Sky.bruker()) { boks.append(h('div', { class: 'port' }, ...tegnVenter(st))); return boks; }
  const prikk = { synker: 'var(--color-accent-500)', feil: 'var(--color-danger)' }[st.tilstand] || 'var(--color-accent-2-500)';
  boks.appendChild(h('div', { style: 'display:flex;align-items:center;gap:10px;margin-top:6px' },
    h('span', { style: 'width:10px;height:10px;border-radius:999px;flex:0 0 10px;background:' + prikk }),
    h('div', { style: 'flex:1;min-width:0' },
      h('div', { style: 'font-weight:700;font-size:.9rem;overflow:hidden;text-overflow:ellipsis' }, st.epost || ''),
      h('div', { style: 'font-size:.78rem;color:var(--color-neutral-700)', role: 'status' }, st.tekst))));
  boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:8px' },
    'Bakeloggen, bildene og valgene dine følger deg til alle enhetene dine. En åpen app henter det nye av seg selv innen et halvt minutt. Uten nett virker appen som før, og endringene sendes når du er tilkoblet igjen.'));
  boks.appendChild(h('div', { class: 'knapperad' },
    h('button', { class: 'btn', disabled: skyForm.synker ? '' : null, onClick: synkNaa }, skyForm.synker ? venter('Synker …') : 'Synk nå')));
  if (skyForm.utFeil) boks.appendChild(h('div', { class: 'varsel fare', role: 'alert' },
    h('b', null, 'Du er fortsatt innlogget. '),
    'Loggen ble ikke lagret, så ingenting er fjernet. ' + skyForm.utFeil));
  boks.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:8px' },
    'Når du logger ut, forsvinner bakeloggen fra skjermen på denne enheten. Den hentes ned igjen når du logger inn.'));
  if (!Sky.erAdmin()) boks.appendChild(tegnSlettKonto());
  boks.appendChild(vilkaarslenker());
  return boks;
}
const soknad = { jobber: false, feil: null };
async function beOmTilgang() {
  soknad.jobber = true; soknad.feil = null; render();
  const svar = await Sky.beOmTilgang();
  soknad.jobber = false; soknad.feil = svar.feil || null; render();
}
async function synkNaa() {
  skyForm.synker = true; render();
  _harHentetNed = false;
  await synkVedInnlogging();
  if (kanSynke()) { await synkBilder(); await Sky.skyvNaa(tilSky(S)); }
  skyForm.synker = false; render();
}

const vilkaarslenker = () => h('div', { class: 'vilkaar' },
  h('a', { href: 'personvern.html' }, 'Personvern'), ' · ', h('a', { href: 'vilkar.html' }, 'Vilkår'));

/* ---------- Slette kontoen ---------- */
const slettK = { aapen: false, jobber: null, feil: null };
function tegnSlettKonto() {
  const w = h('div', null, utfelling('Slett kontoen', slettK.aapen, () => { slettK.aapen = !slettK.aapen; slettK.feil = null; render(); }));
  if (!slettK.aapen) return w;
  w.appendChild(h('div', { class: 'hjelpetekst' },
    'Alt du har lagret, slettes: ' + antall(S.loggListe.length, 'bak', 'bak') + ', bildene, favorittene og oppsettet. Det samme gjelder på denne enheten. Du kan ikke angre.'));
  w.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:8px' }, 'Vil du ta vare på bakene, last ned en kopi først. Google ber deg bekrefte at det er deg.'));
  if (slettK.feil) w.appendChild(h('div', { class: 'varsel fare', role: 'alert' }, slettK.feil));
  w.appendChild(h('div', { class: 'knapperad' },
    h('button', { class: 'btn', disabled: slettK.jobber ? '' : null, onClick: () => { slettK.aapen = false; render(); } }, 'Avbryt'),
    h('button', { class: 'btn btn-fare', 'data-hold': '', 'data-hold-slipp': '', disabled: slettK.jobber ? '' : null, onClick: slettKontoen }, slettK.jobber ? venter(slettK.jobber) : 'Slett kontoen')));
  return w;
}
async function slettKontoen() {
  if (slettK.jobber) return;
  slettK.feil = null; slettK.jobber = 'Bekreft hos Google …'; render();
  const uid = naaKonto();
  const svar = await Sky.slettKonto(t => { slettK.jobber = t; render(); });
  slettK.jobber = null;
  if (svar.feil) { slettK.feil = svar.feil; render(); return; }
  _synkOk = false;                                 // ingenting herfra skal opp igjen
  slettK.aapen = false; _harHentetNed = false;
  try { Object.keys(localStorage).filter(k => k.indexOf(LAGER) === 0 && !(/\.v2\.(logg|tilstand)\./.test(k) && !k.endsWith('.' + uid) && !k.endsWith('.enhet'))).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  settTilstand(nyStandard());
  skyForm.slettet = true;
  render();
}

/* ---------- Kom i gang: kjøkkenet ditt ----------
   Regnestykket bygger på hva du elter med og steker i. En ny bruker skal svare
   på det én gang, ikke oppdage at appen gikk ut fra et annet kjøkken. */
const OPPSETT = { antall: 2, maskin: 'planet', utstyr: 'stopejern', form: 'rund' };
let _oppsett = null;
function skalSettesOpp() {
  return typeof Sky !== 'undefined' && !!Sky.bruker() && _synkOk && !S.kjokkenOk && !S.loggListe.length && !S.loggSlettet.length
    && !S.standardBrod && erFabrikkOppskrift(S) && !Object.keys(S.stegKvitt).length;
}
/* På en tom enhet vet vi ikke om kontoen er ny før skyen har svart. Til da
   vises startbildet, ikke en fabrikkoppskrift som byttes ut et øyeblikk etter.
   Svarer den ikke på åtte sekunder, åpnes appen likevel. */
let _forsteSvar = false;
const venterPaaForsteSvar = () => typeof Sky !== 'undefined' && !!Sky.bruker() && !_synkOk && !_forsteSvar
  && !S.kjokkenOk && !S.oppdatert && !S.loggListe.length;
function tegnOppsett() {
  const v = _oppsett || (_oppsett = Object.assign({}, OPPSETT));
  const gruppe = (tittel, felt, valg, hjelp) => h('div', { class: 'kort', role: 'group', 'aria-label': tittel },
    h('div', { class: 'oppsett-spm' }, tittel),
    h('div', { class: 'oppsett-valg' }, ...valg.map(([id, navn]) =>
      h('button', { class: v[felt] === id ? 'paa' : '', 'aria-pressed': v[felt] === id ? 'true' : 'false', onClick: () => { v[felt] = id; render(); } }, navn))),
    hjelp ? h('div', { class: 'hjelpetekst', style: 'margin-top:8px' }, hjelp) : null);
  const fornavn = ((Sky.bruker() || {}).navn || '').split(' ')[0];
  const ferdig = brukSvar => {
    if (brukSvar) {
      Object.assign(S, v, { eltMin: { hand: 20, planet: 8, spiral: 10 }[v.maskin] });
      S.stekeProfil = profilForUtstyr(S.utstyr, S.form);
      S.standardBrod = oppskriftAvtrykk();         // «Start på nytt» går tilbake hit, ikke til fabrikkoppsettet
    }
    S.kjokkenOk = true; S.skjerm = 'brodet'; _nullstillScroll = true; oppdater();
  };
  return h('div', { class: 'oppsett' },
    h('h1', { class: 'port-tittel' }, 'Velkommen' + (fornavn ? ', ' + fornavn : '')),
    h('div', { class: 'oppsett-under' }, 'Fire svar, så regner appen ut vann, gjær, tider og ovn for deg. Alt kan endres senere.'),
    gruppe('Hvor mange brød baker du?', 'antall', [[1, '1'], [2, '2'], [3, '3'], [4, '4']], 'Hvert på 800 g.'),
    gruppe('Hva elter du med?', 'maskin', [['hand', 'For hånd'], ['planet', 'Kjøkkenmaskin'], ['spiral', 'Spiralmikser']], 'Maskinen varmer deigen, så den avgjør hvor kaldt vannet skal være.'),
    gruppe('Hva steker du i?', 'utstyr', [['stopejern', 'Støpejernsgryte'], ['glass_stal', 'Glassgryte på bakestål'], ['apen', 'Bakestein'], ['brett', 'Vanlig brett eller form']]),
    gruppe('Hva hever du i?', 'form', [['rund', 'Rund kurv'], ['avlang', 'Avlang kurv'], ['form', 'Brødform'], ['ingen', 'Ingen form']]),
    h('button', { class: 'btn btn-primary btn-full', onClick: () => ferdig(true) }, 'Lag oppskriften min'),
    h('button', { class: 'btn-ghost', style: 'display:block;margin:10px auto 0;min-height:44px', onClick: () => ferdig(false) }, 'Hopp over'));
}

/* ---------- Småting for kontosidene ---------- */
function utfelling(tittel, aapen, paaTrykk) {
  return h('button', { class: 'utfelling', 'aria-expanded': aapen ? 'true' : 'false', onClick: paaTrykk },
    h('span', { style: 'flex:1' }, tittel), pil(tittel, aapen));
}
const antall = (n, en, flere) => n + ' ' + (n === 1 ? en : flere);

/* ---------- Ta inn bak fra et annet sted (sikkerhetskopi) ----------
   Fletter, overskriver aldri. Bildene lastes opp FØR loggen endres, så en
   avbrutt henting ikke etterlater bak uten bilder; den kan bare kjøres igjen.
     hentBilde(b)   → Blob for et bilde som bare er en referanse
     innstillinger  → ta også med oppskrift, utstyr og målinger
     gjenopprett    → et bak som er slettet her, kommer inn igjen som nytt      */
async function taInn(kilde, hentBilde, valg) {
  const si = valg.si || (() => {});
  const inn = normTilstand(Object.assign(nyStandard(), JSON.parse(JSON.stringify(kilde))));
  const uid = naaKonto();
  const tas = valg.innstillinger ? inn : { loggListe: inn.loggListe };
  const alle = alleBilder(tas), stier = []; let mangler = 0;
  const gjort = {};
  for (let i = 0; i < alle.length; i++) {
    const b = alle[i].b;
    si('Henter bilde ' + (i + 1) + ' av ' + alle.length + ' …');
    if (uid && b.sti && b.sti.indexOf(uid + '/') === 0) { stier.push(b.sti); continue; }     // ligger alt i kontoen
    if (gjort[b.id]) { b.sti = gjort[b.id]; delete b.data; continue; }
    let blob = null;
    try { blob = b.data ? dataTilBlob(b.data) : _bildeMinne[b.sti] ? dataTilBlob(_bildeMinne[b.sti]) : await hentBilde(b); }
    catch (e) { if (!e || !/feil (400|404)/.test(e.message)) throw e; }
    if (!blob || !blob.size) { mangler++; continue; }
    if (!uid) { b.data = b.data || await blobTilData(blob); delete b.sti; stier.push(b.id); continue; }
    const sti = uid + '/' + b.id.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 60) + '.jpg';
    const svar = await Sky.lastOppBilde(sti, blob);
    if (svar.feil) throw new Error(svar.feil);
    if (svar.bytes !== blob.size) throw new Error('Et bilde kom ikke helt fram. Prøv igjen.');
    b.sti = gjort[b.id] = sti; delete b.data; stier.push(sti);
  }
  if (uid !== naaKonto()) throw new Error('Kontoen ble byttet underveis.');
  const doed = new Set(S.loggSlettet || []);
  let poster = inn.loggListe.filter(p => p && p.id).map(p => Object.assign({}, p, uid ? { konto: uid } : {}));
  poster = valg.gjenopprett
    ? poster.map((p, i) => doed.has(p.id) ? Object.assign({}, p, { laget: lagetMs(p), id: 'b' + (Date.now() + i), endret: Date.now() }) : p)
    : poster.filter(p => !doed.has(p.id));
  const gmlLogg = S.loggListe || [];
  const favoritter = [...new Set([].concat(S.favoritter || [], inn.favoritter))];
  if (valg.innstillinger) {
    Object.keys(inn).forEach(k => {
      if (UI_FELT.indexOf(k) < 0 && ['loggListe', 'loggSlettet', 'oppdatert', 'favoritter'].indexOf(k) < 0) S[k] = inn[k];
    });
  }
  S.favoritter = favoritter;
  S.loggSlettet = [...doed];
  S.loggListe = flettLogg(gmlLogg, poster, S.loggSlettet);
  oppdater();
  return { poster: poster.map(p => p.id), bilder: [...new Set(stier)], mangler, innstillinger: !!valg.innstillinger };
}
function blobTilData(blob) {
  return new Promise((ok, nei) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = nei; l.readAsDataURL(blob); });
}

/* ---------- Hvem har tilgang (bare for den som styrer appen) ---------- */
async function hentFolk() { folk.data = await Sky.hentTilganger(); folk.feil = folk.data.feil || null; render(); }
/* E-posten om en ny søknad lenker til #tilgang. Lista åpnes når det er klart at det er den som styrer appen som er innlogget. */
async function visTilgang() {
  if (location.hash !== '#tilgang' || !Sky.erAdmin()) return;
  try { history.replaceState({ skjerm: 'tilgang' }, '', location.pathname + location.search); } catch (e) {}
  bytt('tilgang');
  await hentFolk();
  const rad = document.querySelector('.folk');
  if (rad) rad.scrollIntoView({ block: 'center' });
}
async function folkGjor(jobb) {
  folk.jobber = true; folk.feil = null; render();
  const svar = await jobb();
  folk.jobber = false;
  if (svar.feil) { folk.feil = svar.feil; render(); return false; }
  await hentFolk(); return true;
}
function tegnFolk() {
  const w = h('div');
  const d = folk.data;
  if (!d) { w.appendChild(h('div', { class: 'hjelpetekst' }, venter('Henter …'))); return w; }
  const laas = folk.jobber ? '' : null;
  (d.venter || []).filter(p => !p.avslatt).forEach(p => w.appendChild(h('div', { class: 'folk' },
    h('div', { class: 'hvem' }, h('b', null, p.navn || p.epost), h('span', null, p.epost + ' vil inn')),
    h('button', { class: 'btn btn-primary', disabled: laas, onClick: () => folkGjor(() => Sky.giTilgang(p.epost, p.navn, p.id)) }, 'Slipp inn'),
    h('button', { class: 'btn', 'data-hold': '', disabled: laas, onClick: () => folkGjor(() => Sky.avslaa(p.id)) }, 'Avslå'))));
  (d.godkjente || []).forEach(p => w.appendChild(h('div', { class: 'folk' },
    h('div', { class: 'hvem' }, h('b', null, p.navn || p.epost), h('span', null, (p.navn ? p.epost + ' · ' : '') + (p.admin ? 'styrer appen' : 'kan bruke appen'))),
    p.admin ? null : h('button', { class: 'btn', 'data-hold': '', disabled: laas, 'aria-label': 'Fjern ' + (p.navn || p.epost), onClick: () => folkGjor(() => Sky.fjernTilgang(p.epost)) }, 'Fjern'))));
  if ((d.godkjente || []).some(p => !p.admin)) w.appendChild(h('div', { class: 'hjelpetekst' }, 'Hold «Fjern» inne for å ta bort tilgangen. Personen mister den med en gang. Bakene slettes ikke, og er der hvis personen slipper inn igjen.'));
  w.appendChild(h('form', { style: 'display:flex;gap:8px;margin-top:8px', onsubmit: async e => { e.preventDefault(); if (await folkGjor(() => Sky.giTilgang(folk.epost))) { folk.epost = ''; render(); } } },
    h('input', { class: 'sok', style: 'flex:1;margin:0;min-width:0', type: 'email', 'aria-label': 'Google-adressen til den du vil slippe inn', placeholder: 'navn@gmail.com', 'data-fokus': 'folkEpost',
      value: folk.epost, oninput: e => { folk.epost = e.target.value; } }),
    h('button', { class: 'btn', type: 'submit', disabled: laas }, 'Legg til')));
  w.appendChild(h('div', { class: 'hjelpetekst' }, 'Hver person har sin egen logg. Ingen ser bakene til andre.'));
  const beholdt = (d.venter || []).filter(p => p.beholdt), slettes = (d.venter || []).filter(p => p.avslatt && !p.beholdt);
  if (slettes.length) w.appendChild(h('div', { class: 'hjelpetekst' }, slettes.length + ' avslått. Kontoen slettes i løpet av noen minutter.'));
  if (beholdt.length) w.appendChild(h('div', { class: 'hjelpetekst' }, 'Avslått, men har bak fra før, så kontoen er ikke slettet: ' + beholdt.map(p => p.epost).join(', ')));
  if (folk.feil) w.appendChild(h('div', { class: 'varsel fare', role: 'alert' }, folk.feil));
  return w;
}

/* ---------- Nylig slettet ---------- */
function gjenopprettBak(x) {
  S.loggListe = S.loggListe.concat([Object.assign({}, x.post, { id: 'b' + Date.now(), fra: x.id, laget: lagetMs(x.post), endret: Date.now() })])
    .sort((a, b) => lagetMs(a) - lagetMs(b));
  oppdater();
}
let _slettetAapen = false;
function tegnSlettede() {
  if (typeof Sky === 'undefined' || !Sky.klar() || !Sky.bruker()) return null;
  const tilbake = new Set(S.loggListe.map(b => b.fra).filter(Boolean));
  const liste = Sky.slettede().filter(x => !tilbake.has(x.id));
  if (!liste.length) return null;
  const w = h('div', { class: 'kort' }, utfelling('Nylig slettet (' + liste.length + ')', _slettetAapen, () => { _slettetAapen = !_slettetAapen; render(); }));
  if (_slettetAapen) liste.forEach(x => w.appendChild(h('div', { class: 'folk' },
    h('div', { class: 'hvem' }, h('b', null, x.post.navn || 'Uten navn'), h('span', null, loggDato(x.post) + ' · borte for godt om ' + antall(x.dagerIgjen, 'dag', 'dager'))),
    h('button', { class: 'btn', onClick: () => gjenopprettBak(x) }, 'Hent tilbake'))));
  return w;
}

/* ---------- Dele en oppskrift ----------
   Hele oppskriften ligger i lenka, etter #. Den delen sendes aldri til noen
   server, så ingenting lagres, og mottakeren trenger ingen konto for å lese. */
const b64inn = u8 => { let s = ''; u8.forEach(x => { s += String.fromCharCode(x); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const b64ut = t => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function pakkStroem(u8, S_) {
  return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(S_)).arrayBuffer());
}
async function lagDelelenke(navn, oppskrift) {
  const u8 = new TextEncoder().encode(JSON.stringify({ n: String(navn || '').slice(0, 80), o: oppskrift }));
  let kode;
  try { kode = 'z' + b64inn(await pakkStroem(u8, new CompressionStream('deflate-raw'))); }
  catch (e) { kode = 'j' + b64inn(u8); }
  return location.origin + location.pathname + '#oppskrift=' + kode;
}
/* Alt i lenka kommer utenfra og behandles deretter: bare kjente felt, riktig
   type, innenfor rimelige grenser. Resten faller bort. */
const OPPSKRIFT_TALL = { grov: [0, 100], hyd: [30, 120], ffTemp: [0, 40], ffRomTemp: [0, 45], ffRomTid: [0, 48], ffTimer: [0, 120], antall: [1, 50], vekt: [50, 5000],
  startTemp: [5, 40], melTemp: [-20, 45], eltMin: [0, 90], romTemp: [5, 45], kjolskapTemp: [0, 15], saltPct: [0, 5], vinduStart: null };
const OPPSKRIFT_JANEI = ['ff', 'ffKjol', 'stekeProfilManuell', 'lokk', 'fulltKjol', 'pyrexIOvn', 'okDeig', 'froVannPaaToppen'];
const erId = v => typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v);
const erTall = (v, a, b) => typeof v === 'number' && isFinite(v) && v >= a && v <= b;
function rensOppskrift(o) {
  if (!o || typeof o !== 'object') return null;
  const ut = {};
  OPPSKRIFT_FELT.forEach(k => {
    const v = o[k];
    if (v === undefined || k === 'vinduStart') return;           // klokkeslettet til den som delte, gjelder ikke her
    if (k in OPPSKRIFT_TALL) { if (v === null || erTall(v, ...OPPSKRIFT_TALL[k])) ut[k] = v; return; }
    if (OPPSKRIFT_JANEI.indexOf(k) >= 0) { if (typeof v === 'boolean') ut[k] = v; return; }
    if (k === 'tillegg') {
      ut.tillegg = {};
      if (v && typeof v === 'object') Object.keys(v).slice(0, 40).forEach(t => { if (erId(t) && (erTall(v[t], 0, 100) || typeof v[t] === 'boolean')) ut.tillegg[t] = v[t]; });
      return;
    }
    if (k === 'heveplan') {
      if (Array.isArray(v)) ut.heveplan = v.slice(0, 12).filter(t => t && erTall(t.timer, 0.01, 168) && erTall(t.miljo, -5, 50))
        .map(t => ({ navn: String(t.navn || '').slice(0, 60), timer: t.timer, miljo: t.miljo, ...(t.utbakt === true ? { utbakt: true } : {}) }));
      return;
    }
    if (k === 'melOverstyr') { if (Array.isArray(v)) ut.melOverstyr = gyldigOverstyring(v.slice(0, 12).filter(m => m && erTall(m.pct, 0, 1000))); return; }
    if (erId(v)) ut[k] = v;
  });
  if (!ut.brotype || !BROTYPER.some(b => b.id === ut.brotype)) return null;
  if (ut.antall == null || ut.vekt == null || ut.hyd == null) return null;
  if (ut.maskin === 'egen') delete ut.maskin;                    // målingen av en maskin gjelder bare den som målte
  ['tid', 'ffType', 'maskin', 'stekeProfil', 'form', 'utstyr', 'startTemp', 'melTemp', 'eltMin', 'romTemp', 'kjolskapTemp', 'grov'].forEach(k => { if (ut[k] == null) delete ut[k]; });
  return ut;
}
let _delt = null;                 // {navn, oppskrift} | {feil}
async function lesDelelenke() {
  const m = /^#oppskrift=([zj])([A-Za-z0-9_-]+)$/.exec(location.hash);
  if (!m) return;
  try {
    if (m[2].length > 8000) throw 0;
    let u8 = b64ut(m[2]);
    if (m[1] === 'z') u8 = await pakkStroem(u8, new DecompressionStream('deflate-raw'));
    if (u8.length > 60000) throw 0;
    const d = JSON.parse(new TextDecoder().decode(u8));
    const oppskrift = rensOppskrift(d.o);
    if (!oppskrift || !isFinite(regn(Object.assign(nyStandard(), oppskrift)).melTotal)) throw 0;
    _delt = { navn: String(d.n || '').slice(0, 80) || 'Uten navn', oppskrift };
  } catch (e) { _delt = { feil: true }; }
  _nullstillScroll = true;
  render();
}
function lukkDelt() {
  _delt = null;
  try { history.replaceState({ skjerm: S.skjerm }, '', location.pathname + location.search); } catch (e) {}
  _nullstillScroll = true; render();
}
function tegnDelt() {
  const w = h('div', { class: 'delt' });
  if (_delt.feil) {
    w.appendChild(h('div', { class: 'varsel fare', role: 'alert' }, 'Lenka er ufullstendig eller ødelagt. Be om å få den på nytt.'));
    w.appendChild(h('button', { class: 'btn btn-full', style: 'margin-top:12px', onClick: lukkDelt }, 'Til appen'));
    return w;
  }
  const ekte = S; let innmat, meta = [], fremgang = [];
  try {
    S = Object.assign(nyStandard(), _delt.oppskrift, { ferdigMs: null, tidModus: 'ferdig' });
    const r = regn(S), K = kjede(S, r, standardFerdig());
    meta = [(BROTYPER.find(b => b.id === S.brotype) || {}).navn, S.antall + ' × ' + S.vekt + ' g', stekeMetodeNavn(S.stekeProfil)].filter(Boolean);
    fremgang = K.map(s => s.navn);
    innmat = regnskapInnmat(r, K);
  } catch (e) { innmat = [h('div', { class: 'hjelpetekst' }, 'Fikk ikke regnet ut oppskriften.')]; }
  finally { S = ekte; }
  w.appendChild(h('div', { class: 'hjelpetekst' }, 'Noen har delt en oppskrift med deg'));
  w.appendChild(h('h2', { class: 'port-tittel', style: 'margin:4px 0 2px' }, _delt.navn));
  w.appendChild(h('div', { style: 'font-size:.86rem;color:var(--color-neutral-700)' }, meta.join(' · ')));
  w.appendChild(h('div', { class: 'kort regnskap-ark-flat', style: 'margin-top:12px' }, ...innmat));
  if (fremgang.length) w.appendChild(h('div', { class: 'kort', style: 'margin-top:10px' }, h('div', { class: 'kort-num' }, 'Fremgangsmåte'),
    h('ol', { class: 'stegliste' }, ...fremgang.map(n => h('li', null, n)))));
  const inne = !(venterPaaSesjon() || skalKreveInnlogging());
  if (inne) {
    w.appendChild(h('div', { class: 'hjelpetekst', style: 'margin-top:12px' }, 'Bruker du den, erstatter den oppskriften du har åpen nå. Loggen, favorittene og utstyret ditt beholdes.'));
    w.appendChild(h('button', { class: 'btn btn-primary btn-full', style: 'margin-top:8px', onClick: () => {
      const o = Object.assign({}, _delt.oppskrift);
      ['utstyr', 'maskin', 'romTemp', 'melTemp', 'kjolskapTemp', 'pyrexIOvn'].forEach(k => delete o[k]);     // kjøkkenet er ditt eget
      S.heveplan = null; S.melOverstyr = null; S.ferdigMs = null; S.tidModus = 'ferdig'; S.vinduStart = null;
      const navn = _delt.navn;
      lukkDelt();
      bakPaaNytt({ oppskrift: o });
      S.lgNavn = navn; oppdater();
    } }, 'Bak denne'));
    w.appendChild(h('button', { class: 'btn btn-full', style: 'margin-top:8px', onClick: lukkDelt }, 'Lukk'));
  } else {
    w.appendChild(h('div', { class: 'hjelpetekst', style: 'margin:14px 0 0' }, 'Vil du regne den om til ditt eget kjøkken, må du ha tilgang til appen.'));
    const konto = tegnKonto();
    if (konto) w.appendChild(konto);
  }
  return w;
}
addEventListener('hashchange', lesDelelenke);
let _delSvar = null;              // {id, tekst} kvittering under knappen
async function delOppskrift(id, navn, oppskrift, bilde) {
  const url = await lagDelelenke(navn, oppskrift);
  const svar = t => { _delSvar = { id, tekst: t }; render(); setTimeout(() => { if (_delSvar && _delSvar.id === id) { _delSvar = null; render(); } }, 5000); };
  const data = { title: navn, text: navn + ' (Forge Bakery)', url };
  if (navigator.share) {
    try {
      if (bilde && bilde.slice(0, 5) === 'data:' && bilde !== BILDE_VENTER) {
        const f = new File([dataTilBlob(bilde)], 'brod.jpg', { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare(Object.assign({ files: [f] }, data))) data.files = [f];
      }
      await navigator.share(data); return;
    } catch (e) { if (e && e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(url); svar('Lenka er kopiert. Lim den inn der du vil sende den.'); }
  catch (e) { svar('Fikk ikke kopiert. Prøv fra en annen nettleser.'); }
}
function delKnapp(id, navn, oppskrift, bilde) {
  return h('div', null, h('button', { class: 'btn btn-full', style: 'margin-top:8px;font-size:.82rem', onClick: () => delOppskrift(id, navn(), oppskrift(), bilde && bilde()) }, 'Del oppskriften'),
    _delSvar && _delSvar.id === id ? h('div', { class: 'konsekvens', role: 'status', style: 'margin-top:6px' }, _delSvar.tekst) : null);
}
/* ---------- Bakeloggen flettes, den overskrives aldri ----------
   Resten av tilstanden er INNSTILLINGER — der er «nyeste vinner» riktig, for det
   finnes bare én gjeldende oppskrift. Bakeloggen er HISTORIKK, og historikk kan
   ikke ha en vinner: en post som finnes på én enhet og ikke på den andre er ikke
   en konflikt, den er en post den andre enheten ikke har sett ennå.

   Dette er feilen Bjørn traff. `oppdatert` ble bumpet av all bruk, så en enhet
   uten historikk kunne bli «nyest» bare ved at man blar til Logg for å logge inn
   — og da la den sin tomme loggListe over historikken i skyen. Uopprettelig.

   Sletting løses med gravsteiner (`loggSlettet`) i stedet for ved fravær. Uten
   dem ville en union gjenopplivet hver post man har slettet, hver gang den andre
   enheten synket. */
/* ---------- Bakeloggen hører til kontoen ----------
   Etter at loggen ble FLETTET i stedet for overskrevet (se over), fikk «lokalt
   først» en bakside: loggen ble liggende igjen på enheten etter utlogging, og
   ville blitt flettet inn i neste konto som logget inn der. Bakeloggen er
   personlig; den skal ikke arves av den som låner telefonen.

   Modellen er derfor to eierskap, ikke ett:
     - post med `konto: <uid>`  → hører til den kontoen, bor i skyen
     - post med `konto: null`   → loggført uten konto, hører til ENHETEN

   Ved utlogging lastes kontoens poster opp, VERIFISERT, og fjernes så lokalt.
   Postene uten konto legges tilbake, for de var aldri kontoens.

   Ved innlogging flettes kontoens egne poster som før, mens poster uten konto
   utløser et spørsmål. Å flette dem inn i stillhet ville lagt en fremmeds bak
   inn i din logg på en delt enhet; å slette dem ville vært datatap. Å spørre er
   det eneste som ikke er en av delene.                                        */
/* Loggen bor i et arkiv per eier, ved siden av hovedtilstanden. Utlogging
   FLYTTER loggen dit i stedet for å slette den, og innlogging henter den ut
   igjen. Ingenting kastes noe sted i denne mekanikken — det er hele poenget:
   førsteforsøket slettet den lokale loggen ved utlogging, og var loggen ikke
   kommet trygt opp i skyen først, var den borte for godt.

   `enhet` er arkivet for bak loggført uten konto. */
const LOGG_ARKIV = uid => 'forgebakery.v2.logg.' + (uid || 'enhet');
function lesArkiv(uid) {
  try {
    const o = JSON.parse(localStorage.getItem(LOGG_ARKIV(uid)) || 'null');
    if (o && Array.isArray(o.poster)) return { poster: o.poster, slettet: Array.isArray(o.slettet) ? o.slettet : [] };
  } catch (e) {}
  return { poster: [], slettet: [] };
}
function skrivArkiv(uid, poster, slettet) {
  try { localStorage.setItem(LOGG_ARKIV(uid), JSON.stringify({ poster: poster || [], slettet: slettet || [] })); } catch (e) {}
}

/* Hvilken konto den lokale tilstanden tilhører.
   `S` bar ingen uid, så ved kontobytte på samme enhet ble forrige brukers
   innstillinger, standardbrød, favoritter og bildeutkast behandlet som den nye
   kontoens — og lastet opp i deres rad. Loggen var vernet av flettingen; resten
   var det ikke. */
const UID_LAGER = 'forgebakery.v2.uid';
function lagretUid() { try { return localStorage.getItem(UID_LAGER); } catch (e) { return null; } }
function settLagretUid(uid) { try { uid ? localStorage.setItem(UID_LAGER, uid) : localStorage.removeItem(UID_LAGER); } catch (e) {} }

/* ---------- Kontobytte på samme enhet ----------
   Tilstanden på enheten hører til kontoen i UID_LAGER. Kommer en annen konto inn
   (også når den forrige aldri ble logget ut på vanlig måte), legges den forrige
   sitt til side FØR noe vises, hentes eller sendes. Det som ikke var sendt, tas
   fram igjen når samme konto logger inn på enheten.

   UHENTET_LAGER: kontoen har startet fra standard på denne enheten og har ikke
   fått svar fra skyen ennå. Til det skjer, vinner skyens innstillinger alltid. */
const UTLOGGET = '*';
function harAndresArkiv(uid) {
  try { return Object.keys(localStorage).some(k => k.indexOf('forgebakery.v2.logg.') === 0 && k !== LOGG_ARKIV(uid) && k !== LOGG_ARKIV(null)); } catch (e) { return false; }
}
const TILSIDE = uid => 'forgebakery.v2.tilstand.' + uid;
const UHENTET_LAGER = 'forgebakery.v2.uhentet';
function erUhentet(uid) { try { return localStorage.getItem(UHENTET_LAGER) === uid; } catch (e) { return false; } }
function settUhentet(uid) { try { uid ? localStorage.setItem(UHENTET_LAGER, uid) : localStorage.removeItem(UHENTET_LAGER); } catch (e) {} }
function leggTilSide(uid) {
  // Full lagring: uten bildedata er bedre enn ingenting. Loggen har sitt eget arkiv.
  for (const s of [() => S, () => tilSky(S)]) {
    try { localStorage.setItem(TILSIDE(uid), JSON.stringify(Object.assign({}, s(), { oppdatert: S.oppdatert, loggListe: [], loggSlettet: [] }))); return; } catch (e) {}
  }
}
function lesTilSide(uid) {
  try { const o = JSON.parse(localStorage.getItem(TILSIDE(uid)) || 'null'); return o && normTilstand(Object.assign(nyStandard(), o)); } catch (e) { return null; }
}
function glemTilSide(uid) { try { localStorage.removeItem(TILSIDE(uid)); } catch (e) {} }
function settTilstand(ny) { S = ny; if (window.__FB) window.__FB.S = S; }
function taOverEnheten(uid) {
  const forrige = lagretUid();
  if (!uid || forrige === uid) return;
  /* Uten stempel: det som er gjort på enheten uten konto, følger med inn. Unntaket
     er en enhet der noen har logget ut. Før 02.01.2027 satte ikke utloggingen
     merket, men da ligger loggarkivet til den kontoen igjen. */
  if (!forrige && !erUhentet(UTLOGGET) && !harAndresArkiv(uid)) { settLagretUid(uid); return; }
  const gammel = S, andres = {};
  if (forrige) { if (!erUhentet(forrige)) leggTilSide(forrige); andres[forrige] = []; }
  const eier = b => erUtenKonto(b) ? null : b.konto || forrige || uid;
  const mine = (gammel.loggListe || []).filter(b => {
    const e = b && eier(b);
    if (e && e !== uid) (andres[e] = andres[e] || []).push(b);
    return b && (!e || e === uid);
  });
  Object.keys(andres).forEach(e => {
    const a = lesArkiv(e), nye = new Set(andres[e].map(b => b.id));
    skrivArkiv(e, a.poster.filter(b => b && !nye.has(b.id)).concat(andres[e]),
      [...new Set(a.slettet.concat(e === forrige ? gammel.loggSlettet || [] : []))]);
  });
  const egen = lesTilSide(uid);
  settTilstand(egen || nyStandard());
  S.loggListe = mine; S.loggSlettet = [];
  settUhentet(egen ? null : uid);
  settLagretUid(uid);
  _forsteSvar = false; _sisteAvtrykk = dataAvtrykk(S);
  lagre();
}

const ANON_LAGER = 'forgebakery.v2.utenkonto';
function naaKonto() {
  const b = (typeof Sky !== 'undefined' && Sky.klar() && Sky.bruker()) || null;
  return b ? b.id : null;
}
/* Er posten ENHETENS, altså loggført bevisst uten konto?
   Forskjellen på `konto: null` og manglende `konto` er reell og viktig:

     konto: null   — feltet er satt, og satt til null: loggført mens man var
                     utlogget, ETTER at eierskap ble innført. Hører til enheten.
     ingen konto   — posten er eldre enn feltet. Den har hele tiden blitt synket
                     opp til kontoen, så det er der den hører hjemme.

   Uten dette skillet ble hver eneste eksisterende loggpost lest som enhetens,
   lagt i enhetsbøtta ved innlogging og lagt TILBAKE ved utlogging — så loggen
   ble stående i lista etter at man hadde logget ut. */
function erUtenKonto(b) {
  return !!b && Object.prototype.hasOwnProperty.call(b, 'konto') && b.konto == null;
}
function lesAnon() {
  try {
    const o = JSON.parse(localStorage.getItem(ANON_LAGER) || 'null');
    if (o && Array.isArray(o.poster)) return { poster: o.poster, avslaatt: !!o.avslaatt };
  } catch (e) {}
  return { poster: [], avslaatt: false };
}
function skrivAnon(o) {
  try {
    if (!o.poster.length) localStorage.removeItem(ANON_LAGER);
    else localStorage.setItem(ANON_LAGER, JSON.stringify(o));
  } catch (e) {}
}

function lagetMs(b) {
  if (b && isFinite(b.laget)) return +b.laget;
  const m = /^b(\d{10,})/.exec(String((b && b.id) || ''));   // id-ene er 'b' + Date.now()
  return m ? +m[1] : 0;                                      // eldre id-er: sorteres først
}
function flettLogg(lokal, sky, slettet) {
  const doed = new Set(slettet || []);
  const kart = new Map();
  (Array.isArray(sky) ? sky : []).forEach(b => { if (b && b.id) kart.set(b.id, b); });
  (Array.isArray(lokal) ? lokal : []).forEach(b => {
    if (!b || !b.id) return;
    const fra = kart.get(b.id);
    // Samme post begge steder: den sist redigerte vinner. Mangler `endret` på
    // begge (poster fra før feltet fantes), beholdes den lokale.
    if (!fra || (+b.endret || 0) >= (+fra.endret || 0)) kart.set(b.id, b);
  });
  return [...kart.values()].filter(b => !doed.has(b.id)).sort((a, b) => lagetMs(a) - lagetMs(b));
}

/* Utlogging i tre trinn, i denne rekkefølgen, og bare hvis trinn 1 lykkes:
     1. last opp — og VERIFISER at det gikk. Uten verifiseringen ville et
        nettverksglipp betydd at loggen ble slettet lokalt uten å finnes noe
        annet sted. Det er nøyaktig den feilen vi nettopp rettet, speilvendt.
     2. fjern kontoens poster fra enheten
     3. legg tilbake postene som ble loggført uten konto — de var aldri
        kontoens, og skal overleve utloggingen                                */
async function loggUtTrygt() {
  skyForm.utFeil = null;
  const uid = naaKonto();
  const alle = S.loggListe || [];
  const enhetens = alle.filter(erUtenKonto);
  const kontoens = alle.filter(b => !erUtenKonto(b));

  // 1 · Opp i skyen, og verifiser. Feiler det, skjer INGENTING annet: man blir
  //     stående innlogget med alt i behold og får beskjed.
  //     Innstillingene teller også: de ligger ikke igjen på enheten etterpå.
  if (!_synkOk) { _harHentetNed = false; await synkVedInnlogging(); }
  if (_synkOk || !erUhentet(uid) || alle.length) {
    if (_synkOk) await Sky.skyvNaa(tilSky(S));
    const st = Sky.status();
    if (st.tilstand === 'feil' || !_synkOk) { skyForm.utFeil = st.tekst || ''; if (S.skjerm === 'innst') render(); else bytt('innst'); return; }
  }
  // 2 · Legg kontoens logg i arkivet. Den slettes ikke — den flyttes, så en
  //     innlogging uten nett fortsatt viser historikken.
  if (uid) skrivArkiv(uid, kontoens, S.loggSlettet || []);
  if (uid && alleBilder(S).some(x => x.b.data && !x.b.sti)) leggTilSide(uid);      // bilder som ikke er lastet opp ennå

  /* 3 · Logg ut FØR tilstanden endres.
         Rekkefølgen er ikke kosmetikk: `lagre()` speiler opp til skyen så lenge
         noen er innlogget, og debouncet. Tømte vi loggen først og lagret, ble en
         TOM logg lagt i kø mot skyen — og skrev over historikken der et sekund
         senere. Det var nettopp slik den lokale loggen kunne forsvinne for godt. */
  await Sky.loggUt();
  _harHentetNed = false;
  _synkOk = false;                // porten lukkes med kontoen
  settLagretUid(null); settUhentet(UTLOGGET);

  // 4 · Innstillinger, favoritter og utkast var kontoens. Enhetens egne bak er
  //     tilbake, for de var aldri kontoens.
  settTilstand(nyStandard()); _sisteAvtrykk = dataAvtrykk(S);
  const arkivEnhet = lesArkiv(null);
  const kjent = new Set(enhetens.map(b => b.id));
  S.loggListe = enhetens.concat(arkivEnhet.poster.filter(b => b && !kjent.has(b.id)));
  S.loggSlettet = arkivEnhet.slettet.slice();
  lagre();
  render();
}

/* Ved innlogging: innstillingene følger nyeste tidsstempel, loggen flettes. */
async function synkVedInnlogging() {
  if (_harHentetNed) return;
  _harHentetNed = true;
  const uid = naaKonto();
  taOverEnheten(uid);
  /* Bildedata før flettingen: skyens kopi av en post er STRIPPET (bare sti),
     og vinner den duellen, ville den lokale basen64-en forsvunnet — og bildet
     måtte lastes ned igjen fra bøtta rett etterpå. Id-en er innholdsutledet,
     så det lokale eksemplaret kan legges trygt tilbake i vinneren. */
  const lokaltBilde = {};
  alleBilder(S).forEach(x => { if (x.b.data || x.b.sti) lokaltBilde[x.b.id] = { data: x.b.data, sti: x.b.sti }; });
  const nok = setTimeout(() => { if (!_forsteSvar) { _forsteSvar = true; render(); } }, 8000);
  const sky = await Sky.hentNed();
  clearTimeout(nok); _forsteSvar = true;
  // Leseferil er IKKE det samme som «ingenting der oppe». Uten dette skillet
  // kunne et nettverksglipp få appen til å laste opp lokal tilstand over en
  // historikk den aldri fikk lest. `_harHentetNed` slippes, så neste
  // synlighetsbytte prøver igjen — før ble ett glipp stående til omstart
  // (release-review 01.08).
  if (sky && sky.feil) { _harHentetNed = false; render(); return; }
  if (!Sky.bruker()) { _harHentetNed = false; return; }
  if (naaKonto() !== uid) return;                  // kontoen ble byttet underveis; den nye henter selv
  /* Kontoens ARKIV (skrevet ved forrige utlogging) flettes inn igjen — det er
     hele grunnen til at utlogging flytter loggen dit i stedet for å slette
     den. Før ble det skrevet, men aldri lest: en innlogging uten nett viste
     tom logg tross at historikken lå lokalt (teknisk review 01.08). */
  const arkiv = lesArkiv(uid);
  if (arkiv.poster.length) {
    const kjent = new Set((S.loggListe || []).map(b => b && b.id));
    S.loggListe = (S.loggListe || []).concat(arkiv.poster.filter(b => b && !kjent.has(b.id)));
    S.loggSlettet = [...new Set([].concat(S.loggSlettet || [], arkiv.slettet || []))];
  }
  if (!sky || !sky.state) {
    settUhentet(null); glemTilSide(uid);
    _synkOk = true;                                                // flettet mot (tom) sky — porten kan åpnes
    lagre(); Sky.lagreOpp(tilSky(S)); synkBilder(); render(); return;                    // ingenting oppe ennå — legg opp det lokale
  }
  const skyMs = sky.oppdatert ? new Date(sky.oppdatert).getTime() : 0;
  const lokaltMs = erUhentet(uid) ? -1 : (S.oppdatert || 0);       // startet fra standard her → skyen vinner alltid
  // Del de lokale postene på eierskap FØR noe flettes. Bare kontoens egne skal
  // inn i kontoens logg; postene uten konto legges til side og spørres om.
  const lokalt = S.loggListe || [];
  /* `erUtenKonto` er testen, ikke `!b.konto`.
     Med den gamle testen falt hver eldre post (uten `konto`-feltet) UTENFOR
     `mine` og INNENFOR `utenKonto` samtidig: den ble flyttet til enhetsbøtta,
     forsvant fra kontoens logg — og ble lagt tilbake ved neste utlogging. Det
     er også grunnen til at en sletting på én enhet ikke ble borte på den andre:
     posten kom tilbake fra bøtta i stedet for å bli filtrert av gravsteinen. */
  const mine = lokalt.filter(b => b && !erUtenKonto(b));
  const utenKonto = lokalt.filter(erUtenKonto);
  if (utenKonto.length) {
    const anon = lesAnon();
    const kjent = new Set(anon.poster.map(b => b.id));
    skrivAnon({ poster: anon.poster.concat(utenKonto.filter(b => !kjent.has(b.id))), avslaatt: anon.avslaatt });
  }
  const skyState = sky.state || {};
  const gravsteiner = [...new Set([].concat(S.loggSlettet || [], skyState.loggSlettet || []))];
  const flettet = flettLogg(mine, skyState.loggListe, gravsteiner);
  if (skyMs > lokaltMs) {
    try {
      /* Skyen vinner på INNSTILLINGER, aldri på hvor du står.
         Uten dette adopterte appen også `skjerm`, åpne utfellinger og
         søkefeltet fra den andre enheten: gikk du til Logg mens en synk kom
         inn, ble du kastet til Oppslag fordi det var der PC-en sto sist.
         Visningstilstand tilhører enheten du holder i hånda. */
      const beholdUI = {};
      UI_FELT.forEach(k => { beholdUI[k] = S[k]; });
      localStorage.setItem(LAGER, JSON.stringify(skyState));
      S = last();
      Object.keys(beholdUI).forEach(k => { if (beholdUI[k] !== undefined) S[k] = beholdUI[k]; });
      if (window.__FB) window.__FB.S = S;
    } catch (e) {}
  }
  // Loggen settes ETTER at innstillingene er avgjort, uansett hvem som vant.
  S.loggListe = flettet;
  S.loggSlettet = gravsteiner;
  // Rehydrer: strippede bilder får det lokale eksemplaret tilbake. Rører ikke
  // avtrykket — dataAvtrykk ser bevisst bort fra bildenes `data`.
  alleBilder(S).forEach(x => {
    const l = lokaltBilde[x.b.id];
    if (!l) return;
    if (!x.b.sti && l.sti) { x.b.sti = l.sti; delete x.b.venter; }
    if (!x.b.sti && !x.b.data && l.data) { x.b.data = l.data; delete x.b.venter; }
  });
  /* PORTEN ÅPNES FØRST NÅ: vi har hentet ned og flettet mot skyen for denne
     kontoen — det er nøyaktig betingelsen `_synkOk` beskriver. Uten denne
     tilordningen var den løpende synken DØD: `kanSynke()` ble aldri sann, og
     endringer nådde skyen bare ved fokus-bytte og innlogging (funnet uavhengig
     av to reviewer 01.08). */
  _synkOk = true;
  /* Vant skyen, er tilstanden fortsatt like gammel som i skyen. Uten denne linja
     ble hver henting stemplet som en ny endring, og to enheter kunne slå hverandre
     fram og tilbake uten at noen hadde gjort noe. */
  if (skyMs > lokaltMs) { S.oppdatert = skyMs; _sisteAvtrykk = dataAvtrykk(S); }
  settUhentet(null); glemTilSide(uid);
  lagre();                 // skriv det flettede lokalt (og stempl det, hvis det endret seg)
  /* Sky-laget sender bare dokumentene som er ulike, så dette koster ingenting
     når alt er likt. */
  Sky.lagreOpp(tilSky(S));
  render();
  hentDelteKalibreringer();
  synkBilder();      // legg opp bilder som bare finnes lokalt (også gamle bak)
  Sky.ryddSlettede().then(tomt => { if (tomt.length) slettSkyBilde(alleBilder({ loggListe: tomt }).map(x => x.b)); });
}

/* Delte maskinmålinger.
   Friksjonstallene i tabellen er klasseanslag. Har noen målt sin egen maskin og
   delt den, skal alle med samme maskin få nytte av den — derfor hentes de fra en
   egen, delt tabell ved innlogging. Feiler den (tabellen finnes ikke ennå, eller
   nettet er nede), går appen videre på anslagene: dette er en forbedring, ikke
   en forutsetning. */
async function hentDelteKalibreringer() {
  if (typeof Sky === 'undefined' || !Sky.hentKalibreringer) return;
  try {
    const kal = await Sky.hentKalibreringer();
    if (kal && Object.keys(kal).length) { S.delteKalib = kal; render(); }
  } catch (e) {}
}

/* Tastatur i bildevisningen: Esc lukker, piler blar. Én lytter for hele appen —
   den sjekker selv om visningen er åpen, så den trenger aldri av- og påmelding. */
document.addEventListener('keydown', e => {
  if (_graf) {
    if (e.key === 'Escape') lukkGraf();
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); _graf.flytt(e.key === 'ArrowLeft' ? -1 : 1); }
    return;
  }
  if (_kontoAapen) { if (e.key === 'Escape') lukkKontomeny(true); return; }
  if (!S.bildeVis) {
    // Det historiske regnskapsarket fra loggen lukker også på Esc — men bare
    // når bildevisningen ikke ligger over: innerste lag først.
    if (e.key === 'Escape' && S.lgRegnskap) { S.lgRegnskap = null; oppdater(); }
    else if (e.key === 'Escape' && S.regnskapAapen) { S.regnskapAapen = false; oppdater(); }
    return;
  }
  if (e.key === 'Escape') { S.bildeVis = null; oppdater(); }
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    const post = S.loggListe.find(b => b.id === S.bildeVis.id);
    const n = post ? postBilder(post).length : 0;
    if (n > 1) { S.bildeVis = { id: S.bildeVis.id, i: (S.bildeVis.i + (e.key === 'ArrowLeft' ? -1 : 1) + n) % n }; oppdater(); }
  }
});

/* Snarveiene i manifestet (langtrykk på appikonet på Android) åpner appen med
   ?skjerm=prosess eller ?skjerm=logg. Uten dette ville de bare åpnet forsiden. */
(function apneFraAdresse() {
  const bedt = new URLSearchParams(location.search).get('skjerm');
  if (bedt && SKJERMER.some(s => s.id === bedt)) { S.skjerm = bedt; if (bedt === 'prosess') S.aktivSteg = 0; }
  const steg = new URLSearchParams(location.search).get('steg');
  if (steg && bedt === 'prosess') S.aktivStegId = steg;
})();

/* ============================================================
   BAKETIMERE — nedtelling med varsel på telefonen
   ============================================================
   Under bakingen står man ofte og venter på ett tall: når skal jeg sjekke
   deigen igjen, når er stekingen ferdig. Timerne løser det, og det viktige er
   at de RINGER på telefonen selv om appen er lukket.

   Hvordan det faktisk ringer når appen er borte: en PWA kan ikke kjøre en
   `setTimeout` i bakgrunnen — service workeren blir drept. Den eneste veien til
   et varsel på et framtidig klokkeslett UTEN en egen push-server er
   Notification Triggers (`showTrigger` + `TimestampTrigger`): et varsel som
   planlegges på OS-nivå og fyres av Android selv om appen er helt lukket.
   Støttes det ikke, faller vi tilbake på et varsel + lyd mens appen er åpen, og
   sier tydelig fra i grensesnittet at appen da må stå på. Ærlig framfor stille
   svikt: en baketimer som ikke ringer er verre enn ingen timer. */

function varslingStottes() { return typeof Notification !== 'undefined' && 'serviceWorker' in navigator; }
function planlagteVarslerStottes() { return varslingStottes() && 'showTrigger' in Notification.prototype; }

async function beOmVarsling() {
  if (typeof Notification === 'undefined') return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try { return await Notification.requestPermission(); } catch (e) { return 'denied'; }
}

/* Planlegg et OS-nivå varsel som fyrer selv om appen er lukket. */
async function planleggVarsel(t) {
  if (!planlagteVarslerStottes() || Notification.permission !== 'granted') return;
  let reg; try { reg = await navigator.serviceWorker.ready; } catch (e) { return; }
  try {
    await reg.showNotification('Forge Bakery', {
      tag: 'baketimer-' + t.id, body: t.navn,
      icon: 'icons/icon-192-v4.png', badge: 'icons/icon-192-v4.png',
      vibrate: [300, 120, 300, 120, 300], requireInteraction: true, renotify: true,
      showTrigger: new TimestampTrigger(t.slutt),
      data: { stegId: t.stegId || null, timerId: t.id }
    });
  } catch (e) {}
}

/* Vis varselet MED EN GANG (brukes når appen er åpen og timeren går ut, og
   planlagte varsler ikke støttes). Samme tag, så det aldri dobles. */
async function visVarselNaa(t) {
  if (!varslingStottes() || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker.ready;
    await reg.showNotification('Forge Bakery', {
      tag: 'baketimer-' + t.id, body: t.navn, icon: 'icons/icon-192-v4.png', badge: 'icons/icon-192-v4.png',
      vibrate: [300, 120, 300, 120, 300], requireInteraction: true,
      data: { stegId: t.stegId || null, timerId: t.id }
    });
  } catch (e) {}
}

async function avlysVarsel(id) {
  if (!varslingStottes()) return;
  let reg; try { reg = await navigator.serviceWorker.ready; } catch (e) { return; }
  for (const opt of [{ tag: 'baketimer-' + id, includeTriggered: true }, { tag: 'baketimer-' + id }]) {
    try { (await reg.getNotifications(opt)).forEach(n => n.close()); return; } catch (e) {}
  }
}

/* Alarmen skal RINGE, ikke pippe én gang og gi seg. Denne spiller et kort
   triplett-pip + vibrasjon, og kalles gjentatte ganger av sekund-tikken så
   lenge en timer står i alarm — helt til brukeren skrur den av. */
let _lydCtx = null, _alarmTeller = 0;
function alarmLyd() {
  try { if (navigator.vibrate) navigator.vibrate([400, 150, 400]); } catch (e) {}
  try {
    _lydCtx = _lydCtx || new (window.AudioContext || window.webkitAudioContext)();
    const ctx = _lydCtx; if (ctx.state === 'suspended') ctx.resume();
    [0, 0.26, 0.52].forEach(dt => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square'; o.frequency.value = 880;
      o.connect(g); g.connect(ctx.destination);
      const t0 = ctx.currentTime + dt;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.28, t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
      o.start(t0); o.stop(t0 + 0.22);
    });
  } catch (e) {}
}
function stoppLyd() { try { if (navigator.vibrate) navigator.vibrate(0); } catch (e) {} _alarmTeller = 0; }

function timerId() { return 't' + Date.now().toString(36) + Math.floor(Math.random() * 1e5).toString(36); }
/* Skjerm-wakelock: så lenge en timer går, holdes skjermen VÅKEN, så sekund-
   tikken og alarmen faktisk kjører. En PWA-timer stopper når skjermen slukner
   (nettleseren fryser fanen), og det er derfor varselet uteble «da telefonen
   gikk i svart». Wakelock er det eneste en app UTEN en push-tjeneste kan gjøre —
   den hindrer at skjermen slukner av seg selv. Låser du telefonen manuelt
   (av-knappen), slippes den likevel; da kan varselet utebli, og det sier appen
   ærlig fra om i timer-panelet. */
let _wakeLock = null;
/* Valget gjelder enheten, ikke kontoen: telefonen på benken, ikke PC-en på kontoret. */
const HOLDNOKKEL = 'forgebakery.v2.holdskjerm';
let _holdSkjerm = false, _wakeFeil = false, _wakeVenter = false;
try { _holdSkjerm = localStorage.getItem(HOLDNOKKEL) === '1'; } catch (e) {}
async function settHoldSkjerm(paa) {
  _holdSkjerm = paa; _wakeFeil = false;
  try { localStorage.setItem(HOLDNOKKEL, paa ? '1' : '0'); } catch (e) {}
  render();
}
async function oppdaterWakeLock() {
  if (!('wakeLock' in navigator)) return;
  /* Prosess-skjermen leses med deig på fingrene. Er baket i gang, skal den ikke
     slukne mellom to steg, enten en timer går eller ikke. */
  const iGang = S.skjerm === 'prosess' && (S.handlelisteOk || Object.keys(S.stegKvitt || {}).length > 0);
  const paa = _holdSkjerm || (S.timere || []).length > 0 || iGang;
  if (_wakeVenter) return;
  _wakeVenter = true;
  const feilFoer = _wakeFeil;
  try {
    if (paa && !_wakeLock && document.visibilityState === 'visible') {
      _wakeLock = await navigator.wakeLock.request('screen');
      _wakeFeil = false;
      _wakeLock.addEventListener('release', () => { _wakeLock = null; });
    } else if (!paa && _wakeLock) {
      await _wakeLock.release(); _wakeLock = null;
    }
  } catch (e) { _wakeLock = null; _wakeFeil = true; }
  _wakeVenter = false;
  if (feilFoer !== _wakeFeil && S.skjerm === 'innst') render();
}

/* ---------- Varsel på låst telefon ----------
   Serverkoden i varsel/ sender når et steg eller en timer er klar. Appen eier
   planen: hver gang den endrer seg, sendes hele planen på nytt og erstatter den
   forrige. Planen gjelder alle telefonene på kontoen, timerne bare denne.

   `forgebakery.v2.varsel` er enhetens eget: hvem den er meldt inn for, og hva
   som sist ble sendt. Den synkes ikke. */
const VARSEL_LAGER = 'forgebakery.v2.varsel';
let _varselFeil = null, _varselKlar = null, _varselSender = false, _varselUr = null, _varselProve = null;
function varselEnhet() {
  try { const v = JSON.parse(localStorage.getItem(VARSEL_LAGER)), b = Sky.bruker(); return v && b && v.uid === b.id ? v : null; } catch (e) { return null; }
}
function settVarselEnhet(v) { try { localStorage.setItem(VARSEL_LAGER, JSON.stringify(v)); } catch (e) {} }
const erIphone = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const naaKjede = () => kjede(S, regn(S), S.ferdigMs != null ? S.ferdigMs : standardFerdig());

/* Melder telefonen inn. Kalles ved trykk første gang, og stille ved oppstart
   etterpå: Google bytter adressen av og til. */
async function meldInnVarsel() {
  if (typeof Sky === 'undefined' || !Sky.bruker() || typeof Notification === 'undefined' || Notification.permission !== 'granted') return false;
  if (!(await Sky.varselStottes())) return false;
  try {
    const token = await Sky.varselToken(), v = varselEnhet(), b = Sky.bruker();
    if (!token || !b) return false;
    if (v && v.token === token) return true;
    const svar = await Sky.sendVarsel({ token });
    if (svar.feil) { _varselFeil = svar.feil; return false; }
    settVarselEnhet({ uid: b.id, token, plan: (v && v.plan) || '[]', timere: '[]' });
    _varselFeil = null;
    return true;
  } catch (e) { _varselFeil = 'Telefonen lot seg ikke melde på varsler. Prøv igjen.'; return false; }
}
async function varslePlan(paa) {
  if (paa) {
    const svar = await beOmVarsling();
    if (svar !== 'granted') { oppdater(); return; }
    if (!(await meldInnVarsel())) { _varselFeil = _varselFeil || 'Denne nettleseren støtter ikke varsler når appen er lukket.'; render(); return; }
    // Uten et valgt tidspunkt flytter planen seg med døgnet. Et varsel trenger et fast.
    if (S.ferdigMs == null) S.ferdigMs = standardFerdig();
  }
  S.varselPlan = paa; oppdater();
}
/* Lås telefonen og kjenn etter: eneste sikre måten å vite at det virker. */
async function proveVarsel() {
  _varselProve = 'Sender …'; render();
  const svar = (await meldInnVarsel()) ? await Sky.sendVarsel({ gruppe: 'prove', poster: [{ id: 'prove', tekst: 'Varslene virker.', tid: Date.now() + 15000 }] }) : { feil: _varselFeil || 'Telefonen er ikke meldt på varsler.' };
  _varselProve = svar.feil || 'Lås telefonen nå. Varselet kommer om omtrent 15 sekunder.'; render();
}

/* Sender planen og timerne når de er endret siden sist. Kalles etter hver
   opptegning, og venter til trykkingen har gitt seg. */
function sjekkVarsler() {
  if (_varselUr || _varselSender || !varselEnhet() && !S.varselPlan) return;
  _varselUr = setTimeout(() => { _varselUr = null; sendVarsler(); }, 1500);
}
async function sendVarsler() {
  if (_varselUr) { clearTimeout(_varselUr); _varselUr = null; }
  // Flettes først: en enhet som har ligget i skuffen, skal ikke sende en gammel plan.
  if (_varselSender || !kanSynke()) return;
  const uid = Sky.bruker().id, v = varselEnhet() || { uid, token: null, plan: '[]', timere: '[]' };
  let steg = [];
  if (S.varselPlan) {
    const K = naaKjede();
    // Glemt på: et bak som var ferdig for lenge siden, skal ikke varsle om neste.
    if (K.length && +K[K.length - 1].tid < Date.now() - 6 * 3600000) { S.varselPlan = false; lagre(); }
    else steg = K.filter(s => !stegGjort(s.id)).slice(0, 40).map(s => ({ id: String(s.id).slice(0, 60), tekst: ('Nå: ' + s.navn).slice(0, 160), tid: Math.round(+s.tid / 60000) * 60000 }));
  }
  const timere = v.token ? (S.timere || []).filter(t => !t.ringt).slice(0, 40).map(t => ({ id: t.id, tekst: (t.navn + ': tiden er ute').slice(-160), tid: t.slutt })) : [];
  _varselSender = true;
  let feilet = null;
  for (const [navn, poster] of [['plan', steg], ['timere', timere]]) {
    const avtrykk = JSON.stringify(poster);
    if (avtrykk === v[navn]) continue;
    const svar = await Sky.sendVarsel({ gruppe: navn, poster });
    if (svar.feil) { feilet = svar; break; }
    v[navn] = avtrykk;
    if (Sky.bruker() && Sky.bruker().id === uid) settVarselEnhet(v);
  }
  _varselSender = false;
  const foer = _varselFeil; _varselFeil = feilet ? feilet.feil : null;
  if (foer !== _varselFeil) render();
  if (feilet && feilet.midlertidig && navigator.onLine !== false) _varselUr = setTimeout(() => { _varselUr = null; sendVarsler(); }, 60000);
}
addEventListener('online', () => sjekkVarsler());
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && _varselUr) sendVarsler(); });

/* Kan flytt.js sende denne enheten til den nye adressen? Svarer 'inn', 'ut' eller null (ikke ennå).
   Med `gaa` meldes telefonen av varsler her, så den ikke ringer dobbelt når den meldes på igjen der. */
window.FB_KAN_FLYTTE = async gaa => {
  if (typeof Sky === 'undefined' || !Sky.klar() || !Sky.sesjonSjekket()) return null;
  if (gaa) { await Promise.race([Sky.glemVarsel(), new Promise(f => setTimeout(f, 4000))]); return 'inn'; }
  const bareHer = () => lesAnon().poster.length || (S.timere || []).length || alleBilder(S).some(x => x.b.data && !x.b.sti);
  if (bareHer()) return null;
  if (Sky.status().tilstand === 'utlogget') return (S.loggListe || []).length || lagretUid() ? null : 'ut';
  if (!kanSynke() || S.varselPlan || _varselSender) return null;
  lagre();
  await Sky.skyvNaa(tilSky(S));
  return Sky.status().tilstand === 'lagret' && !bareHer() ? 'inn' : null;
};

/* Kortet på Prosess: varsel på telefonen først, kalenderen som reserve. */
const PC_VARSEL = 'Varslene kommer på denne PC-en så lenge nettleseren kjører. Slå dem på i appen på telefonen også, så får du dem der.';
function tegnPaaminnelse(K) {
  const naa = Date.now(), igjen = K.filter(s => +s.tid > naa && !stegGjort(s.id));
  if (!igjen.length) return null;
  const boks = h('div', { class: 'info-boks', style: 'margin-top:10px' }), hjelp = t => h('div', { class: 'hjelpetekst', style: 'margin-top:6px' }, t);
  const paa = S.varselPlan && !!varselEnhet();
  if (_varselKlar === null && typeof Sky !== 'undefined') { _varselKlar = false; Sky.varselStottes().then(j => { if (j) { _varselKlar = true; render(); } }); }
  if (paa) {
    boks.appendChild(h('div', { style: 'display:flex;align-items:center;gap:10px' },
      h('div', { style: 'flex:1;min-width:0;font-size:.86rem;line-height:1.45' }, h('b', null, (erPC.matches ? 'PC-en' : 'Telefonen') + ' varsler deg ved hvert steg. '), 'Neste: ' + igjen[0].navn + ', ' + klokke(igjen[0].tid) + '.'),
      h('button', { class: 'btn', onClick: () => varslePlan(false) }, 'Slå av')));
    boks.appendChild(h('button', { class: 'btn btn-full', style: 'margin-top:8px', onClick: proveVarsel }, 'Send et prøvevarsel'));
    boks.appendChild(hjelp(h('span', { role: 'status' }, _varselProve || (erPC.matches ? PC_VARSEL : 'Varslene kommer også når telefonen er låst. Den må ha nett.'))));
  } else if (typeof Notification !== 'undefined' && Notification.permission === 'denied') {
    boks.appendChild(hjelp('Varsler er slått av for appen. Slå dem på i innstillingene for å få varsel ved hvert steg.'));
  } else if (typeof Notification !== 'undefined' && _varselKlar) {
    boks.appendChild(h('button', { class: 'btn btn-primary btn-full', onClick: () => varslePlan(true) }, 'Varsle meg ved hvert steg'));
    boks.appendChild(hjelp(erPC.matches ? PC_VARSEL : 'Telefonen varsler også når den er låst.'));
  } else if (erIphone() && typeof Sky !== 'undefined' && Sky.varselErUte()) {
    boks.appendChild(hjelp('Vil du ha varsel ved hvert steg? Trykk Del i Safari, velg «Legg til på Hjem-skjerm», og åpne appen derfra.'));
  }
  if (_varselFeil) boks.appendChild(h('div', { class: 'varsel', role: 'status', style: 'margin-top:8px' }, _varselFeil));
  boks.appendChild(h('button', { class: 'btn btn-full', style: 'margin-top:10px', onClick: () => lastNedPlan(K) }, 'Legg planen i kalenderen'));
  return boks;
}

async function startTimer(navn, minutter, stegId) {
  const tillat = await beOmVarsling();
  const t = { id: timerId(), navn: navn || 'Timer', slutt: Date.now() + Math.round(minutter * 60000), stegId: stegId || null, ringt: false };
  S.timere = (S.timere || []).concat([t]);
  if (tillat === 'granted') { planleggVarsel(t); meldInnVarsel().then(sjekkVarsler); }
  oppdaterWakeLock();
  oppdater();
}
function avbrytTimer(id) {
  S.timere = (S.timere || []).filter(t => t.id !== id);
  avlysVarsel(id);
  stoppLyd();               // stopp vibrasjon/alarm med en gang
  oppdaterWakeLock();
  oppdater();
}
function justerTimer(id, deltaMin) {
  const t = (S.timere || []).find(x => x.id === id); if (!t) return;
  t.slutt = Math.max(Date.now() + 1000, t.slutt + deltaMin * 60000);
  t.ringt = false;
  avlysVarsel(id).then(() => planleggVarsel(t));
  oppdater();
}

function timerTekst(ms) {
  if (ms <= 0) return 'ferdig';
  const s = Math.round(ms / 1000), t = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sek = s % 60;
  if (t > 0) return t + ' t ' + String(m).padStart(2, '0') + ' min';
  return String(m).padStart(2, '0') + ':' + String(sek).padStart(2, '0');
}

/* Tikker hvert sekund: oppdaterer nedtellings-tekstene i DOM-en (ikke full
   re-render, som ville stjålet fokus), og driver alarmen. Alarmen LOOPER så
   lenge en utgått timer ikke er skrudd av — det var nettopp det som manglet:
   før ga den én kort lyd og ga seg selv. */
let _timerTikk = null;
function tikkTimere() {
  const now = Date.now();
  let nyRing = false, alarmerer = false;
  (S.timere || []).forEach(t => {
    const tekst = t.slutt <= now ? 'ferdig' : timerTekst(t.slutt - now);
    // querySelectorAll: samme timer kan vises både i topplinja og i panelet.
    document.querySelectorAll('[data-timer="' + t.id + '"]').forEach(el => { el.textContent = tekst; });
    if (now >= t.slutt && !t.kvittert) {
      alarmerer = true;
      if (!t.ringt) {
        t.ringt = true; nyRing = true;
        if (!planlagteVarslerStottes()) visVarselNaa(t);
      }
    }
  });
  // Ring hvert 3. sekund så lenge noe alarmerer.
  if (alarmerer) { if (_alarmTeller % 3 === 0) alarmLyd(); _alarmTeller++; }
  else _alarmTeller = 0;
  // Full re-render bare når en NY timer nettopp gikk av — da må topplinja og
  // panelet vise «Skru av»-knappen.
  if (nyRing) { lagre(); render(); }
}

function initTimere() {
  /* Uten Notification-API (iOS Safari i fane, eldre nettlesere) skal timerne
     LIKEVEL telle ned og ringe i appen — bare OS-varslene mangler. Før
     returnerte vi her, så tikken aldri startet: timere kunne legges til, men
     sto frosset og ringte aldri (teknisk review 01.08). */
  const harVarsel = typeof Notification !== 'undefined';
  const now = Date.now();
  // Rydd bort timere som gikk ut for mer enn en time siden; behold nye/pågående.
  S.timere = (S.timere || []).filter(t => t && isFinite(t.slutt) && t.slutt > now - 3600000);
  S.timere.forEach(t => {
    if (now >= t.slutt) t.ringt = true;                 // alt utgått: ikke pip på nytt ved lasting
    else if (harVarsel && Notification.permission === 'granted') planleggVarsel(t);   // re-arm etter omstart
  });
  if (_timerTikk == null) _timerTikk = setInterval(tikkTimere, 1000);
  // Wakelock slippes automatisk når fanen skjules — hent den igjen når appen
  // kommer fram, så lenge en timer fortsatt går.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') oppdaterWakeLock();
  });
  oppdaterWakeLock();
  // Trykk på varselet åpner prosess-skjermen på riktig steg.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', e => {
      if (e.data && e.data.type === 'timer-klikk') {
        S.skjerm = 'prosess';
        if (e.data.stegId) { S.aktivStegId = e.data.stegId; S.aktivSteg = 0; }
        // Trykk på varselet = «jeg tar den» → skru av alarmen for den timeren.
        if (e.data.timerId) { S.timere = (S.timere || []).filter(t => t.id !== e.data.timerId); stoppLyd(); }
        oppdater();
      }
    });
  }
}

/* ---------- Start ---------- */
if (typeof Sky !== 'undefined' && Sky.klar()) {
  let folkFor = null;               // prikken på kontobildet: søknadene hentes én gang per innlogging, og når appen hentes fram
  let synkFor = null;
  Sky.paaEndring(() => {
    const hvem = naaKonto();
    if (hvem !== synkFor) { synkFor = hvem; _harHentetNed = false; _synkOk = false; taOverEnheten(hvem); }
    slippInn(); render(); if (Sky.bruker()) synkVedInnlogging(); visTilgang();
    const styrer = Sky.erAdmin() ? Sky.bruker().id : null;
    if (styrer !== folkFor) { folkFor = styrer; folk.data = null; if (styrer) hentFolk(); }
  });
  addEventListener('hashchange', visTilgang);
  Sky.paaForeldet(() => { _harHentetNed = false; synkVedInnlogging(); });
  /* Hentes appen fram igjen, sjekkes skyen på nytt.
     Uten dette skjedde nedhentingen bare ved oppstart, og en enhet som lå åpen
     ville aldri se at et bak var slettet på en annen — den ville tvert imot
     dytte sin egen (uten gravsteinen) opp igjen ved neste endring, og
     gjenopplive posten. */
  const hentFram = () => {
    if (document.visibilityState !== 'visible') return;
    if (!Sky.bruker()) { Sky.sjekkTilgang(true); return; }
    _harHentetNed = false;
    synkVedInnlogging();
    if (Sky.erAdmin() && !folk.jobber && !skriver()) hentFolk();
  };
  document.addEventListener('visibilitychange', hentFram);
  addEventListener('online', hentFram);
  /* Appen kan stå synlig på PC-en mens det loggføres på telefonen. Da skjer
     ingen av hendelsene over, så her spørres skyen med jevne mellomrom. Skriver
     noen i et felt, venter det til feltet er forlatt. */
  const skriver = () => { const e = document.activeElement; return !!e && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName); };
  let sjekker = false;
  const sjekkSkyen = async () => {
    if (sjekker || document.visibilityState !== 'visible' || navigator.onLine === false || skriver()) return;
    sjekker = true;
    try {
      if (!Sky.bruker()) { if (Sky.status().tilstand === 'venter') await Sky.sjekkTilgang(true); }
      else if (await Sky.harNytt() && !skriver()) { _harHentetNed = false; await synkVedInnlogging(); }
    } finally { sjekker = false; }
  };
  setInterval(sjekkSkyen, 20000);
  addEventListener('focus', sjekkSkyen);
}
render();
lesDelelenke();
// Baketimere: rydd utgåtte, re-arm pågående varsler, og start sekund-tikken.
try { initTimere(); } catch (e) {}
// Grunntilstand i historikken, så første tilbaketrykk har noe å falle tilbake på.
try { history.replaceState({ skjerm: S.skjerm }, ''); } catch (e) {}
/* Testkroken. `flettLogg` er eksponert fordi den er ren og fordi den er den
   viktigste funksjonen i appen å ha dekket: det er den som gjør at bakeloggen
   ikke kan forsvinne i en synk. */
window.__FB = { planStart: () => naaKjede().start.getTime(), planSomIcs, rensOppskrift, lagDelelenke, S, render, oppdater, flettLogg, oppskriftAvtrykk, tilSky, startTimer, justerTimer, avbrytTimer };
})();
