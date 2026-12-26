/* Service workeren registreres etter load, så den aldri konkurrerer med appens
   egen oppstart. Relativ sti, så appen virker også fra en undermappe. */
if ('serviceWorker' in navigator) {
  var byttet = false, haddeArbeider = !!navigator.serviceWorker.controller;
  /* Byttes worker mens siden står åpen, kjører fanen kanskje halvgammel kode.
     Last om én gang, men ikke ved aller første installasjon. */
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (!haddeArbeider) { haddeArbeider = true; return; }
    if (byttet) return;
    byttet = true;
    location.reload();
  });
  addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      reg.update();
      // En installert app lastes sjelden på nytt. Se etter ny versjon når den hentes fram.
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') reg.update().catch(function () {});
      });
    }).catch(function () {});
  });
}
