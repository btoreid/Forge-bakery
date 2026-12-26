#!/usr/bin/env python3
"""Utvider arbeidsflyten «kostnadsvakt» så stoppen også gjelder serverkoden i varsel/.

    python3 kostnadsvakt-varsel.py vakt.yaml

Endrer fila på plass. Resten av arbeidsflyten beholdes, og en fil som alt er utvidet, røres ikke.
"""
import sys

STEG = '''            - server:
                switch:
                  - condition: ${p!="forge-bakery"}
                    next: samle
            - serverstopp:
                try:
                  call: server
                  args: {p: "${p}", modus: "${modus}"}
                  result: v
                except:
                  as: e
                  steps:
                    - f3:
                        assign:
                          - feil: ${list.concat(feil, p+" server "+json.encode_to_string(e))}
            - servernotat:
                assign:
                  - gjort: ${list.concat(gjort, v)}
'''
UNDER = '''# Varslene i Forge Bakery: køen settes på pause, og adressen appen kaller, stenges for alle.
server:
  params: [p, modus]
  steps:
    - a:
        assign:
          - ko: ${"https://cloudtasks.googleapis.com/v2/projects/"+p+"/locations/europe-west1/queues/varselSend"}
          - tj: ${"https://run.googleapis.com/v2/projects/"+p+"/locations/europe-west1/services/varselplan"}
          - verb: ${if(modus=="stopp",":pause",":resume")}
          - beholdt: []
    - ko:
        try:
          call: http.post
          args: {url: "${ko+verb}", auth: {type: OAuth2}, body: {}}
        except:
          as: e
          steps:
            - k: {switch: [{condition: "${default(map.get(e,\\"code\\"),0)!=404}", raise: "${e}"}]}
    - hent:
        try:
          call: http.get
          args: {url: "${tj+\\":getIamPolicy\\"}", auth: {type: OAuth2}}
          result: pol
        except:
          as: e
          steps:
            - t: {switch: [{condition: "${default(map.get(e,\\"code\\"),0)!=404}", raise: "${e}"}]}
            - ingen: {return: "server ikke lagt ut"}
    - hver:
        for:
          value: b
          in: ${default(map.get(pol.body,"bindings"),[])}
          steps:
            - s:
                switch:
                  - condition: ${b.role!="roles/run.invoker"}
                    assign: [{beholdt: "${list.concat(beholdt, b)}"}]
    - aapne:
        switch:
          - condition: ${modus=="gjenopprett"}
            assign:
              - alle: {role: roles/run.invoker, members: [allUsers]}
              - beholdt: ${list.concat(beholdt, alle)}
    - sett:
        call: http.post
        args:
          url: ${tj+":setIamPolicy"}
          auth: {type: OAuth2}
          body: {policy: {bindings: "${beholdt}", etag: "${pol.body.etag}"}}
    - r: {return: "${\\"server \\"+modus}"}
'''

fil = sys.argv[1]
tekst = open(fil, encoding='utf-8').read()
if '\nserver:\n' in tekst:
    sys.exit('Alt utvidet')
anker = '            - samle:\n'
assert tekst.count(anker) == 1, 'Fant ikke stedet for det nye steget'
tekst = tekst.replace(anker, STEG + anker).rstrip('\n') + '\n' + UNDER
open(fil, 'w', encoding='utf-8').write(tekst)
print('Utvidet')
