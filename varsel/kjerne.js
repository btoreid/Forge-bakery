/* Reglene for varslene, uten Google-tjenester, så de kan testes for seg.

   varsler/{uid} er det eneste som lagres:
     enheter  { enhetId: { token, sett } }   telefonene som skal ringe
     rev      { gruppe: nummer }              hvilken plan som gjelder nå
     dag, antall                              dagens forbruk, til grensen under

   En oppgave i køen bærer nummeret på planen den hører til. Endres planen, øker
   nummeret, og de gamle oppgavene gjør ingenting når de kommer fram. */
'use strict';

const MAKS_POSTER = 40;          // steg i én plan
const MAKS_PER_DAG = 400;        // varsler én bruker kan legge i kø per døgn
const MAKS_KALL_PER_DAG = 300;
const MAKS_ENHETER = 5;
const LENGST_FRAM = 14 * 24 * 3600 * 1000;
const FOR_SENT = 45 * 60 * 1000; // et varsel som er eldre enn dette, er bare støy

class Feil extends Error { constructor(kode, tekst) { super(tekst); this.kode = kode; } }
const tekst = (v, n) => typeof v === 'string' && v.length > 0 && v.length <= n;

function les(b, naa) {
  if (!b || typeof b !== 'object') throw new Feil('invalid-argument', 'Mangler innhold');
  if (typeof b.enhet !== 'string' || !/^[a-z0-9]{8,40}$/.test(b.enhet)) throw new Feil('invalid-argument', 'Ugyldig enhet');
  if (b.token !== undefined && b.token !== null && !tekst(b.token, 2000)) throw new Feil('invalid-argument', 'Ugyldig token');
  const ut = { enhet: b.enhet, token: b.token, gruppe: null, poster: [] };
  if (b.gruppe !== undefined) {
    if (!['plan', 'timere', 'prove'].includes(b.gruppe)) throw new Feil('invalid-argument', 'Ugyldig gruppe');
    if (!Array.isArray(b.poster) || b.poster.length > MAKS_POSTER) throw new Feil('invalid-argument', 'For mange steg');
    ut.gruppe = b.gruppe === 'plan' ? 'plan' : b.gruppe + '_' + b.enhet;
    for (const p of b.poster) {
      if (!p || !tekst(p.id, 60) || !tekst(p.tekst, 160) || !Number.isInteger(p.tid)) throw new Feil('invalid-argument', 'Ugyldig steg');
      if (p.tid > naa && p.tid < naa + LENGST_FRAM) ut.poster.push({ id: p.id, tekst: p.tekst, tid: p.tid });
    }
  }
  return ut;
}

/* Tar imot en plan. `db` er Firestore, `ko` legger én oppgave i køen. */
async function planlegg(bruker, innhold, { db, ko, naa = Date.now() }) {
  if (!bruker || bruker.leverandor !== 'google.com' || !bruker.bekreftet || !bruker.epost) throw new Feil('unauthenticated', 'Ikke innlogget');
  const b = les(innhold, naa);
  if (!(await db.doc('tilgang/' + bruker.epost.toLowerCase()).get()).exists) throw new Feil('permission-denied', 'Ingen tilgang');
  const ref = db.doc('varsler/' + bruker.uid), dag = new Date(naa).toISOString().slice(0, 10);

  const rev = await db.runTransaction(async t => {
    const d = (await t.get(ref)).data() || {};
    const enheter = { ...d.enheter }, revs = { ...d.rev }, samme = d.dag === dag;
    const antall = (samme ? d.antall || 0 : 0) + b.poster.length, kall = (samme ? d.kall || 0 : 0) + 1;
    if (antall > MAKS_PER_DAG || kall > MAKS_KALL_PER_DAG) throw new Feil('resource-exhausted', 'Dagens grense er nådd');
    if (b.token === null) { delete enheter[b.enhet]; delete revs['timere_' + b.enhet]; delete revs['prove_' + b.enhet]; }
    if (b.token) {
      // Samme telefon kan få ny enhet-id. Da skal den ikke ringe dobbelt.
      for (const k of Object.keys(enheter)) if (enheter[k].token === b.token && k !== b.enhet) delete enheter[k];
      enheter[b.enhet] = { token: b.token, sett: naa };
      Object.keys(enheter).sort((x, y) => enheter[y].sett - enheter[x].sett).slice(MAKS_ENHETER)
        .forEach(k => { delete enheter[k]; delete revs['timere_' + k]; delete revs['prove_' + k]; });
    }
    /* Klokka, ikke en teller: slettes dokumentet og lages på nytt, skal en gammel
       oppgave aldri kunne treffe et nytt nummer. */
    if (b.gruppe) revs[b.gruppe] = Math.max(naa, (revs[b.gruppe] || 0) + 1);
    t.set(ref, { enheter, rev: revs, dag, antall, kall, endret: naa });
    return b.gruppe ? revs[b.gruppe] : 0;
  });

  await Promise.all(b.poster.map(p => ko({ uid: bruker.uid, gruppe: b.gruppe, rev, id: p.id, tekst: p.tekst, tid: p.tid }, p.tid)));
  return { antall: b.poster.length };
}

const DOED = /registration-token-not-registered|invalid-registration-token|mismatched-credential/;

/* Sender ett varsel. `sendTil(token, data)` kaster med `code` når det feiler. */
async function send(o, { db, sendTil, naa = Date.now() }) {
  if (naa - o.tid > FOR_SENT) return 'for sent';
  const ref = db.doc('varsler/' + o.uid), d = (await ref.get()).data();
  if (!d || !d.rev || d.rev[o.gruppe] !== o.rev) return 'utgått';
  const alle = d.enheter || {};
  const egen = o.gruppe === 'plan' ? null : o.gruppe.slice(o.gruppe.indexOf('_') + 1);
  const mottakere = Object.keys(alle).filter(k => !egen || k === egen);
  const data = { id: o.id, tekst: o.tekst, tid: String(o.tid), type: egen ? o.gruppe.split('_')[0] : 'steg' };
  const doede = [], forbigaaende = []; let sendt = 0;
  await Promise.all(mottakere.map(async k => {
    try { await sendTil(alle[k].token, data); sendt++; }
    catch (e) { (DOED.test(String(e && e.code)) ? doede : forbigaaende).push(k); }
  }));
  if (doede.length) await db.runTransaction(async t => {
    const x = (await t.get(ref)).data(); if (!x) return;
    const enheter = { ...x.enheter };
    doede.forEach(k => { if (enheter[k] && enheter[k].token === alle[k].token) delete enheter[k]; });
    t.update(ref, { enheter });
  });
  // Et nytt forsøk ville ringt på nytt på telefonene som alt fikk varselet.
  if (forbigaaende.length && !sendt) throw new Error('Varselet kom ikke fram, prøver igjen');
  return 'sendt ' + sendt;
}

module.exports = { planlegg, send, Feil, MAKS_POSTER, MAKS_PER_DAG };
