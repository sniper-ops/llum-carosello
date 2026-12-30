# llum collettivo · Monta il carosello

Online: https://sniper-ops.github.io/llum-carosello/

Pagina web statica (un solo `index.html`, niente build) con cui il cliente o il team monta un carosello Instagram scegliendo tra foto e video, e lo manda a Giacomo su WhatsApp con un codice e la lista dei file in ordine.

Ora contiene una sola scheda, Open Sound Festival 2026: 51 video in 4:3 (`os`). Le schede precedenti sono nella cronologia di git. La UX del montaggio viene dal "Tavolo luminoso C2C26".

## Struttura

- `index.html`: tutto il tool (HTML, CSS, JS in un file). Nessuna risorsa esterna.
- `assets/`: logo e simbolo di llum collettivo, font del sito (Apfel Grotezk), icona e immagine per le anteprime dei link.
- `m/`: anteprime web di foto e video (non sono gli originali).
- `tools/make_previews.py`: crea le anteprime da una cartella e stampa la riga da aggiungere a `SETS`.

Per provarlo in locale: `python3 -m http.server` dentro la cartella e apri http://localhost:8000.

## Come funziona

- `SETS` (dentro lo script): una voce per scheda. Campi:
  - `label` nome della scheda, `ev` titolo nel messaggio WhatsApp, `items` elenco elementi.
  - opzionali: `ar` formato delle slide (larghezza/altezza, default 0.8 = 4:5; Open Sound 1.3333 = 4:3), `pr` formato delle foto se diverso dalle slide, `kick` riga sopra il titolo.
- Elementi: `{id, code, fn, v, r, img, vid}`, più i facoltativi `g` (titolo del gruppo nella griglia), `nm` (cosa si vede), `d` (durata) e `cut` (il video già tagliato, usato nell'anteprima Instagram):
  - `fn` nome file originale (finisce nel messaggio), `r` formato larghezza/altezza, `img`/`vid` percorsi delle anteprime.
- Per una scheda nuova: `tools/make_previews.py` stampa la voce già completa (campi espliciti), da incollare in `SETS`.
- Slide: `{id, h, x, y, z}`. `h` = 'L' / 'R' per le due metà di una foto divisa (si spostano sempre in coppia); `x`, `y` = inquadratura 0-100; `z` = zoom 1-2.2 (non sulle foto divise). Massimo 20 slide.
- Proposte: più caroselli per scheda, `{id, title, at, seq}`. Si salvano, aggiornano, duplicano, rinominano, riordinano, eliminano. `BASE` è la proposta aperta nel montaggio. Aprendo un'altra proposta o partendo da zero, il lavoro non salvato diventa una "Bozza".
- Messaggio WhatsApp (`message()`): titolo, codice `LL-XXXX`, nome proposta, lista numerata con metà, inquadratura e zoom. `parseMsg()` rilegge lo stesso testo e ricostruisce la proposta ("Incolla una proposta"). Se cambi il formato del messaggio, cambia anche `parseMsg()`.
- Link (`linkFor()` / `readLink()`): "Copia link" mette scheda, nome e slide dopo il `#` dell'indirizzo. Chi lo apre riceve una copia tra le sue proposte, aperta nel montaggio. Gli `id` delle foto non vanno cambiati, o i link vecchi smettono di funzionare.
- Salvataggio nel browser (localStorage): `llum-car-<scheda>` montaggio, `llum-prop-<scheda>` proposte, `llum-set7` scheda aperta, `llum-bw` dimensione slide. Le proposte condivise stanno invece nell'archivio, qui sotto.

## Archivio condiviso

- `archivio/`: un Cloudflare Worker (`worker.js`) con database D1 (`schema.sql`). L'indirizzo va in `API` in `index.html`; se è vuoto il tool usa solo le proposte locali.
- Si entra con un link `#entra=...` (vale anche il vecchio `#team=...`), che salva il codice nel browser. I codici sono due, segreti del Worker, mai nel repo: `CODE` (team: modifica ed elimina tutto) e `CODE_GUEST` (cliente: vede tutte le proposte delle schede in `GUEST_SETS`, ne aggiunge, e modifica o elimina solo quelle create dal suo browser, riconosciuto da `x-me`).
- Le proposte si riscaricano ogni 15 secondi. Se due persone cambiano la stessa, la seconda viene salvata a parte. Quelle eliminate restano nel database con `del = 1`.

## Identità

Presa da llumcollettivo.eu: cornice nera, grigi neutri, nessun colore, nessun angolo tondo. Apfel Grotezk per tutto, senza corsivi (scelta di Giacomo). L'anteprima (`.ig`) fa eccezione: imita un post nell'app di Instagram in tema scuro, con font di sistema. I cursori hanno l'inclinazione delle "ll" del logo.

## Da sapere

- Le anteprime sono a bassa risoluzione: le cartelle di consegna vanno fatte dagli originali sul Mac.
