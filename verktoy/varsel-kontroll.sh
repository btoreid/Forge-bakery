#!/usr/bin/env bash
# Kontrollerer varseltjenesten i drift. Kjøres fra Cloud Shell.
#   varsel-kontroll.sh         adressene, køen og et kall uten mottaker
#   varsel-kontroll.sh stopp   prøver kostnadsvaktens stopp og gjenåpning (appen er nede et par minutter)
set -uo pipefail
P=forge-bakery R=europe-west1 U=https://europe-west1-forge-bakery.cloudfunctions.net
svar() { curl -s -o /dev/null -w "%{http_code}" -XPOST -H 'content-type: application/json' -d '{"data":{}}' "$U/$1"; }
status() {
  echo "$1: varselPlan $(svar varselPlan), varselSend $(svar varselSend)," \
    "kø $(gcloud tasks queues describe varselSend --project $P --location $R --format='value(state)')," \
    "siden $(curl -s -o /dev/null -w '%{http_code}' https://$P.web.app/)"
}
status "I drift (skal være 401, 403, RUNNING, 200)"
if [ "${1:-}" = stopp ]; then
  for modus in stopp gjenopprett; do
    gcloud workflows run kostnadsvakt --project gavelisten-58317 --location $R \
      --data "{\"modus\":\"$modus\",\"prosjekter\":[\"$P\"]}" --format='value(state,result,error.payload)'
    sleep 25
    status "Etter $modus"
  done
else
  gcloud tasks create-http-task --project $P --queue varselSend --location $R --url $U/varselSend \
    --oidc-service-account-email varsel@$P.iam.gserviceaccount.com --oidc-token-audience $U/varselSend \
    --header 'content-type: application/json' --format='value(name.basename())' \
    --body-content "{\"data\":{\"uid\":\"finnes-ikke\",\"gruppe\":\"plan\",\"rev\":1,\"tid\":$(date +%s)000}}"
  sleep 20
  gcloud logging read 'resource.labels.service_name=("varselsend" OR "varselplan")' --project $P --freshness 5m --limit 15 \
    --format='value(timestamp,resource.labels.service_name,severity,httpRequest.status,textPayload)'
fi
