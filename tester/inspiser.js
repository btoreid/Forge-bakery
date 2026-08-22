/* Ett batchet inspeksjonsrunde for /impeccable polish: alle skjermene, mobil og
   desktop, med EKTE beregnede farger fra DOM-en — ikke gjettet fra CSS-kilden. */
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROT = path.resolve(__dirname, '..');
const MIME = { '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.json':'application/json',
  '.webmanifest':'application/manifest+json', '.png':'image/png', '.woff2':'font/woff2' };
const srv = http.createServer((req,res)=>{
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROT,p);
  if (!f.startsWith(ROT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('nope'); }
  const b = fs.readFileSync(f);
  res.writeHead(200, {'Content-Type': MIME[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});
  res.end(b);
}).listen(8123);

const SKJERMER = ['Brød','Deig','Forferment','Autolyse','Tid','Prosess','Logg','Oppslag'];
const OUT = __dirname + '/polish-skjermbilder';
fs.mkdirSync(OUT, { recursive: true });

const PROBE = () => {
  const rel = c => { const s=c/255; return s<=0.03928 ? s/12.92 : Math.pow((s+0.055)/1.055,2.4); };
  const lum = ([r,g,b]) => 0.2126*rel(r)+0.7152*rel(g)+0.0722*rel(b);
  const parse = s => { const m=(s||'').match(/[\d.]+/g); return m ? m.slice(0,3).map(Number).concat(m[3]!==undefined?[+m[3]]:[1]) : null; };
  const over = (fg,bg) => { const a=fg[3]; return [0,1,2].map(i=>fg[i]*a+bg[i]*(1-a)).concat([1]); };
  const ratio = (f,b) => { const l1=lum(f),l2=lum(b); const [h,l]=l1>l2?[l1,l2]:[l2,l1]; return (h+0.05)/(l+0.05); };
  const bgOf = el => { let n=el;
    while (n && n !== document.documentElement) {
      const c = parse(getComputedStyle(n).backgroundColor);
      if (c && c[3] > 0) { if (c[3] === 1) return c; const under = bgOf(n.parentElement||document.body); return over(c, under); }
      n = n.parentElement;
    } return [255,255,255,1]; };

  const kontrast = [], smaa = [], avkuttet = [];
  document.querySelectorAll('#innhold *, .topp *, .bunnlinje *, .bunnmeny *').forEach(el => {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.opacity === '0') return;
    const direkte = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (direkte) {
      const fg0 = parse(st.color), bg = bgOf(el);
      if (fg0) {
        const fg = fg0[3] < 1 ? over(fg0, bg) : fg0;
        const px = parseFloat(st.fontSize), w = parseInt(st.fontWeight)||400;
        const stor = px >= 24 || (px >= 18.66 && w >= 700);
        const krav = stor ? 3 : 4.5, rr = ratio(fg,bg);
        if (rr < krav) kontrast.push({ sel: el.className||el.tagName, txt: el.textContent.trim().slice(0,32),
          ratio: +rr.toFixed(2), krav, px: +px.toFixed(1), w });
        if (px < 10) smaa.push({ sel: el.className||el.tagName, txt: el.textContent.trim().slice(0,26), px: +px.toFixed(1) });
      }
    }
    if (el.scrollWidth > el.clientWidth + 1 && st.overflowX !== 'auto' && st.overflowX !== 'scroll')
      avkuttet.push({ sel: el.className||el.tagName, txt: el.textContent.trim().slice(0,26), scroll: el.scrollWidth, klient: el.clientWidth });
  });

  const maal = [];
  document.querySelectorAll('button, a, input, select, textarea, [role=button]').forEach(el => {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
    let w = r.width, h = r.height;
    const af = getComputedStyle(el, '::after');
    if (af && af.content !== 'none' && af.position === 'absolute') {
      const ins = ['top','right','bottom','left'].map(s => parseFloat(af[s])||0);
      if (ins.some(v => v < 0)) { h += -ins[0] + -ins[2]; w += -ins[1] + -ins[3]; }
    }
    if (Math.min(w,h) < 44) maal.push({ sel: el.className||el.tagName, txt:(el.textContent||'').trim().slice(0,20),
      w:+w.toFixed(0), h:+h.toFixed(0) });
  });

  return { kontrast, smaa, avkuttet, maal,
    sideOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    bodyScrollW: document.documentElement.scrollWidth, vw: window.innerWidth };
};

(async () => {
  /* Resten av suita peker hardt paa /opt/pw-browsers/chromium (miljoet der de
     ble skrevet). Den finnes ikke paa en Windows-maskin, og der ligger den
     playwright selv lastet ned. Prov repoets vei forst, fall tilbake paa
     playwrights egen — saa kjorer fila begge steder. */
  const egen = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(fs.existsSync(egen) ? { executablePath: egen } : {});
  const rapport = {};
  for (const [navn, vp] of [['mobil',{width:390,height:844}], ['smal',{width:320,height:720}], ['desktop',{width:1280,height:900}]]) {
    const page = await browser.newPage({ viewport: vp, deviceScaleFactor: 2 });
    await page.addInitScript(() => { window.__FB_TEST_INGEN_PORT = true; });
    const feil = [];
    page.on('pageerror', e => feil.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type()==='error') feil.push('console: ' + m.text().slice(0,160)); });
    await page.goto('http://localhost:8123/');
    await page.waitForTimeout(500);
    rapport[navn] = { feil, skjermer: {} };
    for (const s of SKJERMER) {
      try { await page.click(`#bunnmeny button:has-text("${s}")`, { timeout: 3000 }); }
      catch (e) { rapport[navn].skjermer[s] = { error: 'kunne ikke klikke' }; continue; }
      await page.waitForTimeout(350);
      rapport[navn].skjermer[s] = await page.evaluate(PROBE);
      if (navn !== 'smal') await page.screenshot({ path: `${OUT}/${navn}-${s.replace(/ø/g,'o')}.png` });
    }
    await page.close();
  }
  await browser.close(); srv.close();
  fs.writeFileSync(__dirname + '/polish-rapport.json', JSON.stringify(rapport,null,1));

  for (const [vpn, v] of Object.entries(rapport)) {
    console.log('\n════ ' + vpn.toUpperCase() + ' ════');
    if (v.feil.length) console.log('  JS-FEIL:', [...new Set(v.feil)].slice(0,4));
    const agg = { kontrast:new Map(), smaa:new Map(), avkuttet:new Map(), maal:new Map() };
    let overflow = [];
    for (const [s, d] of Object.entries(v.skjermer)) {
      if (d.error) { console.log('  ' + s + ': ' + d.error); continue; }
      if (d.sideOverflow) overflow.push(`${s} (${d.bodyScrollW}px > ${d.vw})`);
      for (const k of ['kontrast','smaa','avkuttet','maal'])
        (d[k]||[]).forEach(x => { const key = JSON.stringify(x); if(!agg[k].has(key)) agg[k].set(key,{x,skjermer:new Set()}); agg[k].get(key).skjermer.add(s); });
    }
    if (overflow.length) console.log('  SIDE-OVERFLOW:', overflow.join(', '));
    for (const [k, tittel] of [['kontrast','KONTRAST under AA'],['avkuttet','AVKUTTET tekst'],['maal','TRYKKFLATE < 44px'],['smaa','TEKST < 10px']]) {
      const rows = [...agg[k].values()];
      console.log(`  ${tittel}: ${rows.length}`);
      rows.slice(0, k==='smaa'?6:10).forEach(r => console.log('    ', JSON.stringify(r.x), '←', [...r.skjermer].join(',')));
    }
  }
})().catch(e => { console.error(e); srv.close(); process.exit(1); });
