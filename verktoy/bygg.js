/* Lager dist/: bare filene appen trenger. Dokumenter, tester og V1 legges ikke ut.
   Versjonen stemples i config.js, så appen kan vise hva den kjører. */
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');
const ROT = path.resolve(__dirname, '..'), UT = path.join(ROT, 'dist');
const FILER = ['index.html', 'personvern.html', 'vilkar.html', 'sw.js', 'manifest.webmanifest', 'robots.txt', 'css/style-v2.css', 'css/velger.css', 'css/hold.css', 'css/fonts',
  'icons', 'js/flytt.js', 'js/tema.js', 'js/vendor/firebase.js', 'js/config.js', 'js/data.js', 'js/engine.js', 'js/sky.js', 'js/velger.js', 'js/hold.js', 'js/app-v2.js', 'js/start.js'];
fs.rmSync(UT, { recursive: true, force: true });
for (const f of FILER) fs.cpSync(path.join(ROT, f), path.join(UT, f), { recursive: true });
fs.rmSync(path.join(UT, 'icons/kilde-ikon.png'), { force: true });   // råfila til ikonene, 850 kB ingen trenger
let commit = process.env.GITHUB_SHA || '';
try { commit = commit || execSync('git rev-parse HEAD', { cwd: ROT }).toString().trim(); } catch (e) {}
const c = path.join(UT, 'js/config.js');
const foer = fs.readFileSync(c, 'utf8');
const etter = foer.replace('window.FB_VERSJON = null;', 'window.FB_VERSJON = ' + JSON.stringify({ tid: Date.now(), commit: commit.slice(0, 7) }) + ';');
if (etter === foer) throw new Error('Fant ikke versjonslinja i config.js');
fs.writeFileSync(c, etter);
/* Alt index.html og service workeren peker på, må finnes i dist. */
const html = fs.readFileSync(path.join(UT, 'index.html'), 'utf8'), sw = fs.readFileSync(path.join(UT, 'sw.js'), 'utf8');
const trengs = [...html.matchAll(/(?:src|href)="([^"#]+)"/g)].map(m => m[1])
  .concat([...sw.matchAll(/'((?:js|css|icons)\/[^']+|manifest\.webmanifest|index\.html)'/g)].map(m => m[1]));
const mangler = [...new Set(trengs)].filter(f => !fs.existsSync(path.join(UT, f)));
if (mangler.length) throw new Error('Mangler i dist: ' + mangler.join(', '));
console.log('dist/ er klar, ' + commit.slice(0, 7));
