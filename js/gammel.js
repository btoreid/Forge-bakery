/* ============================================================
   FORGE BAKERY — henting fra den gamle kontoen (Supabase)
   ============================================================
   Leser, og bare leser. Den gamle appen og dataene der blir stående som de er.
   Passordet brukes i ett kall og lagres aldri.
   ============================================================ */
(function () {
'use strict';
const URL_ = 'https://xoripdwbghqlzbgxkfps.supabase.co';
const NOKKEL = 'sb_publishable_Ix7fTZ50hAco3SBAUAKeqA_TcgI5XIE';   // offentlig nøkkel

async function kall(sti, valg, token) {
  let svar;
  try {
    svar = await fetch(URL_ + sti, Object.assign({}, valg, {
      headers: Object.assign({ apikey: NOKKEL }, token ? { Authorization: 'Bearer ' + token } : {}, (valg && valg.headers) || {}),
      credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(45000)
    }));
  } catch (e) { throw new Error('Får ikke kontakt med den gamle skyen. Er du på nett?'); }
  if (!svar.ok) {
    if (svar.status === 400 && sti.indexOf('/auth/') === 0) throw new Error('Feil e-post eller passord for den gamle kontoen.');
    throw new Error('Den gamle skyen svarte med feil ' + svar.status + '.');
  }
  return svar;
}

/* Svarer {state, uid, hentBilde(sti), ferdig()}. */
async function aapne(epost, passord) {
  const inn = await (await kall('/auth/v1/token?grant_type=password', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: epost, password: passord })
  })).json();
  const token = inn.access_token, uid = inn.user && inn.user.id;
  if (!token || !uid) throw new Error('Den gamle kontoen svarte ikke som ventet.');
  const rader = await (await kall('/rest/v1/bakerstate?select=state,oppdatert&bruker_id=eq.' + encodeURIComponent(uid), {}, token)).json();
  return {
    uid,
    state: (Array.isArray(rader) && rader[0] && rader[0].state) || null,
    hentBilde: async sti => (await kall('/storage/v1/object/authenticated/bakebilder/' + sti.split('/').map(encodeURIComponent).join('/'), {}, token)).blob(),
    ferdig: () => kall('/auth/v1/logout?scope=local', { method: 'POST' }, token).catch(() => {})
  };
}
window.GammelSky = { aapne };
})();
