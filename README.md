# Fable Screen

Lo schermo di gioco per il GM, pensato per il doppio schermo: la regia del Master su un monitor, quello che vedono i giocatori sull'altro. Scene a tutto schermo con musica e testi in sovrimpressione, e battaglie in stile JRPG per **Fabula Ultima**. Funziona offline, come PWA nel browser o come app desktop (Windows e Linux).

## Requisiti

- Node.js ≥ 22
- Un browser basato su Chromium (Chrome o Edge), oppure l'app desktop

## Avvio

```bash
npm install
npm run dev
```

Apri `http://localhost:5173/#/master` e premi **Apri schermo giocatori**.

## Script

| Comando             | Descrizione                                     |
| ------------------- | ----------------------------------------------- |
| `npm run dev`       | Server di sviluppo                              |
| `npm run build`     | Build di produzione (con service worker)        |
| `npm run preview`   | Serve la build: è il modo per provare l'offline |
| `npm run typecheck` | Controllo dei tipi                              |
| `npm run lint`      | Oxlint                                          |
| `npm run format`    | Prettier                                        |
| `npm test`          | Vitest                                          |

## App desktop

La stessa app, impacchettata con [Electron](https://www.electronjs.org/). Rispetto al browser apre lo schermo giocatori **a schermo intero sul secondo monitor** (scelto dalla barra dei comandi; “Automatico” usa il primo monitor secondario), avvia la musica senza il clic iniziale e si aggiorna da sola.

| Comando                        | Descrizione                                                               |
| ------------------------------ | ------------------------------------------------------------------------- |
| `npm run electron:dev`         | App desktop sul server di sviluppo (le pagine si ricaricano al volo)      |
| `npm run electron:build:win`   | Installer (`Fable-Screen-Setup-*.exe`) e versione portable, in `release/` |
| `npm run electron:build:linux` | AppImage, in `release/` (da Linux o dalla CI)                             |

**Rilasci e aggiornamenti.** Si porta `version` di `package.json` al numero nuovo, si fa il commit e si pubblica un tag uguale (`git tag v0.2.0 && git push origin v0.2.0`): il workflow `Release` costruisce Windows e Linux e pubblica i file in una GitHub Release. L'app installata e l'AppImage controllano le release all'avvio, scaricano l'aggiornamento in sottofondo e offrono **Riavvia e aggiorna** nella barra dei comandi: non si riavviano mai da sole. La versione portable non si aggiorna, si scarica quella nuova. Gli aggiornamenti funzionano solo se le release del repository sono pubbliche.

**Firma.** Gli eseguibili non sono firmati: al primo avvio Windows mostra l'avviso di SmartScreen (“Ulteriori informazioni” → “Esegui comunque”).

**Dati.** Il browser e l'app desktop non condividono i dati: ognuno ha la propria libreria. Per spostarli: Impostazioni → Backup e trasferimento → "Esporta tutto" da una parte e "Importa un file .fable" dall'altra.

## Hook di commit

Dopo `npm install`, un hook di pre-commit ([husky](https://typicode.github.io/husky/) + [lint-staged](https://github.com/lint-staged/lint-staged)) lavora sui soli file in stage:

- formatta automaticamente i file con Prettier;
- esegue Oxlint sui file `.ts` e `.tsx`, corregge da solo quello che può e blocca il commit se restano errori.

In casi eccezionali si può saltare con `git commit --no-verify`. La CI ripete comunque tutti i controlli.

## Stack

Vite · React 19 · TypeScript (strict) · React Router (hash) · Zustand · Zod · Motion · Tailwind CSS v4 · Dexie (IndexedDB) · i18next · vite-plugin-pwa · Electron + electron-builder · Vitest

L'architettura e le decisioni sono descritte in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).
