/* To funksjoner i europe-west1:
     varselPlan  tar imot planen fra appen og legger ett varsel per steg i køen
     varselSend  kalles av køen når et steg er klart, og sender til telefonene
   Reglene står i kjerne.js. Taket på instanser gjør at misbruk ikke kan bli dyrt. */
'use strict';
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onTaskDispatched } = require('firebase-functions/v2/tasks');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getFunctions } = require('firebase-admin/functions');
const { getMessaging } = require('firebase-admin/messaging');
const { planlegg, send, Feil } = require('./kjerne');

initializeApp();
const REGION = 'europe-west1';
// En sjettedels kjerne: selv om noen hamrer løs døgnet rundt, blir det rundt en dollar i døgnet.
const FELLES = { region: REGION, memory: '256MiB', cpu: 'gcf_gen1', concurrency: 1, timeoutSeconds: 30, serviceAccount: 'varsel@' };

exports.varselPlan = onCall({ ...FELLES, maxInstances: 2, cors: ['https://forge-bakery.web.app', 'https://forge-bakery.firebaseapp.com', 'https://bakery.forgeas.no'] }, async req => {
  const t = req.auth && req.auth.token;
  try {
    return await planlegg(t && { uid: req.auth.uid, epost: t.email, bekreftet: t.email_verified === true, leverandor: t.firebase && t.firebase.sign_in_provider }, req.data, {
      db: getFirestore(),
      ko: (o, tid) => getFunctions().taskQueue('locations/' + REGION + '/functions/varselSend').enqueue(o, { scheduleTime: new Date(tid), dispatchDeadlineSeconds: 30 })
    });
  } catch (e) {
    if (e instanceof Feil) throw new HttpsError(e.kode, e.message);
    console.error(e); throw new HttpsError('internal', 'Varslene ble ikke lagt i kø');
  }
});

exports.varselSend = onTaskDispatched({ ...FELLES, maxInstances: 1, retryConfig: { maxAttempts: 3, minBackoffSeconds: 10 }, rateLimits: { maxConcurrentDispatches: 1, maxDispatchesPerSecond: 10 } }, async req => {
  console.log(await send(req.data, {
    db: getFirestore(),
    // Bare data: service workeren viser varselet, og «high» vekker en låst telefon.
    sendTil: (token, data) => getMessaging().send({ token, data, webpush: { headers: { Urgency: 'high', TTL: '1800' } } })
  }));
});
