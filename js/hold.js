// «Hold inne»: en knapp som må holdes til den er full før noe skjer. Står alene, uten forge.js. Se felles/HOLD.md.
// Sett data-hold på en vanlig knapp. Klikk stoppes her, og når knappen er holdt ut, får den ett klikk, så resten av koden er som før.
(() => {
  'use strict';
  if (window.Hold) return;
  const TID = 1200, SLARK = 12, rolig = matchMedia('(prefers-reduced-motion:reduce)'), naa = () => performance.now();
  let h = null, sperr = null, fram = null, hjelp = null, tips = null, klokke, sistPeker = -1e4, sistTast = -1e4, sistHjelp = -1e4; const ko = new Set();
  const knapp = e => e.target instanceof Element ? e.target.closest('[data-hold]') : null, stopp = e => { e.preventDefault(); e.stopImmediatePropagation(); }, paa = (t, f) => addEventListener(t, f, true);

  // Den lille boksen ved knappen. Den ligger inne i vinduet som er åpent, ellers leser ikke skjermleseren den.
  const tipsBort = () => { clearTimeout(klokke); tips?.remove(); tips = null; };
  const si = (el, tekst, ms = 4000, over = false) => {
    tipsBort(); const t = tips = document.createElement('div'); t.className = 'f-holdtips'; t.setAttribute('role', 'status'); t.setAttribute('popover', 'manual'); (el.closest('dialog') || document.body).append(t); t.showPopover?.();
    // Teksten kommer litt etter boksen. Kommer de samtidig, blir den ofte ikke lest opp.
    setTimeout(() => { if (tips !== t) return; if (!el.isConnected) return tipsBort(); t.textContent = tekst; const k = el.getBoundingClientRect(), b = t.getBoundingClientRect();
      t.style.left = Math.max(8, Math.min(innerWidth - b.width - 8, k.left + (k.width - b.width) / 2)) + 'px'; 
      const o = k.top - b.height - 8, u = k.bottom + 8; t.style.top = ((over ? o > 8 : u + b.height > innerHeight - 8) ? o : u) + 'px'; }, 40);
    klokke = setTimeout(tipsBort, ms);
  };
  const vink = el => si(el, el.dataset.holdTekst || 'Hold knappen inne');

  const ledig = () => { const k = [...ko]; ko.clear(); k.forEach(f => { try { f(); } catch (x) { console.error(x); } }); };
  const start = (el, o) => { tipsBort(); hjelp = null; h = { el, tekst: el.textContent, t: naa(), ...o }; el.setAttribute('data-holdes', ''); tikk(); };
  const slutt = () => { const { el } = h; cancelAnimationFrame(h.ramme); h = null; el.removeAttribute('data-holdes'); el.style.removeProperty('--hold'); ledig(); };
  const ferdig = () => {
    const { el, tast, sluppet } = h; cancelAnimationFrame(h.ramme); h = null; tipsBort();
    // Er fingeren eller tasten fortsatt nede, skal resten av trykket ikke treffe det som kommer fram når vinduet lukkes.
    if (!tast || !sluppet) sperr = { tast, t: naa() }; if (!tast && sluppet) aapne();
    fram = el; el.click(); fram = null; ledig(); setTimeout(() => { if (h?.el !== el) { el.removeAttribute('data-holdes'); el.style.removeProperty('--hold'); } }, 300);
  };
  const aapne = () => { const s = sperr; s.t = naa(); setTimeout(() => { if (sperr === s) sperr = null; }, 300); };
  // Gjelder holdet fortsatt? Nei hvis knappen er borte, har fått ny tekst, er dekket av noe annet, eller fingeren har glidd av.
  const gjelder = () => {
    const { el, x, y } = h; if (!el.isConnected || el.disabled || el.textContent !== h.tekst) return false; if (h.tast) return document.activeElement === el;
    const k = el.getBoundingClientRect(); return x > k.left - SLARK && x < k.right + SLARK && y > k.top - SLARK && y < k.bottom + SLARK && [[x, y], [k.x + k.width / 2, k.y + k.height / 2]].some(p => el.contains(document.elementFromPoint(...p)));
  };
  const tikk = () => {
    if (!gjelder()) return slutt();
    const del = Math.min(1, (naa() - h.t) / TID); h.el.style.setProperty('--hold', rolig.matches ? Math.floor(del * 4) / 4 : del.toFixed(3));
    if (del === 1 && !h.full) { h.full = true; if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(25); if (!('holdSlipp' in h.el.dataset)) return ferdig(); si(h.el, 'Slipp knappen', 4000, true); }
    h.ramme = requestAnimationFrame(tikk);
  };
  const slipp = () => { const { el, full } = h; if (!gjelder()) return slutt(); h.sluppet = true; if (full) return ferdig(); slutt(); vink(el); };

  paa('pointerdown', e => {
    // Et trykk uten type eller uten bredde kommer fra en skjermleser som VoiceOver eller TalkBack, og kan ikke holdes.
    if (!e.pointerType || (e.pointerType !== 'pen' && !e.width && !e.height) || (e.pointerType === 'mouse' && e.width === 1 && !e.pressure)) { sistHjelp = naa(); return; } sistPeker = naa(); sperr = null; if (h) return slutt(); tipsBort();
    const el = knapp(e); if (el && !el.disabled && !e.button && !e.ctrlKey && e.isPrimary) start(el, { id: e.pointerId, x: e.clientX, y: e.clientY });
  });
  paa('pointermove', e => { if (h && h.id === e.pointerId) { h.x = e.clientX; h.y = e.clientY; } });
  paa('pointerup', e => { if (h && h.id === e.pointerId) slipp(); else if (sperr && !sperr.tast) aapne(); });
  paa('pointercancel', e => { if (h && h.id === e.pointerId) slutt(); else if (sperr && !sperr.tast) aapne(); });
  // Langt trykk på telefon skal ikke åpne nettleserens meny.
  paa('contextmenu', e => { if (h || sperr || (knapp(e) && e.pointerType && e.pointerType !== 'mouse')) e.preventDefault(); });

  paa('keydown', e => {
    if (sperr?.tast) { if (e.repeat && e.code === sperr.tast) { sperr.t = naa(); return stopp(e); } sperr = null; }
    if (h) { if (h.tast === e.code) return stopp(e); slutt(); }
    if (e.key !== 'Enter' && e.key !== ' ') return; sistTast = naa(); const el = knapp(e); if (!el) return;
    // Holdes tasten fra før knappen kom fram, teller det ikke.
    stopp(e); if (!e.repeat && !el.disabled) start(el, { tast: e.code });
  });
  paa('keyup', e => { if (sperr?.tast === e.code) { sperr = null; stopp(e); } else if (h?.tast === e.code) { stopp(e); slipp(); } else if (e.key === ' ' && knapp(e)) stopp(e); });

  paa('click', e => {
    if (sperr && e.isTrusted && naa() - sperr.t < 3000) return stopp(e);
    const el = knapp(e); if (!el || el === fram) return;
    if (naa() - sistHjelp > 1000 && (e.detail || naa() - Math.max(sistPeker, sistTast) < 1000)) { stopp(e); if (!tips) vink(el); return; }
    // Skjermlesere og stemmestyring sender bare et klikk. De bekrefter med ett til, tidligst etter et sekund. Da slippes klikket deres fram.
    const t = naa(), igjen = hjelp?.el === el && hjelp.tekst === el.textContent && t - hjelp.t < 1e4;
    if (igjen && t - hjelp.t > 1000) { hjelp = null; return tipsBort(); } stopp(e);
    if (!igjen) { hjelp = { el, t, tekst: el.textContent }; si(el, 'Trykk én gang til for å bekrefte', 1e4); }
  });

  const bryt = () => { if (h) slutt(); sperr = null; };
  addEventListener('blur', bryt); document.addEventListener('visibilitychange', () => { if (document.hidden) bryt(); }); paa('scroll', tipsBort); addEventListener('resize', tipsBort);
  paa('focusin', e => { const el = knapp(e); if (el && !el.hasAttribute('aria-describedby')) el.setAttribute('aria-description', 'Hold inne'); });

  // holder: noen holder en knapp nå. etter(f): kjører f med en gang, eller når knappen er sluppet. Samme f kjøres bare én gang.
  window.Hold = { get holder() { return !!h; }, etter(f) { if (h) ko.add(f); else f(); } };
})();
