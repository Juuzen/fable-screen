# Product

<!-- impeccable:product-schema 1 -->

## Platform

web (PWA), più app desktop Electron (Windows, Linux) dalla fase 10

## Users

I GM di Fabula Ultima e i loro gruppi di gioco. Nato per la campagna del suo autore, è destinato alla distribuzione pubblica, forse anche a pagamento.

- **GM:** conduce la sessione dalla plancia del Master, in tempo reale, mentre gioca. Fuori dal combattimento sceglie quale scena mostrare (luogo, immagine o video, musica, testi) e la manda in onda; in battaglia applica danni, cure, status e azioni in pochi secondi senza interrompere il ritmo al tavolo.
- **Giocatori:** guardano il secondo schermo. Non interagiscono con l'app.

## Product Purpose

**Leaf Screen** è lo schermo di gioco del GM. Fuori dal combattimento fa da regia: scene a tutto schermo (immagini, gif, video in loop) organizzate per area, con la loro musica, dissolvenze incrociate tra una scena e l'altra e testi in sovrimpressione come il nome del luogo. In combattimento trasforma lo scontro di Fabula Ultima in una scena da JRPG: il GM tiene i conti sulla plancia, i giocatori vedono sprite, barre, numeri e sequenze d'azione animate. Il successo è un secondo schermo che accompagna tutta la sessione, e che resta veloce e affidabile da condurre per il GM.

## Positioning

Una regia per il tavolo da gioco: scene, musica e testi mandati in onda con un comando, più uno schermo di battaglia dedicato alle regole di Fabula Ultima (PV, PM, soglia di Crisi, i sei status). Plancia autorevole del GM e proiezione per i giocatori, con coreografia d'azione che ritarda lo stato visivo fino all'impatto.

## Operating Context

- Doppio schermo: plancia del Master (`#/master`) su un monitor, schermo giocatori (`#/display`) su un secondo, aperto dal Master con `window.open` e sincronizzato via BroadcastChannel.
- Due scenari da supportare entrambi:
  - **Tavolo dal vivo:** il Display su TV o proiettore, letto da giocatori seduti a distanza.
  - **Online:** la finestra Display condivisa in streaming (Discord, OBS) a giocatori remoti.
- Usato durante sessioni di gioco vere, con il GM che parla e decide mentre opera l'app.
- Offline-first (PWA); browser basati su Chromium (Chrome/Edge), necessari per i `.webm` con canale alpha.

## Capabilities and Constraints

- Regole tracciate: PV, PM, Crisi (`0 < PV ≤ floor(PV max / 2)`), KO. Status (Lento, Confuso, Debole, Scosso, Furente, Avvelenato) solo visivi. PI e turni non gestiti: il GM sceglie chi agisce.
- Fasi di battaglia: In preparazione (i giocatori vedono ancora la scena in onda) → In corso → Terminata (banner dell'esito) → Termina incontro.
- Informazioni sui nemici: nome, status, Crisi/KO sempre visibili; PV/PM solo se rivelati dal GM. Finestra nemici manuale o automatica.
- Azioni coreografate (avanzata, carica, effetto, impatto, ritorno) con effetti integrati (taglio, impatto, fuoco, ghiaccio, tuono, luce, ombra) oppure senza effetto grafico. Ogni bersaglio ha il proprio esito (PV, PM, status aggiunti o tolti). Il GM può agire anche senza attore (trappole, pozioni, correzioni): banner e numeri, nessun movimento.
- Salvataggio in `localStorage` versionato. Nessun annulla: le operazioni distruttive chiedono conferma e ogni valore si corregge con un'azione del GM.
- Le schede di Party e Nemici restano modificabili in battaglia e aggiornano subito chi è in campo.
- Stage logico 16:9 a 1920×1080, scalato alla finestra.
- UI localizzata: italiano predefinito, inglese. Codice in inglese.
- Rispetto di "riduci movimento" del sistema operativo.
- Temi: cinque stili, in finitura morbida o pixel, e sei tavolozze per plancia e schermo giocatori, plancia scura, chiara o come il computer.
- Libreria asset nel browser (IndexedDB, offline): immagini, video e audio caricati dalle schede, dalle scene o dalle sezioni Audio e Video, riutilizzabili ovunque. Sfondi anche video in loop; video come parti degli effetti composti nell'Effect Studio.
- Audio dallo schermo giocatori: musica della scena (parte con la battaglia, in loop), cambio brano dal vivo in dissolvenza, volumi separati di musica ed effetti, silenzia. Suoni per abilità, per effetto visivo e di sistema (colpo, cura, KO, inizio battaglia).
- Fine della battaglia: il GM sceglie l'esito (vittoria, sconfitta, fuga o un testo suo) e il banner compare ai giocatori; lo schermo resta com'è finché non termina la scena. Scorciatoia in un clic quando tutti i nemici, o tutto il party, sono KO. Musica di vittoria e di sconfitta, in loop o una volta.
- Rimandato: preset di incontri da importare ed esportare.

## Brand Commitments

- "Compatible with Fabula Ultima": produzione indipendente, pubblicata secondo la [Fabula Ultima Third-Party Tabletop License 1.0](https://need.games/wp-content/uploads/2024/06/Fabula-Ultima-Third-Party-Tabletop-License-1.0.pdf). Richiede il manuale base e non è un gioco autonomo.
- Avvisi obbligatori (non affiliazione, manuale richiesto, contenuti generati con IA, link alla licenza) nell'app, nel README e ovunque l'app sia presentata o venduta.
- Nessun logo, illustrazione o grafica ufficiale di Fabula Ultima, e nessun riferimento a marchi di altri giochi o aziende. Il titolo non contiene "Fabula".
- Terminologia italiana del manuale per le statistiche e gli stati (PV, PM, Crisi, KO e i nomi degli status).

## Evidence on Hand

- Incontro dimostrativo che copre tutti gli stati visivi: `#/display?demo=1` (`src/features/display/demo/demoBattle.ts`).
- Nessun asset grafico definitivo: sprite, ritratti, sfondi, video e suoni li carica l'utente; finché mancano si vedono i placeholder. Non inventare arte ufficiale né asset di terze parti.
- Documentazione tecnica: `docs/ARCHITECTURE.md`.

## Product Principles

1. **Il ritmo del tavolo viene prima.** Ogni operazione del GM deve essere rapida, correggibile al volo e non deve costringere a fermare la scena.
2. **Il Master è la verità, il Display è spettacolo.** I giocatori vedono solo ciò che il GM ha deciso di mostrare; il Display non contiene logica di gioco.
3. **Leggibile a distanza e in streaming.** La scena deve funzionare su un televisore dall'altra parte del tavolo e su una finestra compressa in una videochiamata.
4. **Fedele alle regole, senza automatizzarle oltre il necessario.** Si tracciano i numeri; il giudizio resta al GM.

## Accessibility & Inclusion

Rispettare `prefers-reduced-motion` (già implementato: le sequenze vengono applicate subito e gli effetti restano statici).
