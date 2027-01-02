/* Lys eller mørk visning. Lastes før siden tegnes, så den ikke blinker i feil farge.
   Valget gjelder denne enheten. Uten valg følges enheten. */
window.Tema = (() => {
  const NOKKEL = 'forgebakery-tema', media = matchMedia('(prefers-color-scheme: dark)');
  const valgt = () => { try { const t = localStorage.getItem(NOKKEL); return t === 'lys' || t === 'mork' ? t : ''; } catch (e) { return ''; } };
  function bruk() {
    const t = valgt() || (media.matches ? 'mork' : 'lys');
    document.documentElement.dataset.tema = t;
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = t === 'mork' ? '#0f0f0f' : '#ffffff';
  }
  media.addEventListener('change', () => { bruk(); if (window.__FB) window.__FB.render(); });
  bruk();
  return { valgt, velg(t) { try { if (t) localStorage.setItem(NOKKEL, t); else localStorage.removeItem(NOKKEL); } catch (e) {} bruk(); } };
})();
