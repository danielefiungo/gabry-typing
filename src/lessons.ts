export interface Lesson {
  id: string
  title: string
  hint: string
  /** Lettere singole oppure parole: ogni voce è un bersaglio. */
  items: string[]
}

const letters = (s: string) => [...s]
const words = (s: string) => s.trim().split(/\s+/)

export interface Step {
  id: string
  row: 'casa' | 'alta' | 'bassa'
  /** I due tasti nuovi: stesso dito, una mano e l'altra. */
  fresh: [left: string, right: string]
  /** Tutti i tasti visti fin qui, compresi i nuovi. */
  keys: string[]
}

/** Il percorso di "Tastiera": si parte dalla posizione di riposo e si aggiungono due tasti per volta. */
const PATH: [Step['row'], string][] = [
  ['casa', 'fj'], ['casa', 'dk'], ['casa', 'sl'], ['casa', 'aò'], ['casa', 'gh'],
  ['alta', 'ei'], ['alta', 'ru'], ['alta', 'ty'], ['alta', 'wo'], ['alta', 'qp'],
  ['bassa', 'vm'], ['bassa', 'bn'], ['bassa', 'c,'], ['bassa', 'x.'], ['bassa', 'z-'],
]

export const STEPS: Step[] = PATH.map(([row, [left, right]], i) => ({
  id: `tappa-${i + 1}`,
  row,
  fresh: [left, right],
  keys: letters(PATH.slice(0, i + 1).map(([, pair]) => pair).join('')),
}))

export const LESSONS: Lesson[] = [
  {
    id: 'casa',
    title: 'Riga di casa',
    hint: 'a s d f   j k l ò',
    items: letters('asdfjklò'),
  },
  {
    id: 'alta',
    title: 'Riga alta',
    hint: 'q w e r t   y u i o p',
    items: letters('qwertyuiop'),
  },
  {
    id: 'bassa',
    title: 'Riga bassa',
    hint: 'z x c v b   n m , . -',
    items: letters('zxcvbnm,.-'),
  },
  {
    id: 'tutte',
    title: 'Tutte le lettere',
    hint: 'dalla a alla z',
    items: letters('abcdefghijklmnopqrstuvwxyz'),
  },
  {
    id: 'corte',
    title: 'Parole corte',
    hint: 'mare, sole, orso',
    items: words(`
      mare sole orso neve luna pane gatto cane lupo rana foca nave vela onda isola
      amo ala uva oca ape zio dado erba fiore gelo ghiro bosco casa cielo dente
      fumo gufo inno lago mano naso nido palla pera pesce pinna porta quadro riso
      rete ruota sale scala sci tana tè topo torta tuta uovo vento volpe zaino zucca
      barca bici fata foglia libro miele muso notte palo piede
    `).filter((w) => /^[a-z]+$/.test(w)),
  },
  {
    id: 'lunghe',
    title: 'Parole lunghe',
    hint: 'pinguino, balena, tempesta',
    items: words(`
      pinguino balena tempesta gabbiano iceberg merluzzo sciarpa montagna foresta
      castello bicicletta biblioteca cioccolato dinosauro elefante farfalla gelateria
      giraffa inverno lampadina marinaio navigare occhiali orizzonte palestra pescatore
      quaderno ragazzo scoiattolo squalo tartaruga temporale ombrello universo vacanza
      vulcano zanzara zucchero delfino esploratore fantasma arcobaleno astronauta
      coccodrillo stivali tramonto kayak hotel wafer yogurt jeans
    `),
  },
  {
    id: 'accenti',
    title: 'Parole con l’accento',
    hint: 'città, caffè, lunedì',
    items: words(`
      città caffè lunedì però più virtù tribù papà metà verità novità università
      martedì venerdì giovedì mercoledì così colibrì tassì menù ragù laggiù quaggiù
      gioventù oblò falò comò già là età libertà felicità velocità bontà
      è cioè tè bignè ahimè lassù giù può ciò farò sarò andrò
    `),
  },
]

/** Parole comuni per il test di velocità, da scrivere senza maiuscole. */
export const SPEED_WORDS = words(`
  di che non un per una sono con come ma lo se nel anche bene tutto della questo quando fare molto
  dove dopo sempre casa tempo anno giorno cosa uomo donna vita mano parte occhio lavoro parola
  mondo strada acqua luce notte sera mattina oggi domani ieri prima poi ancora ora adesso mai
  niente qualcosa qualcuno nessuno ogni altro altra primo ultimo nuovo vecchio grande piccolo
  bello buono lungo alto basso forte piano veloce lento caldo freddo pieno vuoto aperto chiuso
  andare venire stare vedere sentire parlare dire sapere volere potere dovere trovare prendere
  dare mettere portare tenere lasciare aprire chiudere leggere scrivere giocare correre dormire
  mangiare bere cantare ridere pensare capire cercare guardare aspettare arrivare partire tornare
  amico amica famiglia madre padre figlio sorella fratello bambino maestra scuola libro pagina
  penna carta tavolo sedia porta finestra letto cucina giardino albero fiore foglia sole luna
  stella cielo mare monte fiume lago isola vento pioggia neve ghiaccio fuoco terra pietra
  cane gatto uccello pesce cavallo pane latte frutta mela pasta torta zucchero sale piatto
  treno nave aereo auto bicicletta piazza negozio mercato paese viaggio festa musica gioco storia
  numero colore rosso verde giallo bianco nero azzurro testa cuore piede braccio voce nome
  così più già può città però verità senza sopra sotto dentro fuori vicino lontano insieme
  mentre quasi forse certo proprio subito presto tardi molti pochi tanto troppo meno
`)
