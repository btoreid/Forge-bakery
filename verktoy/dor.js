// Felles innlogging gjennom forgeas.no, for alle Forge-appene. Kopieres fra btoreid/forgeas og endres der, aldri i appen.
// Appen får Googles bevis fra forgeas.no og logger inn i sitt eget prosjekt med det. Databasen, reglene og brukeren er de samme som før.
// Virker ikke kapselen (bro.html) på forgeas.no, er `oppe` false, og appen bruker sin egen innlogging.
// Tom adresse slår det av. Som app på Hjem-skjermen på iPhone er det alltid av, for der deles ikke lageret med forgeas.no.
export function dor(adresse) {
  const paa = !!adresse && !navigator.standalone, vent = ms => new Promise(r => setTimeout(r, ms)), feil = (t, code) => Object.assign(Error(t), { code });
  let kapsel, oppe = false, nr = 0, fra = 0, vindu, avbryt = () => {};
  const aapne = () => kapsel ||= new Promise(ok => { const r = Object.assign(document.createElement('iframe'), { src: adresse + '/bro.html', title: 'Innlogging', hidden: true, tabIndex: -1 }); r.onload = () => ok(r); document.body.append(r); });
  async function spor(hva, ms) {
    const til = Date.now() + ms, r = await Promise.race([aapne(), vent(ms)]); if (!r) return null;
    return new Promise(ok => {
      const min = ++nr, slutt = d => { removeEventListener('message', hor); clearTimeout(frist); ok(d); }, frist = setTimeout(() => slutt(null), til - Date.now());
      const hor = e => { if (e.source !== r.contentWindow || e.origin !== adresse || e.data?.forge !== 1 || e.data.nr !== min) return; oppe = true; slutt(e.data.bevis); };
      addEventListener('message', hor); r.contentWindow.postMessage({ forge: 1, nr: min, ...hva }, adresse);
    });
  }
  // Har man logget ut her, skal ikke et gammelt bevis logge en inn igjen, heller ikke når forgeas.no ikke fikk beskjed.
  const ut = () => { try { return +localStorage.dorut || 0; } catch { return 0; } };
  return {
    get oppe() { return oppe; },
    // Beviset som ligger klart, eller null. Spør aldri brukeren om noe.
    async stille() { if (!paa || !navigator.onLine) return null; const b = await spor({}, 2500); return b && b.laget > ut() ? b.token : null; },
    // Åpner vinduet. Må kalles rett fra et klikk, og bare når `oppe` er true.
    hent() {
      const start = Date.now(); avbryt(); try { vindu?.close(); } catch { /* Google kan ha kuttet forbindelsen til vinduet */ }
      vindu = open(adresse + '/inn.html', '_blank', 'popup,width=480,height=720'); if (!vindu) throw feil('Nettleseren stoppet vinduet', 'auth/popup-blocked');
      fra ||= start; // Blir man ferdig i vinduet fra et tidligere trykk, gjelder det også.
      return new Promise((ok, nei) => { let av = false; avbryt = () => { av = true; nei(feil('Nytt forsøk', 'auth/cancelled-popup-request')); };
        // Like lenge som beviset lever. Den som må finne passord og kode først, bruker ofte flere minutter, og på telefonen står appen stille imens.
        (async () => { while (!av && Date.now() - start < 9e5) { await vent(500); const b = await spor({}, 2000); if (!av && b && b.laget >= fra) { av = true; return ok(b.token); } } if (!av) nei(feil('Ingen svar', 'auth/popup-closed-by-user')); })(); });
    },
    // Ved utlogging og når kontoen slettes, før siden lastes på nytt.
    async glem() { if (!paa) return; try { localStorage.dorut = Date.now(); } catch { /* uten lager er det ingenting å huske */ } await spor({ glem: true }, 1500); }
  };
}

// Limet mellom forgeas.no og appens egen Firebase-innlogging.
// inne(): er noen logget inn. medBevis(token): logger inn i appens eget prosjekt med signInWithCredential.
export function dorInn(adresse, { inne, medBevis }) {
  const D = dor(adresse); let proevd = false;
  const husk = (lager, k, v) => { try { v ? lager()[k] = v : delete lager()[k]; } catch { /* uten lager gjelder det bare nå */ } }, har = (lager, k) => { try { return !!lager()[k]; } catch { return false; } };
  // Virker ikke beviset i appens prosjekt, brukes appens egen innlogging resten av økten.
  const egen = () => har(() => sessionStorage, 'egeninn'), logg = t => medBevis(t).catch(e => { console.warn('Felles innlogging:', e.code); husk(() => sessionStorage, 'egeninn', '1'); throw e; });
  const merk = on => husk(() => localStorage, 'stilleinn', on ? '1' : '');
  return {
    // Kom man inn uten å trykke selv, sendes ingen forespørsel om tilgang før man ber om det. Huskes til man gjør noe selv.
    get avSegSelv() { return har(() => localStorage, 'stilleinn'); },
    selv: () => merk(false),
    // Kalles når ingen er logget inn. Har man nettopp logget inn på forgeas.no eller i en annen app, kommer man rett inn, og svaret er true.
    async rett() {
      if (proevd) return false; proevd = true; const t = egen() ? null : await D.stille();
      if (inne()) return true; if (!t) return false; merk(true); try { await logg(t); return true; } catch { merk(false); return false; }
    },
    // Må kalles rett fra klikket, for den åpner vinduet selv. Null betyr at appens egen innlogging skal brukes.
    fraKlikk() { merk(false); if (!D.oppe || egen()) return null; let t; try { t = D.hent(); } catch { return null; /* vinduet ble stoppet */ } return t.then(logg); },
    // Før utlogging og før kontoen slettes.
    async ut() { merk(false); await D.glem(); }
  };
}
