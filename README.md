# GabryTyping

Un gioco in 3D, nel browser, per imparare a scrivere con dieci dita. Si ispira a Tux Typing.

**Gioca qui: https://danielefiungo.github.io/gabry-typing/**

## Avvio

```sh
npm install
npm run dev      # apre il gioco su http://localhost:5173
npm test         # prova le regole del gioco
npm run build    # crea la versione da pubblicare in dist/
```

## Come si gioca

Scrivi la lettera o la parola che vedi sul bersaglio prima che arrivi.

- **Pinguino**: i pesci saltano fuori dal mare e il pinguino li prende al volo. Ogni pesce mancato stacca un pezzo di ghiaccio.
- **Razzo**: ogni lettera giusta spara un colpo e a parola finita il meteorite esplode. Ogni meteorite mancato spegne uno scudo.

Il colore del bersaglio indica il dito da usare, lo stesso colore del tasto sulla tastiera a schermo. Sopra la tastiera si vedono anche le due mani: il dito giusto si colora, va sul tasto e torna alla posizione di riposo. Ogni 8 bersagli si sale di livello: si va più veloci e si recupera una vita, se ne manca qualcuna.

Ci sono quattro difficoltà, ognuna con i propri record:

| | Bersagli insieme | Volo di una lettera, all'inizio |
| --- | --- | --- |
| Facilissimo | da 1 a 2 | 13 secondi |
| Facile | da 2 a 3 | 9,5 secondi |
| Medio | da 3 a 4 | 7 secondi |
| Difficile | da 4 a 5 | 5 secondi |

`Backspace` lascia andare la parola iniziata, `Esc` mette in pausa. La tastiera a schermo segue la disposizione italiana.

## Pubblicazione

A ogni push su `main`, `.github/workflows/pages.yml` prova le regole, crea la versione finale e la pubblica su GitHub Pages. La prima volta va attivato in *Settings → Pages → Source: GitHub Actions*.

## Dove mettere le mani

| Cosa | File |
| --- | --- |
| Parole ed esercizi | `src/lessons.ts` |
| Difficoltà, punti, vite, livelli | `src/game.ts` |
| Diteggiatura e colori delle dita | `src/keyboard.ts` |
| Mani disegnate sulla tastiera | `src/hands.ts` |
| Musica (due brani) e suoni | `src/music.ts`, `src/audio.ts` |
| Personaggi e ambienti 3D | `src/scene/` |
| Testi e schermate | `index.html`, `src/main.ts` |

`src/game.ts` non conosce la grafica: produce eventi (`spawn`, `hit`, `catch`, `land`…) che ogni gioco mette in scena a modo suo. Per aggiungere un terzo gioco basta un nuovo `Act` (vedi `src/scene/act.ts`), da registrare in `src/scene/stage.ts` e nel menu.

## Licenza

GabryTyping è software libero, distribuito con la [GNU General Public License](LICENSE), versione 3 o successiva, come i sorgenti di Tux Typing. Puoi usarlo, studiarlo, modificarlo e condividerlo; se distribuisci una versione modificata, deve restare con la stessa licenza e il codice deve essere disponibile.

Il gioco si ispira a Tux Typing ma non ne contiene codice, immagini o suoni. Three.js e i caratteri inclusi hanno licenze proprie, riportate in [public/licenze.txt](public/licenze.txt).
