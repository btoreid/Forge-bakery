/* Oppsettet av Firebase-prosjektet. Verdiene er offentlige: de peker på prosjektet, men gir ingen
   tilgang. Sikkerheten ligger i firestore.rules og storage.rules. */
window.FB_CONFIG = {
  apiKey: 'AIzaSyBhdMZxaALbrnmf3y79722He7c7KHLYGik',
  authDomain: 'bakery.forgeas.no',
  projectId: 'forge-bakery',
  storageBucket: 'forge-bakery.firebasestorage.app',
  messagingSenderId: '539437906249',
  appId: '1:539437906249:web:0175698755c77aa65f0298',
  /* Felles innlogging gjennom forgeas.no. Tom tekst slår den av. */
  dor: 'https://forgeas.no'
};
/* Fylles inn av verktoy/bygg.js ved utlegging. */
window.FB_VERSJON = null;
