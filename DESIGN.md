---
name: Leaf Screen
description: Schermo di gioco per il GM di Fabula Ultima (scene, musica e battaglie JRPG), con la Regia del Master e la proiezione per i giocatori.
colors:
  cartridge-blue: '#2a3f9e'
  cartridge-blue-mid: '#16226a'
  cartridge-blue-deep: '#0c1446'
  frame-white: '#eef1ff'
  hp-healthy: '#10b981'
  hp-healthy-glint: '#bef264'
  crisis-amber: '#f59e0b'
  crisis-amber-glint: '#fde047'
  crisis-amber-tag: '#fbbf24'
  crisis-amber-text: '#fcd34d'
  ko-red: '#b91c1c'
  ko-red-bright: '#ef4444'
  ko-red-tag: '#dc2626'
  ko-red-text: '#f87171'
  mp-sky: '#0ea5e9'
  mp-sky-glint: '#67e8f9'
  trail-damage: '#ffe4e6'
  trail-heal: '#a7f3d0'
  status-slow: '#0284c7'
  status-dazed: '#7c3aed'
  status-weak: '#78716c'
  status-shaken: '#4f46e5'
  status-enraged: '#dc2626'
  status-poisoned: '#059669'
  element-fire: '#e9a032'
  element-ice: '#c4e3f8'
  element-earth: '#cda34d'
  element-air: '#cad23f'
  element-poison: '#c97fa1'
  element-bolt: '#ffef5a'
  element-light: '#fff7ba'
  element-dark: '#a78be0'
  element-physical: '#dadada'
  element-none: '#94a3b8'
  text-outline: '#0a0a19'
  dusk-sky-top: '#1a1440'
  dusk-sky-mid: '#3b2a63'
  dusk-horizon: '#c27a5a'
  dusk-ground: '#3d3a2c'
  ally-placeholder: '#2b4c8f'
  enemy-placeholder: '#7a2433'
  console-black: '#020617'
  console-panel: '#0f172a'
  console-line: '#1e293b'
  console-hover: '#334155'
  console-stroke: '#475569'
  console-muted: '#94a3b8'
  console-soft: '#cbd5e1'
  console-ink: '#f1f5f9'
  command-indigo: '#4f46e5'
  command-indigo-hover: '#6366f1'
  command-indigo-focus: '#818cf8'
  tally-rose: '#f43f5e'
  tally-rose-tag: '#e11d48'
  action-danger: '#be123c'
  action-success: '#047857'
typography:
  display:
    fontFamily: 'Cinzel, Georgia, serif'
    fontSize: '2.25rem'
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: '0.05em'
  combat-number:
    fontFamily: 'Cinzel, Georgia, serif'
    fontSize: '4.5rem'
    fontWeight: 900
    lineHeight: 1
  page-title:
    fontFamily: 'Antonio, Arial Narrow, sans-serif'
    fontSize: '1.875rem'
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: '0.025em'
  headline:
    fontFamily: 'Cinzel, Georgia, serif'
    fontSize: '1.5rem'
    fontWeight: 700
    lineHeight: 1.33
    letterSpacing: '0.025em'
  title:
    fontFamily: 'Cinzel, Georgia, serif'
    fontSize: '1.125rem'
    fontWeight: 600
    lineHeight: 1.55
    letterSpacing: '0.025em'
  section-title:
    fontFamily: 'Antonio, Arial Narrow, sans-serif'
    fontSize: '1.125rem'
    fontWeight: 700
    lineHeight: 1.55
    letterSpacing: '0.025em'
  nav-item:
    fontFamily: 'Cinzel, Georgia, serif'
    fontSize: '0.875rem'
    fontWeight: 600
    lineHeight: 1.375
    letterSpacing: '0.025em'
  gauge-value:
    fontFamily: 'Leaf Interface, Arial Narrow, system-ui, sans-serif'
    fontSize: '1.5rem'
    fontWeight: 600
    lineHeight: 1.33
    fontFeature: 'tnum'
  body:
    fontFamily: 'Leaf Interface, Arial Narrow, system-ui, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 400
    lineHeight: 1.43
  section-label:
    fontFamily: 'Leaf Interface, Arial Narrow, system-ui, sans-serif'
    fontSize: '0.75rem'
    fontWeight: 600
    lineHeight: 1.33
    letterSpacing: '0.05em'
  label:
    fontFamily: 'Leaf Interface, Arial Narrow, system-ui, sans-serif'
    fontSize: '0.75rem'
    fontWeight: 500
    lineHeight: 1.33
    letterSpacing: '0.025em'
  tag:
    fontFamily: 'Leaf Interface, Arial Narrow, system-ui, sans-serif'
    fontSize: '0.875rem'
    fontWeight: 700
    lineHeight: 1.43
    letterSpacing: '0.1em'
  tally-tag:
    fontFamily: 'Leaf Interface, Arial Narrow, system-ui, sans-serif'
    fontSize: '0.75rem'
    fontWeight: 700
    lineHeight: 1.33
    letterSpacing: '0.05em'
  display-high:
    fontFamily: 'Cinzel Decorative, Cinzel, Georgia, serif'
    fontSize: '2.25rem'
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: '0.05em'
  display-techno:
    fontFamily: 'Oxanium, system-ui, sans-serif'
    fontSize: '2.25rem'
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: '0.05em'
  display-natural:
    fontFamily: 'Almendra, Georgia, serif'
    fontSize: '2.25rem'
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: '0.05em'
  display-steampunk:
    fontFamily: 'Smythe, Georgia, serif'
    fontSize: '2.25rem'
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: '0.05em'
  display-pixel:
    fontFamily: 'Jersey 10, Arial Narrow, sans-serif'
    fontSize: '2.25rem'
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: '0.05em'
rounded:
  sm: '2px'
  base: '4px'
  md: '6px'
  lg: '8px'
  xl: '12px'
  full: '9999px'
spacing:
  xs: '4px'
  sm: '8px'
  md: '12px'
  lg: '16px'
  xl: '24px'
  window-x: '28px'
  window-y: '20px'
components:
  jrpg-window:
    backgroundColor: '{colors.cartridge-blue}'
    textColor: '{colors.frame-white}'
    rounded: '{rounded.xl}'
    padding: '20px 28px'
  party-slot:
    backgroundColor: '{colors.console-panel}'
    textColor: '{colors.frame-white}'
    rounded: '{rounded.lg}'
  enemy-card:
    backgroundColor: '{colors.cartridge-blue-deep}'
    textColor: '{colors.frame-white}'
    typography: '{typography.title}'
    rounded: '{rounded.lg}'
    padding: '6px 12px'
    width: '290px'
  gauge-hp:
    backgroundColor: '{colors.hp-healthy}'
    rounded: '{rounded.full}'
    height: '10px'
  gauge-hp-crisis:
    backgroundColor: '{colors.crisis-amber}'
    rounded: '{rounded.full}'
    height: '10px'
  gauge-hp-ko:
    backgroundColor: '{colors.ko-red}'
    rounded: '{rounded.full}'
    height: '10px'
  gauge-mp:
    backgroundColor: '{colors.mp-sky}'
    rounded: '{rounded.full}'
    height: '10px'
  state-tag-ko:
    backgroundColor: '{colors.ko-red-tag}'
    textColor: '#ffffff'
    typography: '{typography.tag}'
    rounded: '{rounded.sm}'
    padding: '2px 8px'
  state-tag-crisis:
    backgroundColor: '{colors.crisis-amber-tag}'
    textColor: '#451a03'
    typography: '{typography.tag}'
    rounded: '{rounded.sm}'
    padding: '2px 8px'
  status-badge:
    backgroundColor: '{colors.status-poisoned}'
    textColor: '#ffffff'
    rounded: '{rounded.full}'
    size: '30px'
  action-banner:
    backgroundColor: '{colors.cartridge-blue}'
    textColor: '{colors.frame-white}'
    typography: '{typography.display}'
    rounded: '{rounded.xl}'
    padding: '12px 56px'
  master-sidebar:
    backgroundColor: '{colors.cartridge-blue}'
    textColor: '{colors.frame-white}'
    typography: '{typography.nav-item}'
    rounded: '{rounded.xl}'
    width: '256px'
  master-sidebar-rail:
    backgroundColor: '{colors.cartridge-blue}'
    textColor: '{colors.frame-white}'
    rounded: '{rounded.xl}'
    width: '72px'
  command-strip:
    backgroundColor: '{colors.console-black}'
    textColor: '{colors.console-ink}'
    padding: '12px 24px'
    height: '64px'
  area-row:
    textColor: '{colors.console-ink}'
    typography: '{typography.body}'
    rounded: '{rounded.md}'
    padding: '6px 24px 6px 6px'
  area-row-open:
    backgroundColor: '{colors.command-indigo}'
    textColor: '{colors.console-ink}'
    rounded: '{rounded.md}'
  area-cover:
    backgroundColor: '{colors.console-line}'
    rounded: '{rounded.sm}'
    width: '52px'
    height: '32px'
  scene-card:
    textColor: '{colors.console-ink}'
    typography: '{typography.body}'
    rounded: '{rounded.lg}'
    padding: '6px'
  scene-card-selected:
    backgroundColor: '{colors.command-indigo}'
    rounded: '{rounded.lg}'
  scene-thumb:
    backgroundColor: '{colors.console-black}'
    rounded: '{rounded.md}'
  on-air-tag:
    backgroundColor: '{colors.tally-rose-tag}'
    textColor: '#ffffff'
    typography: '{typography.tally-tag}'
    rounded: '{rounded.sm}'
    padding: '2px 6px'
  kind-chip:
    backgroundColor: '{colors.console-black}'
    textColor: '#e2e8f0'
    typography: '{typography.label}'
    rounded: '{rounded.sm}'
    padding: '2px 6px'
  on-air-window:
    backgroundColor: '{colors.cartridge-blue}'
    textColor: '{colors.frame-white}'
    rounded: '{rounded.xl}'
    padding: '14px 16px'
  window-button:
    textColor: '#eef2ff'
    typography: '{typography.body}'
    rounded: '{rounded.md}'
    padding: '0 12px'
    height: '36px'
  window-button-on:
    backgroundColor: '{colors.frame-white}'
    textColor: '{colors.cartridge-blue-mid}'
    rounded: '{rounded.md}'
    height: '36px'
  kbd:
    backgroundColor: '{colors.console-line}'
    textColor: '{colors.console-ink}'
    typography: '{typography.label}'
    rounded: '{rounded.base}'
    padding: '0 6px'
    height: '24px'
  button-primary:
    backgroundColor: '{colors.command-indigo}'
    textColor: '#ffffff'
    typography: '{typography.body}'
    rounded: '{rounded.md}'
    padding: '0 16px'
    height: '40px'
  button-primary-hover:
    backgroundColor: '{colors.command-indigo-hover}'
  button-go-live:
    backgroundColor: '{colors.command-indigo}'
    textColor: '#ffffff'
    rounded: '{rounded.md}'
    padding: '0 16px'
    height: '48px'
    width: '100%'
  button-secondary:
    backgroundColor: '{colors.console-line}'
    textColor: '{colors.console-ink}'
    rounded: '{rounded.md}'
    padding: '0 16px'
    height: '40px'
  button-secondary-hover:
    backgroundColor: '{colors.console-hover}'
  button-danger:
    backgroundColor: '{colors.action-danger}'
    textColor: '#ffffff'
    rounded: '{rounded.md}'
    padding: '0 16px'
    height: '40px'
  button-success:
    backgroundColor: '{colors.action-success}'
    textColor: '#ffffff'
    rounded: '{rounded.md}'
    padding: '0 16px'
    height: '40px'
  button-ghost:
    textColor: '{colors.console-soft}'
    rounded: '{rounded.md}'
    padding: '0 10px'
    height: '32px'
  input:
    backgroundColor: '{colors.console-black}'
    textColor: '{colors.console-ink}'
    rounded: '{rounded.md}'
    padding: '0 12px'
    height: '40px'
  panel:
    backgroundColor: '{colors.console-panel}'
    textColor: '{colors.console-ink}'
    rounded: '{rounded.xl}'
    padding: '16px'
---

# Design System: Leaf Screen

## Overview

**Creative North Star: "La Cartuccia Ritrovata"**

Il sistema è un JRPG anni '90-2000 tirato fuori dal cassetto e rimasterizzato in HD. Il tono è classico e luminoso: blu cartuccia saturo, cornici bianche nette, numeri enormi e colore usato come segnale, non come decorazione. Lo schermo dei giocatori è il gioco: uno stage logico fisso a 1920×1080, letterboxato sul nero, che deve leggersi da una TV dall'altra parte del tavolo come da una finestra compressa su Discord.

Il Master è la cabina di regia dietro quel gioco: una console ardesia scura, densa e operativa, su cui la finestra JRPG compare solo dove il gioco entra nella plancia. La barra laterale è un menu principale da JRPG (finestra blu con il cursore a cuneo bianco accanto alla voce attiva) e il monitor "In onda" della Regia è una finestra JRPG con dentro esattamente ciò che vedono i giocatori. Tutto il resto è ardesia piatta con un solo accento indaco per la selezione e per l'unico comando primario di ogni schermata.

Due colori di segnale si dividono la plancia senza sovrapporsi: l'**indaco** dice "questo l'ho scelto io" (selezione, focus, comando primario), il **rosa tally** dice "questo lo vedono i giocatori adesso" (cornice del monitor, etichetta IN ONDA sulla card, punto sull'area). I componenti sono netti e giocosi: premere "Manda in onda" deve dare la sensazione di premere A sul pad. Le transizioni sono brevi, la profondità viene dalle cornici e il bagliore è riservato agli stati.

Blu cartuccia e indaco sono il **tema predefinito**, non l'unico: il GM sceglie tra cinque stili, due finiture, sei tavolozze e tra plancia scura e chiara (vedi Temi). In questo documento "blu cartuccia" vale per il colore della finestra di gioco e "indaco" per quello del comando, qualunque sia la tavolozza.

**Key Characteristics:**

- Finestra JRPG blu a doppio bordo bianco come contenitore firma, sul Display e nei due punti del Master che parlano di gioco: menu laterale e monitor in onda.
- Semantica cromatica fissa sul Display: verde sano, ambra Crisi, rosso KO, azzurro PM.
- Sul Master: indaco per ciò che il GM sceglie, rosa tally per ciò che i giocatori vedono.
- Cinzel per tutto ciò che è nome o evento, Antonio per i titoli delle sezioni, PT Sans Narrow per numeri, etichette e controlli. Il menu laterale tiene Cinzel e Inter.
- Ogni termine di gioco (elemento, status, tipo di abilità, PV, PM) accompagnato dal suo simbolo.
- Stato sempre doppio: colore più testo o forma, mai solo colore.
- Movimento rapido e coreografato, con fallback statico per "riduci movimento".

## Colors

Un blu da cartuccia saturo e una semantica di gioco ad alto contrasto sullo schermo dei giocatori; una console ardesia neutra con l'indaco come unico accento di comando e il rosa come segnale di messa in onda sulla plancia.

### Primary

- **Blu Cartuccia** (cartridge-blue → cartridge-blue-mid → cartridge-blue-deep): il gradiente verticale della finestra JRPG (0% → 55% → 100%). Pannello del party, finestra nemici, banner delle azioni, menu laterale del Master, monitor "In onda". È il colore che dice "questo è il gioco".
- **Bianco Cornice** (frame-white): il bordo esterno di 3px delle finestre, il cursore del menu, il segmento acceso dello switch scena/battaglia. Leggermente freddo, mai bianco puro sul bordo.
- **Indaco Comando** (command-indigo, -hover, -focus): l'accento del Master. Pieno sul comando primario e sui segmenti attivi dei controlli segmentati; come tinta al 20% con ring indaco-500 sulla riga o card selezionata; nella tinta 400 per l'anello di focus.

### Secondary

- **Verde Vita** (hp-healthy → hp-healthy-glint): gradiente orizzontale della barra PV in salute. Anche la scia di cura (trail-heal) e il testo "+8".
- **Azzurro Mana** (mp-sky → mp-sky-glint): barra PM e testo fluttuante dei PM.

### Tertiary

- **Rosa Tally** (tally-rose, tally-rose-tag): il segnale "in onda" del Master. Rosa-500 per la cornice del monitor in onda (ring di 3px), la cornice della card in onda (ring di 3px), il punto sull'area che contiene la scena in onda e il punto lampeggiante su Battaglia nel menu quando lo scontro è in corso; rosa-600 come fondo dell'etichetta "IN ONDA".
- **Ambra Crisi** (crisis-amber → crisis-amber-glint): barra PV in Crisi; crisis-amber-tag per l'etichetta "Crisi", crisis-amber-text per nome e valore in Crisi e il bagliore pulsante della cornice dello slot.
- **Rosso KO** (ko-red → ko-red-bright): barra PV a zero; ko-red-tag per l'etichetta "KO", ko-red-text per nome e valore abbattuti, ring rosso semitrasparente sulla cornice.
- **Colori degli status** (status-slow, status-dazed, status-weak, status-shaken, status-enraged, status-poisoned): il fondo dei sei badge (Lento azzurro, Confuso viola, Debole pietra, Scosso indaco, Furente rosso, Avvelenato smeraldo). Il testo fluttuante usa la tinta 300 della stessa tonalità.
- **Colori degli elementi** (element-fire … element-none): simbolo e nome di ogni elemento. Sono i colori che il font dei simboli dà ai suoi glifi; solo Ombra è schiarita, per leggersi sull'ardesia, e Non elementale è grigio. Su un segmento selezionato (indaco) simbolo e nome diventano bianchi.

### Neutral

- **Nero Console** (console-black): fondo della plancia, della barra comandi (al 95% con sfocatura), degli input e delle miniature delle scene. Il letterbox del Display è nero puro.
- **Ardesia Pannello** (console-panel): fondo dei Panel, dei popover e dei menu; fondo del gruppo di azioni che appare sulla riga d'area in hover.
- **Linea Console** (console-line): bordi dei pannelli, divisori, filetto sotto la barra comandi, fondo dei pulsanti secondari e dei tasti nella guida scorciatoie.
- **Ardesia Hover** (console-hover) e **Ardesia Tratto** (console-stroke): hover dei secondari; bordo di input e select, ring dei secondari.
- **Inchiostro Console** (console-ink), **Grigio Tenue** (console-soft) e **Grigio Silenzio** (console-muted): testo primario, testo dei pulsanti ghost e dei link d'azione, testo secondario (conteggi, suggerimenti, etichette di colonna).
- **Danno e Cura** (action-danger, action-success): rosa-700 e smeraldo-700 dei pulsanti Danno/Cura e dei comandi distruttivi confermati (eliminare un'area, terminare la battaglia).
- **Contorno Testo** (text-outline): il bordo di 6px del testo fluttuante, al 90%.
- **Crepuscolo** (dusk-sky-top, dusk-sky-mid, dusk-horizon, dusk-ground): lo sfondo predefinito del campo quando il GM non ha scelto un'immagine.
- **Segnaposto alleato/nemico** (ally-placeholder, enemy-placeholder): blu e bordeaux delle sagome provvisorie.

### Temi

| Tavolozza              | Finestre di gioco | Comando e selezione                   |
| ---------------------- | ----------------- | ------------------------------------- |
| Blu cartuccia (`blue`) | blu               | indaco                                |
| Viola (`violet`)       | viola             | viola                                 |
| Verde acqua (`teal`)   | verde acqua       | ciano scuro, lontano dal verde dei PV |
| Borgogna (`burgundy`)  | vino              | prugna, lontano da rosa e rosso       |
| Ottone (`brass`)       | ottone brunito    | pergamena, lontano dall'ambra         |
| Grafite (`graphite`)   | grigio            | bianco su scuro, nero su chiaro       |

Lo **stile** decide la forma, la tavolozza il colore: si combinano liberamente. Cambiando stile arriva la sua tavolozza, a meno che il GM ne abbia scelta un'altra.

| Stile                       | Angoli e cornice                                        | Motivo di sfondo   | Font dei nomi     | Tavolozza     |
| --------------------------- | ------------------------------------------------------- | ------------------ | ----------------- | ------------- |
| Classico (`classic`)        | tondi, bordo da 3px e doppio filetto                    | nessuno            | Cinzel            | Blu cartuccia |
| High Fantasy (`high`)       | concavi, filetto interno con riccioli negli angoli      | losanghe miniate   | Cinzel Decorative | Viola         |
| Techno Fantasy (`techno`)   | due angoli tagliati, linea sottile con tacche           | tracce di circuito | Oxanium           | Grafite       |
| Natural Fantasy (`natural`) | a foglia: due molto tondi e due vivi, tralcio sul bordo | venature           | Almendra          | Verde acqua   |
| Steampunk (`steampunk`)     | a targa, bordo spesso con rivetti                       | metallo spazzolato | Smythe            | Ottone        |

- **La forma vale per tutto:** pulsanti, campi, card e pannelli prendono gli angoli dello stile. Restano tonde barre, punti di stato e badge.
- **Il motivo sta in sottofondo:** grigio al 13% al massimo, su pannelli e finestre, mai nei campi.
- **I fregi non coprono niente:** pieni sullo schermo giocatori, ridotti nel menu e nel monitor "In onda", assenti nell'anteprima mobile, che ha i comandi negli angoli.
- **In questo documento** misure, raggi e "Cinzel" descrivono il Classico in finitura morbida.

La **finitura** vale per ogni stile. Quella morbida è il resto di questo documento; quella **pixel** segue una griglia di 3px:

- Angoli a gradini (3, 6 o 9px), ombre nette e spostate, mai sfocate; gradiente della finestra in sei fasce; luce sopra e ombra sotto sui pulsanti.
- Nomi e titoli in Jersey 10. Numeri, etichette e controlli restano in PT Sans Narrow.
- Barre squadrate con una riga di luce; punti, interruttori e badge semplici con angoli smussati da 2px. I badge maggiori restano rombi.
- Icone a quadretti per ciò che identifica qualcosa (sezioni del menu 12×12 a 24px, status 10×10, cursore); le altre restano al tratto, con estremità squadrate.

- **I segnali non cambiano:** verde, ambra, rosso, azzurro e rosa significano la stessa cosa in ogni tema. Sulla plancia chiara si scuriscono solo quanto serve a leggerli.
- **Il chiaro riguarda la plancia.** Schermo giocatori, monitor, card del campo e finestre di gioco restano scuri, perché hanno immagini sotto.
- **Contrasti:** testo almeno 4,5:1, bordi dei campi e focus almeno 3:1 (fa eccezione il bordo dei campi nel tema predefinito).

### Named Rules

**La Regola del Semaforo.** Verde, ambra e rosso appartengono a PV, Crisi e KO. Non si usano per nient'altro sullo schermo dei giocatori, salvo il cuore rosso accanto a "PV" (la scritta resta chiara), così il colore di una barra si legge da tre metri senza leggere il numero.

**La Regola dell'Unico Comando.** Sul Master l'indaco pieno compare su un solo comando per schermata (in Regia "Manda in onda", o "Prepara la battaglia" / "Inizia battaglia"); la selezione usa l'indaco solo come tinta al 20% con ring. Rosso e verde dei pulsanti significano danno e cura, come sul Display.

**La Regola del Tally.** Rosa-500 come cornice o punto e rosa-600 come etichetta significano una sola cosa: "i giocatori vedono questo adesso". Selezione e messa in onda sono stati separati e possono coesistere sulla stessa card (ring indaco esterno, cornice rosa sulla miniatura).

## Typography

**Display Font:** Cinzel (con Georgia, serif); negli altri stili Cinzel Decorative, Oxanium, Almendra o Smythe (vedi Temi)
**Finitura pixel:** Jersey 10, per nomi e titoli
**Heading Font:** Antonio (con Arial Narrow, sans-serif)
**Body Font:** PT Sans Narrow, come "Leaf Interface" (con Arial Narrow, system-ui, sans-serif)
**Sidebar Font:** Inter Variable, solo nel menu laterale
**Symbol Font:** Fabula Ultima Icons

**Character:** Cinzel dà l'incisione da titolo di JRPG fantasy a nomi, luoghi ed eventi; non ha minuscole, quindi le minuscole escono come maiuscoletto. Antonio, stretto e pieno, intitola pagine, sezioni e pannelli. PT Sans Narrow tiene numeri, etichette e controlli: ha cifre tutte larghe uguali e solo i pesi 400 e 700 (500 esce normale, 600 in grassetto). Nell'interfaccia è ingrandito del 9% (`src/fonts/interface.css`), perché a 12–14px risulti grande come un font di larghezza normale. Sono tutti inclusi nell'app, quindi funzionano offline.

### Hierarchy

- **Display** (Cinzel 700, 36px, tracking 0.05em): nome dell'abilità nel banner d'azione.
- **Combat Number** (Cinzel 900, 72px; 48–60px per PM, Crisi, KO e status): testo fluttuante con contorno di 6px e `paint-order: stroke fill`.
- **Page Title** (Antonio 700, 30px, tracking 0.025em): titolo di pagina del Master (Impostazioni).
- **Section Title** (Antonio 700, 18px, tracking 0.025em; 16–24px secondo il contenitore): titoli di sezioni, Panel, popover e finestre di dialogo ("Statistiche", "Campo", "Musica"); a 24px il titolo dell'editor di scena, con l'icona del tipo in indaco-300.
- **Headline** (Cinzel 700, 24px, tracking 0.025em): nome del membro del party sullo slot; nome dell'area aperta in Regia.
- **Title** (Cinzel 600, 18px, tracking 0.025em): nome della scena sotto il monitor di anteprima, nomi nemici. Il nome della scena nell'editor è un campo in Cinzel 600 a 20px.
- **Nav Item** (Cinzel 600, 14px, tracking 0.025em): voci del menu laterale e nome della scena in onda nell'intestazione del monitor. Il titolo del menu ("Plancia del Master") sale a Cinzel 700, 20px.
- **Gauge Value** (PT Sans Narrow 700, 24px, cifre tabellari): "48 / 62" sopra le barre del party; il massimo scende a 16px.
- **Body** (PT Sans Narrow 400–700, 14px): controlli, pulsanti, nomi delle aree (700) e delle scene (400) in Regia, testo operativo. Il comando "Manda in onda" sale a 16px.
- **Section Label** (PT Sans Narrow 700, 12px, maiuscolo, tracking 0.05em, Grigio Silenzio): intestazioni di colonna della Regia ("Aree", "Anteprima"); in Inter 500 e indaco-200 all'80% per i gruppi del menu laterale (Dal vivo, Preparazione, Libreria, Sistema).
- **Label** (PT Sans Narrow 400, 12px, maiuscolo, tracking 0.025em): etichette dei campi; in minuscolo e 400 per conteggi e suggerimenti.
- **Tag** (PT Sans Narrow 700, 14px, maiuscolo, tracking 0.1em; 12px nella taglia piccola): "KO" e "Crisi" sul Display.
- **Tally Tag** (PT Sans Narrow 700, 12px, maiuscolo, tracking 0.05em): "IN ONDA" sulla card e nell'intestazione del monitor.

### Named Rules

**La Regola del Nome Inciso.** Ciò che ha un nome nel mondo di gioco (personaggi, nemici, abilità, luoghi, scene sui monitor, voci del menu) va in Cinzel. Ciò che intitola una parte dell'interfaccia va in Antonio. Ciò che si conta, si regola o si preme va in PT Sans Narrow. Il menu laterale fa storia a sé: Cinzel per le voci, Inter per il resto.

**La Regola del Simbolo.** Un termine di gioco scritto come etichetta o valore ha sempre il suo simbolo davanti (`GameTerm`): elementi e Cura con nome e simbolo colorati, tipi di abilità in tinta con il testo, PV e PM con il solo simbolo colorato. Gli status usano il loro badge. Fanno eccezione le frasi, le righe dei menu a tendina (il simbolo sta nel campo) e i badge senza spazio per il nome, che lo mostrano al passaggio del mouse. I simboli non si leggono da soli: gli screen reader leggono il nome.

**La Regola dei Numeri in Fila.** Ogni valore numerico usa cifre tabellari (PV, PM, conteggi delle scene, secondi di dissolvenza), così una cifra che cambia non fa ballare la riga.

**La Regola del Gradino Minimo.** Sul Master il testo più piccolo è 12px (`text-xs`). Non esistono gradini intermedi o arbitrari: ogni dimensione del Master è un gradino della scala (12, 14, 16, 18, 20, 24, 30px).

## Layout

Il Display vive in uno **stage logico fisso di 1920×1080** scalato uniformemente alla finestra (`min(vw/1920, vh/1080)`) e centrato su nero. Tutte le misure del Display sono in pixel di stage, mai responsive. Il pannello del party è centrato in basso e cresce con il numero di alleati, la finestra nemici è una fascia centrata in alto (max 1840px, card da 290px che vanno a capo). Gli strati seguono z-index espliciti: testo fluttuante 1300, finestra nemici 1500, banner 1600. Lo stesso stage, scalato, è il contenuto dei monitor della Regia e dell'editor di scena.

Il Master è una shell a tre fasce: **menu laterale** a sinistra (finestra JRPG appiccicosa a tutta altezza, 12px di margine), **barra comandi** in alto (appiccicosa, minimo 64px, padding 24px × 12px: collegamento allo schermo giocatori a sinistra, fase di battaglia e guida scorciatoie a destra), **contenuto** con padding 24px. Il menu è una **rotaia di icone da 72px** fino a 1439px e diventa **una barra da 256px con etichette e titoli di gruppo da 1440px**: la rotaia tiene la larghezza per la Regia sui portatili da 1366px.

Il contenuto usa container query. **La Regia** da 64rem di contenitore è una griglia a tre colonne alta quanto la finestra, ognuna con il suo scorrimento: **Aree** (13,5rem; 15rem da 80rem), **Scene** (flessibile) e **Monitor** (21rem; 25rem da 80rem), con 24px di gap. La sinistra è dove sono, il centro cosa scelgo, la destra cosa mostro. Le card delle scene stanno in una griglia `auto-fill` con minimo 9,5rem e 8px di gap (tre colonne a 1366px, di più quando c'è spazio). La colonna dei monitor impila l'anteprima sopra la finestra "In onda" con 20px di gap. Sotto i 64rem le colonne si impilano.

**La pagina Battaglia** è un master/detail: il Campo (20–26rem) e il Dettaglio, affiancati e alti quanto la finestra da 64rem di contenitore. **L'editor di scena** affianca il modulo (flessibile) e un'anteprima appiccicosa (20–28rem) da 56rem; le sezioni del modulo sono separate da un filetto Linea Console con 24px sopra. **Impostazioni** è una colonna centrata (max 64rem) di blocchi con titolo e suggerimento.

Il Master segue un ritmo di 4px: 6px dentro le card, 8px tra le card, 12–16px dentro i pannelli, 24px tra le colonne e attorno al contenuto. Le finestre JRPG usano 28px × 20px di padding interno; quando contengono slot, card o un monitor scendono a 12–16px.

## Elevation & Depth

Il sistema è ibrido: **cornici per la struttura, bagliore per lo stato**. Le finestre si staccano dalla scena con un doppio bordo inciso e un'unica ombra esterna profonda; le superfici del Master sono piatte, separate solo da tono, ring da 1px e filetti. Il glow compare solo quando qualcosa succede: Crisi, impatto, cura, rinascita. Sul Master l'ombra compare solo su ciò che galleggia sopra il resto: popover, menu, card trascinata.

### Shadow Vocabulary

- **Cornice JRPG** (`box-shadow: inset 0 0 0 2px #0c1446, inset 0 0 0 4px rgba(255,255,255,.18), 0 10px 30px rgba(0,0,0,.55)` più `border: 3px solid #eef1ff`): l'unica ombra strutturale. Solo sulle finestre JRPG.
- **Rilievo testo** (`text-shadow: 0 2px 0 rgba(0,0,0,.6)`): testo dentro le finestre e sulle targhette nemiche; i controlli dentro una finestra lo annullano.
- **Galleggiante** (`box-shadow: 0 10px 30px rgba(0,0,0,.55)`): popover, menu "⋯", card della scena mentre la si trascina. La guida scorciatoie usa `0 12px 32px rgba(0,0,0,.6)`.
- **Tasto** (`box-shadow: inset 0 -1px 0 rgba(255,255,255,.15–.2)` nei tasti dentro i comandi; `border-bottom: 2px` nella guida scorciatoie): il piccolo spessore di un tasto fisico.
- **Bagliore Crisi slot** (`box-shadow: 0 0 22px rgba(251,191,36,.75)`, pulsazione da 1,4s): cornice dello slot del party in Crisi.
- **Bagliore Crisi sprite** (`filter: drop-shadow(0 0 14px rgba(255,60,40,.9)) brightness(1.08)`, pulsazione da 1,4s): sprite in Crisi.
- **Ombra a terra** (ellisse nera al 45%, blur 4px): sotto ogni sprite.
- **Ombra badge** (`drop-shadow(0 2px 2px rgba(0,0,0,.6))`): icone di status e cursore del menu.

### Named Rules

**La Regola della Cornice.** Una superficie che contiene il gioco (informazione di battaglia sul Display, menu principale e monitor in onda sul Master) porta la cornice JRPG. Niente ombre morbide senza bordo.

**La Regola del Bagliore Guadagnato.** Un glow appare solo come risposta a uno stato o a un evento e sparisce con esso. Nessun elemento brilla a riposo; l'unico lampeggio del Master è il punto rosa di una battaglia in corso.

## Shapes

Angoli morbidi ma decisi, mai pillole per i contenitori. Finestre JRPG, Panel e popover 12px; card delle scene, monitor, slot del party e card nemiche 8px; pulsanti, input, righe d'area e miniature 6px; tasti 4px; copertine delle aree, tag e chip 2px, quasi squadrati come un timbro. Barre, interruttori, punti di stato, badge degli status semplici e la pillola di connessione nella barra comandi sono completamente tondi.

Tutte le immagini di scena sono **16:9**, come lo stage: miniature, monitor e anteprima dell'editor. La copertina di un'area è una striscia 52×32.

Gli status hanno due silhouette: **cerchio** per gli status semplici, **rombo** (quadrato ruotato di 45° con 3px di raggio) per quelli maggiori. Gli stati del Master sono ring, non bordi: 1px bianco al 10% a riposo sulle miniature, 1–2px indaco sulla selezione, 3px rosa sulla messa in onda.

## Components

### Finestra JRPG (componente firma)

Il contenitore che dice "gioco". Gradiente verticale Blu Cartuccia, bordo esterno di 3px in Bianco Cornice, doppio filetto interno, ombra profonda, testo bianco con rilievo. Sul Display: pannello del party, finestra nemici, banner d'azione. Sul Master: menu laterale e monitor "In onda". La finestra nemici entra e esce con uno scorrimento di 32px e dissolvenza in 300ms.

### Menu laterale (Master)

Finestra JRPG a tutta altezza. Voci alte almeno 44px in Nav Item con icona Lucide da 20px, raggruppate per momento della sessione (Dal vivo, Preparazione, Libreria, Sistema). Voce attiva: fondo bianco al 15% e il **cursore a cuneo** bianco con contorno blu profondo alla sua sinistra; a riposo indaco-100 all'85%, hover bianco all'8%. Un punto rosa da 10px lampeggiante (1,2s a scatti) segna Battaglia mentre lo scontro è in corso. Sotto 1440px resta solo la rotaia di icone, con i gruppi separati da filetti bianchi al 15% e le etichette nei tooltip; Alt+1…9 e Alt+0 aprono le sezioni.

### Barra comandi (Master)

Nero Console al 95% con sfocatura e filetto inferiore Linea Console. A sinistra la **pillola di connessione** (36px, piena tonda): smeraldo-950 con testo smeraldo-200 e ring smeraldo-600 quando lo schermo giocatori è collegato, rosa-950 con ring rosa-600 quando non lo è, sempre con icona e testo, seguita dal comando per riaprirlo. A destra la fase di battaglia e il pulsante della guida scorciatoie (40×40, ring Linea Console).

### Riga d'area (Regia)

Copertina 52×32 (o un segnaposto ardesia con icona luogo), nome in Body 600 e conteggio delle scene in Label tabellare. Aperta: tinta indaco al 20% con ring indaco-500 al 70%. Hover: ardesia-800 al 60%. Se contiene la scena in onda porta un **punto rosa da 8px** a destra. In hover o focus il punto cede il posto a un gruppo di due comandi da 28×24 (modifica, maniglia di trascinamento) su Ardesia Pannello. La modifica sostituisce la riga in loco con un riquadro Ardesia Pannello con ring indaco.

### Card della scena (Regia)

Una miniatura 16:9 su Nero Console con ring bianco al 10% e il nome sotto in Body 500, con un'icona nota da 14px se la scena ha musica. **Selezionata:** tinta indaco al 20% e ring indaco-500 di 2px attorno a tutta la card. **In onda:** la miniatura prende il **ring rosa di 3px** e l'etichetta "IN ONDA" in alto a sinistra. Un **chip del tipo** (Nero Console all'80%, icona da 12px e parola) compare in basso a destra solo quando la scena non è un'immagine fissa: battaglia, senza immagine, video, GIF. Un clic seleziona, doppio clic o Invio manda in onda; la maniglia di trascinamento appare in hover in alto a destra.

### Anteprima (Regia)

Il monitor della scena selezionata: lo stage scalato dentro un ring indaco-500 al 70% di 2px. Sotto, nome in Title con il link "Modifica" ghost a destra, e una riga in Body Grigio Silenzio: un dato (dissolvenza in secondi o "Cambio netto"; per le battaglie la formazione), un punto e la nota musicale con la traccia della scena in ardesia-200 ("Nessuna musica" resta grigia). Poi il comando primario a tutta larghezza, alto 48px a 16px con icona da 20px: **"Manda in onda"** con il tasto Invio accanto. Per una scena di battaglia il comando è **"Prepara la battaglia"**, poi **"Inizia battaglia"**, con una riga di suggerimento sotto. Senza scena selezionata il monitor è un riquadro vuoto con una frase e il comando resta al suo posto, disabilitato.

### Monitor "In onda" (Regia)

Finestra JRPG con padding 16px × 12px. Intestazione: punto rosa, "IN ONDA" in Tally Tag rosa-100 (mai a capo), e in Nav Item il nome di ciò che vedono i giocatori (scena, "Schermo nero", battaglia). Sotto, in Label 12px, la nota musicale e ciò che sentono: la traccia, "Suono del video", o "Nessuna musica"; in indaco-200 al 70% quando non si sente (muto, o schermo nero con la musica). A destra dell'intestazione due pulsanti icona da 32px: **Silenzia** (`aria-pressed`, acceso rosa-700) e **Volumi** (popover con i cursori di musica ed effetti). Dentro, il programma scalato con il **ring rosa di 3px**. Sotto, i comandi della finestra (36px, testo indaco-50 senza rilievo, fondo nero al 25% che sale al 40% in hover, focus bianco):

- **Switch scena/battaglia**, controllo segmentato con `aria-pressed`, solo quando una battaglia è in corso o terminata dietro una scena: il segmento acceso è Bianco Cornice con testo Blu Cartuccia medio.
- **Schermo nero**, interruttore con etichetta costante, `aria-pressed` e il tasto B: acceso diventa nero pieno con ring bianco al 70%. Accanto, l'interruttore icona **Anche la musica** (`aria-pressed`, acceso Bianco Cornice): lo schermo nero sfuma anche la musica, gli effetti restano. Prima di Schermo nero, il pulsante icona **Testo rapido**, rosa-700 mentre i giocatori lo leggono: apre un popover con testo, font, tre grandezze in segmenti e "Mostra ai giocatori" (`aria-pressed`, acceso rosa-600 pieno).
- **Testi della scena in onda**, ultima riga, solo se la scena ne ha: chip da 32px con il tasto 1–9 e le parole troncate (etichetta costante, `aria-pressed`, acceso Bianco Cornice come lo switch), un timer se si nascondono da soli; in testa il chip **Testi** col tasto T. Sono in fondo perché Schermo nero resti sopra la piega a 768px.

### Tasti (kbd)

Il comando porta con sé la sua scorciatoia. Nella guida scorciatoie: tasto da 24px, Linea Console con bordo ardesia-600 e bordo inferiore di 2px, Label 600 in Inchiostro. Dentro un comando: fondo scuro semitrasparente (indaco-950 al 60% sul primario, nero al 30% nella finestra) con il filetto chiaro interno in basso.

### Gauge PV / PM

Binario nero al 60% con ring bianco al 30%, riempimento a gradiente orizzontale nel colore dello stato. **Scia JRPG:** al danno la barra scende in 200ms e una scia rosa pallido la segue dopo 350ms in 650ms; alla cura una scia verde pallido anticipa in 250ms e la barra la raggiunge dopo 300ms in 550ms. Due layout: impilato (party, barra da 10px, valori a 24px) e in linea (card nemiche, barra da 6px, valori a 14px).

### Slot del party, tag e badge (Display)

Slot: ritratto a tutta altezza, targhetta col nome su gradiente scuro, badge a 30px, gauge in basso; ring di 2px bianco al 35% a riposo, ambra pulsante in Crisi, rosso al 70% in KO con ritratto desaturato. Tag "KO" su rosso con testo bianco, "Crisi" su ambra con testo ambra-950 che pulsa, sempre testuali. Badge di status: cerchio o rombo nel colore dello status, ring bianco all'80%, icona Lucide bianca; Lento lumaca, Confuso girandola, Debole doppia freccia giù, Scosso vibrazione, Furente volto arrabbiato, Avvelenato rischio biologico. Sul Master gli stessi badge, con il nome accanto dove c'è posto, fanno da interruttori (spenti in scala di grigi).

### Testo fluttuante e banner d'azione

Testo in Cinzel 900 con contorno scuro di 6px, due corsie per combattente (numeri e testo), appare, resta e sfuma in 1,4s senza spostarsi. Uno status ha davanti il suo badge da 48px, i PM la goccia. Il banner è una finestra JRPG con il nome dell'abilità in Display che entra dall'alto (16px) e si allarga da 85% a 100% in 220ms.

### Pulsanti (Master)

- **Shape:** angoli morbidi (6px), altezza 40px (32px nella taglia sm, 48px per il comando in onda), icona Lucide da 16px con gap di 6px.
- **Primary:** Indaco Comando con testo bianco; hover un tono più chiaro.
- **Secondary:** Linea Console con ring da 1px ardesia-600; hover Ardesia Hover. È il default (in Regia "+ Scena" e "Battaglia").
- **Danger / Success:** rosa-700 e smeraldo-700, per Danno, Cura e i comandi distruttivi confermati.
- **Ghost:** solo testo Grigio Tenue; hover fondo ardesia-800 e testo bianco. Le azioni distruttive in attesa di conferma tingono il testo di rosa-300.
- **Focus / Disabled:** outline di 2px a 2px di offset nella tinta 400 della variante; disabilitato al 40%.

### Input e select

Fondo Nero Console, bordo da 1px ardesia-600, 6px di raggio, altezza 40px; al focus il bordo diventa indaco-400. Etichetta sopra in Label. I numeri usano cifre tabellari. Lo slider usa l'indaco-500 come colore d'accento, l'interruttore è un binario tondo 44×24 (ardesia-600 spento, indaco-500 acceso) con pomello bianco da 20px.

### Testi sulle scene

I testi per i giocatori usano i font inclusi (Cinzel, Cormorant Garamond, IM Fell English, Uncial Antiqua, MedievalSharp, Credit Valley, Antonio, PT Sans Narrow, Inter) o quelli caricati; contorno e ombra scalano con la grandezza (contorno 8% in nero-ardesia al 90%, ombra 4% / 12%). Nell'editor lo stage accanto ai campi è la superficie di lavoro: margine di sicurezza tratteggiato bianco al 20%, testo selezionato con contorno indaco-400, gli altri tratteggiati; i testi che partono nascosti sono al 55%; le guide d'aggancio sono linee indaco-300. L'inspector è un riquadro Ardesia Pannello al 60% con ring Linea Console: parole, poi aspetto (font col link "Carica un font", grandezza, colore, allineamento in segmenti icona, contorno e ombra), poi comportamento (compare con la scena, si nasconde dopo).

### Panel, popover e menu

Panel: Ardesia Pannello all'80%, bordo Linea Console, 12px di raggio, padding 16px, titolo in Section Title. Popover e guida scorciatoie: Ardesia Pannello pieno, bordo ardesia-700, 8–12px di raggio, padding 16px, ombra galleggiante; non sono modali, si chiudono con Esc o un clic fuori. Il popover è fisso sullo schermo, sotto o sopra il pulsante, e non viene mai tagliato dalle colonne con lo scroll. Il menu "⋯" ha voci in Body con padding 4px attorno.

### Movimento

Sequenza d'azione: avanzata 280ms, carica 240ms, effetto 600–1100ms con impatto tra il 35% e il 55%, attesa 380ms, ritorno 280ms. KO: scala di grigi e luminosità 55% in 700ms. Crisi: pulsazione da 1,4s. Programma: dissolvenza incrociata lineare tra scene (1s predefinito, da 0 a 10s; 0 è lo stacco netto), schermo nero in 0,8s. Con "riduci movimento" la sequenza si applica subito, le barre non hanno transizione, la Crisi resta come bagliore statico, dissolvenze e schermo nero durano al massimo 0,2s e il punto della battaglia smette di lampeggiare.

## Do's and Don'ts

### Do:

- **Do** usare la finestra JRPG (gradiente Blu Cartuccia, bordo Bianco Cornice da 3px, doppio filetto interno) per ogni contenitore di informazione di gioco sul Display e, sul Master, solo dove il gioco entra nella plancia: menu laterale e monitor in onda.
- **Do** tenere separati selezione e messa in onda: indaco (tinta al 20% e ring) per ciò che il GM ha scelto, rosa (ring di 3px, punto, etichetta IN ONDA) per ciò che vedono i giocatori.
- **Do** dare a ogni schermata del Master un solo comando indaco pieno; in Regia è a tutta larghezza sotto l'anteprima e mostra il suo tasto (Invio).
- **Do** mostrare la scorciatoia dentro il comando che la usa (Invio, B) e raccoglierle tutte nella guida aperta da "?".
- **Do** accoppiare ogni stato a un segnale non cromatico: tag testuale per KO, Crisi e IN ONDA, cerchio o rombo per gli status, etichetta costante e `aria-pressed` per gli interruttori come Schermo nero.
- **Do** dimensionare il Display in pixel di stage 1920×1080 e verificare la leggibilità a distanza: nomi ≥ 18px, valori PV del party a 24px, testo fluttuante ≥ 48px.
- **Do** dare al testo sopra la scena un contorno o un rilievo scuro (6px di stroke per il testo fluttuante, `0 2px 0` per il testo nelle finestre) e toglierlo ai controlli dentro le finestre.
- **Do** mostrare le scene sempre in 16:9, come lo stage, e far parlare il chip del tipo solo per ciò che differisce dall'immagine fissa.
- **Do** usare la terminologia italiana del manuale (PV, PM, Crisi, KO e i nomi degli status) in tutte le etichette.
- **Do** fornire un'alternativa statica a ogni animazione sotto `prefers-reduced-motion`.

### Don't:

- **Don't** usare verde, ambra o rosso sul Display per significati diversi da PV, Crisi e KO.
- **Don't** usare rosa-500 o rosa-600 come cornice, punto o etichetta per qualcosa che non sia in onda; i comandi distruttivi restano rosa-700 pieno con etichetta.
- **Don't** affiancare all'indaco un secondo colore d'accento sul Master, né usare l'indaco pieno per la selezione.
- **Don't** nascondere anteprima o monitor in onda in un modale o in un cassetto: in Regia entrambi restano sempre in vista.
- **Don't** scendere sotto i 12px né usare dimensioni di testo fuori scala sul Master.
- **Don't** introdurre loghi, illustrazioni o grafica ufficiale di Fabula Ultima: il progetto è fan-made e gli asset restano placeholder finché il GM non li carica.
- **Don't** aggiungere glow o pulsazioni a elementi a riposo: il bagliore segnala solo stati ed eventi.
- **Don't** rendere responsive la composizione del Display: si scala lo stage intero, non si riorganizzano i pannelli.
- **Don't** usare cifre proporzionali per PV, PM, conteggi o importi.
