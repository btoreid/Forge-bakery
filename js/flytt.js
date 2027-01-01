/* Appen har flyttet til bakery.forgeas.no. Gamle lenker sendes til samme sted der.
   Nettleseren deler ikke lagring mellom adresser, så selve appen venter til alt er i skyen,
   til ingen timer går, og til en bakeplan med varsler er ferdig. De andre sidene sendes med en gang. */
(function () {
'use strict';
const NY = 'https://bakery.forgeas.no';
const gammel = ['forge-bakery.web.app', 'forge-bakery.firebaseapp.com'].includes(location.hostname);
const start = { sok: location.search, hash: location.hash };      // før appen rydder i adressen
window.FB_FLYTTET = /[?&]ny\b/.test(location.search);
if (!gammel) return;
if (!/^\/(index\.html)?$/.test(location.pathname)) { location.replace(NY + location.pathname + location.search + location.hash); return; }
let holder = false;
async function flytt() {
  if (holder || navigator.onLine === false || !window.FB_KAN_FLYTTE) return;
  holder = true;
  try {
    const hvem = await window.FB_KAN_FLYTTE();                    // 'inn' | 'ut' | null = ikke ennå
    if (hvem) {
      await fetch(NY + '/manifest.webmanifest', { mode: 'no-cors', cache: 'no-store' });
      if (hvem === 'inn') await window.FB_KAN_FLYTTE(true);
      const sok = start.sok + (hvem === 'inn' ? (start.sok ? '&' : '?') + 'ny' : '');
      /* Invitasjonskoden fjernes fra adressen når appen starter, og ligger på enheten til den er brukt. */
      let hash = start.hash;
      if (!hash || /^#inn=/.test(hash)) { const k = localStorage.getItem('forgebakery.inn'); hash = k ? '#inn=' + k : ''; }
      location.replace(NY + '/' + sok + hash);
      return;
    }
  } catch (e) {}
  holder = false;
}
let n = 0;
const ur = setInterval(() => { flytt(); if (++n > 20) clearInterval(ur); }, 1500);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') flytt(); });
addEventListener('online', flytt);
})();
