# Forge Bakery på Firebase

Prosjekt `forge-bakery`, adresse https://bakery.forgeas.no. `forge-bakery.web.app` sendes videre dit av `js/flytt.js` når alt på enheten er lagret i skyen. Den gamle utgaven (GitHub Pages fra `master` + Supabase, se `SUPABASE.md`) står urørt ved siden av.

## Slik henger det sammen
- `js/sky.js` er det eneste laget som snakker med Firebase. Datamodellen står øverst i fila.
- `firestore.rules` og `storage.rules` avgjør hvem som får gjøre hva. Appen skjuler bare knapper.
- `verktoy/bygg.js` lager `dist/` med bare filene appen trenger, og stempler versjonen.
- `js/vendor/firebase.js` bygges med `npm install && npm run sdk` i `verktoy/`.

## Tilgang
En Google-konto slipper inn når `tilgang/{epost}` finnes (små bokstaver). Den som har `admin: true`, styrer hvem som slipper inn, i Admin på forgeas.no (gjelder alle appene). «Hvem har tilgang» i kontomenyen og gamle lenker til `#tilgang` går dit. Den første admin-en legges inn for hånd i Firebase-konsollen; appen kan ikke lage flere.

Nye trykker «Be om tilgang», og søknaden ligger i `foresporsler/{uid}`. Skriptet `verktoy/invitasjon.gs` i btoreid/gavelisten går på eierens Google-konto, sender e-post om nye søknader og sletter avslåtte kontoer uten bak. Appen er alltid bare for inviterte, så det finnes ingen bryter her.

## Slette konto
En bruker kan slette kontoen sin selv under Innstillinger. Appen ber om ny Google-bekreftelse, og reglene krever at innloggingen er under ti minutter gammel. Den som er admin, kan ikke slette seg selv i appen. `personvern.html` og `vilkar.html` beskriver hva som lagres og hvor lenge; endres lagringen, må de følge med.

## Trygghet mot tap
- Hvert bak er et eget dokument. At et bak mangler på en enhet, sletter ingenting.
- Slettede bak kan hentes tilbake i 30 dager. Reglene stopper tømming før det.
- En nyere utgave i skyen blir aldri overskrevet av en eldre.
- Firestore kopieres daglig, og bøtta tar vare på slettede og overskrevne filer i 30 dager.

## Varsler til låst telefon
- `varsel/` er den eneste serverkoden: `varselPlan` tar imot planen fra appen, Cloud Tasks venter, og `varselSend` sender til telefonene gjennom Firebase Cloud Messaging. Reglene og grensene står i `varsel/kjerne.js`.
- Telefonene ligger i `varsler/{uid}`, som bare serverkoden kan lese og skrive. Utlogging fjerner telefonen, sletting av kontoen fjerner dokumentet.
- Koden legges ut for hånd fra Cloud Shell: `bash verktoy/varsel-oppsett.sh`. `bash verktoy/varsel-kontroll.sh` ser etter at alt virker. Utleggingen fra GitHub har bevisst ikke tilgang til det. `VARSEL_ER_UTE` i `js/sky.js` viser eller skjuler knappen i appen.
- Kostnadsvakten stopper køen og stenger `varselPlan` når kostnadsgrensen er nådd (`verktoy/kostnadsvakt-varsel.py` la til det).

## Utlegging
`.github/workflows/deploy.yml` legger ut uten lagret nøkkel (Workload Identity Federation).

## Test
`tester/test-varsel.js` trenger `npm install` i `varsel/`.

`npm run emulator` i `verktoy/`, så `node tester/kjor-alle.js`. `FB_EKSPORT=<mappe>` bruker en ekte eksport i overføringstesten. Eksporter er private og skal ikke inn i repoet.
