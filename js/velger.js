// Appvelgeren: knappen med ni prikker i topplinjen, som viser appene den innloggede har tilgang til. Kopieres fra btoreid/forgeas og endres der, aldri i appen.
// Står alene, så en app som ikke bruker forge.js, kan bruke bare denne og velger.css: sett inn Velger.knapp() i topplinjen, og kall Velger.sett({ denne, apper }) når tilgangen er kjent.
// Navn, adresser og ikoner hentes fra forgeas.no/apper.json, så en ny app legges inn ett sted. Hvem som har hva, kommer fra personens egen rad i appens database.
'use strict';
(() => {
  const KILDE = 'https://forgeas.no/apper.json', LAGRET = 'apper', HJEM = 'https://forgeas.no/';
  const husk = v => { try { return v === undefined ? localStorage[LAGRET] : localStorage[LAGRET] = v; } catch { return ''; } };
  // Bare det som ser riktig ut, slipper gjennom, også når det kommer fra enhetens eget lager.
  const les = t => { try { return JSON.parse(t).filter(a => /^[a-z0-9-]{1,30}$/.test(a.id) && typeof a.navn === 'string' && a.navn.length <= 40 && /^https:\/\/[a-z0-9.-]+\//.test(a.url) && /^data:image\/svg\+xml[;,]/.test(a.ikon)); } catch { return []; } };
  let alle = les(husk() || '[]'), denne = '', har = [], hentet = false, panel, knappen;

  const mine = () => har === 'alle' ? alle : alle.filter(a => a.id === denne || har.includes(a.id));
  // Har man bare én app, er det ingenting å velge mellom, og knappen vises ikke.
  const vises = () => mine().length > 1;
  const knapp = () => `<button type="button" class="f-apper" data-f="apper" aria-label="Appene dine" title="Appene dine" aria-haspopup="true" aria-expanded="false"${vises() ? '' : ' hidden'}><svg viewBox="0 0 24 24" aria-hidden="true">${[5, 12, 19].map(y => [5, 12, 19].map(x => `<circle cx="${x}" cy="${y}" r="2.1"/>`).join('')).join('')}</svg></button>`;
  const vis = () => { document.querySelectorAll('[data-f=apper]').forEach(k => { k.hidden = !vises(); }); if (!vises()) lukk(); };

  async function hent() {
    if (hentet || !navigator.onLine) return; hentet = true;
    try { const r = await fetch(KILDE, { credentials: 'omit' }), t = r.ok ? await r.text() : ''; if (!les(t).length || t === husk()) return; alle = les(t); husk(t); vis(); } catch { /* uten nett brukes lista fra sist */ }
  }
  // apper: id-ene fra personens rad, eller 'alle' for den som styrer appene. Uten noe skjules knappen.
  function sett(v) { denne = v?.denne || ''; har = v?.apper === 'alle' ? 'alle' : (v?.apper || []).filter(Boolean); vis(); if (har.length) hent(); }

  // Setter et panel under knappen, høyrestilt. Står topplinjen fast, står panelet fast. Kontomenyen i forge.js bruker den samme.
  function fest(p, k) {
    const rot = document.documentElement, r = k.getBoundingClientRect(); let fast = false; for (let e = k; e && e !== rot; e = e.parentElement) fast ||= /fixed|sticky/.test(getComputedStyle(e).position);
    const h = Math.max(12, rot.clientWidth - r.right);
    Object.assign(p.style, { position: fast ? 'fixed' : 'absolute', top: r.bottom + 4 + (fast ? 0 : scrollY) + 'px', right: h + 'px', maxHeight: `calc(100dvh - ${Math.round(r.bottom + 16)}px)` });
    document.body.append(p); const ut = 12 - p.getBoundingClientRect().left; if (ut > 0) p.style.right = Math.max(12, h - ut) + 'px'; k.setAttribute('aria-expanded', 'true');
  }
  function lukk(fokus) { if (!panel) return; panel.remove(); panel = null; knappen.setAttribute('aria-expanded', 'false'); if (fokus && knappen.isConnected) knappen.focus(); }
  function aapne(k) {
    const lag = (navn, mer, ...barn) => { const e = Object.assign(document.createElement(navn), mer); e.append(...barn); return e; }, apper = mine();
    const lenke = a => { const e = lag('a', { href: a.url }, lag('img', { src: a.ikon, alt: '', width: 56, height: 56 }), lag('span', { textContent: a.navn }));
      if (a.id === denne) { e.setAttribute('aria-current', 'page'); e.addEventListener('click', h => { h.preventDefault(); lukk(true); }); } return e; };
    knappen = k; panel = lag('nav', { className: 'f-lag f-velger' }, lag('ul', {}, ...apper.map(a => lag('li', {}, lenke(a)))), lag('a', { className: 'hjem', href: HJEM, textContent: 'forgeas.no' }));
    panel.setAttribute('aria-label', 'Appene dine'); panel.style.setProperty('--kolonner', Math.min(3, apper.length)); fest(panel, k); panel.querySelector('a').focus({ preventScroll: true });
  }
  document.addEventListener('click', e => { const k = e.target.closest?.('[data-f=apper]'); if (k) return panel ? lukk() : aapne(k); if (panel && !panel.contains(e.target)) lukk(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') lukk(true); });
  document.addEventListener('focusin', e => { if (panel && !panel.contains(e.target) && !e.target.closest('[data-f=apper]')) lukk(); });
  // Kommer man tilbake med tilbakeknappen, skal panelet ikke stå åpent.
  addEventListener('pagehide', () => lukk()); addEventListener('popstate', () => lukk());
  window.Velger = { knapp, sett, fest, lukk };
})();
