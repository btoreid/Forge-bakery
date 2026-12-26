#!/usr/bin/env bash
# Setter opp og legger ut varseltjenesten (varsel/). Kjøres fra Cloud Shell av en eier av prosjektet.
# Kan kjøres på nytt: alt som finnes fra før, beholdes. Kostnadsvakten skal være utvidet først.
set -euo pipefail
cd "$(dirname "$0")/.."
P=forge-bakery R=europe-west1 SA=varsel@forge-bakery.iam.gserviceaccount.com
VAKT=serviceAccount:kostnadsvakt@gavelisten-58317.iam.gserviceaccount.com
rolle() { # navn, tittel, rettigheter
  gcloud iam roles describe "$1" --project $P >/dev/null 2>&1 ||
    gcloud iam roles create "$1" --project $P --title "$2" --permissions "$3" --stage GA >/dev/null
}
gi() { gcloud projects add-iam-policy-binding $P --member "$1" --role "$2" --condition None >/dev/null; }

echo "1/5 Tjenester"
gcloud services enable cloudfunctions.googleapis.com run.googleapis.com cloudbuild.googleapis.com \
  artifactregistry.googleapis.com cloudtasks.googleapis.com eventarc.googleapis.com pubsub.googleapis.com \
  cloudbilling.googleapis.com fcm.googleapis.com fcmregistrations.googleapis.com firebaseinstallations.googleapis.com --project $P

echo "2/5 Kontoen serverkoden kjører som"
gcloud iam service-accounts describe $SA --project $P >/dev/null 2>&1 ||
  { gcloud iam service-accounts create varsel --project $P --display-name "Varsler (serverkode)"; sleep 10; }
rolle varselSender "Send varsler" cloudmessaging.messages.create
gi serviceAccount:$SA projects/$P/roles/varselSender
gi serviceAccount:$SA roles/datastore.user
gi serviceAccount:$SA roles/cloudtasks.enqueuer
gcloud iam service-accounts add-iam-policy-binding $SA --project $P --member serviceAccount:$SA --role roles/iam.serviceAccountUser >/dev/null

echo "3/5 Kostnadsvaktens tilgang til å stoppe køen"
rolle kostnadsstoppKo "Kostnadsstopp: varselkøen" cloudtasks.queues.get,cloudtasks.queues.pause,cloudtasks.queues.resume
rolle kostnadsstoppRun "Kostnadsstopp: varselPlan" run.services.getIamPolicy,run.services.setIamPolicy
gi $VAKT projects/$P/roles/kostnadsstoppKo

echo "4/5 Legger ut"
(cd varsel && npm ci --no-audit --no-fund >/dev/null)
npx -y firebase-tools@14.27.0 deploy --only functions:varsel --project $P --force

echo "5/5 Bare køen kan starte varselSend, og bare stoppen kan stenge varselPlan"
gcloud run services add-iam-policy-binding varselsend --project $P --region $R --member serviceAccount:$SA --role roles/run.invoker >/dev/null
gcloud run services add-iam-policy-binding varselplan --project $P --region $R --member $VAKT --role projects/$P/roles/kostnadsstoppRun >/dev/null
echo FERDIG
