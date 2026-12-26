export interface Lesson {
  id: string
  title: string
  hint: string
  /** Lettere singole oppure parole: ogni voce è un bersaglio. */
  items: string[]
}

const letters = (s: string) => [...s]
const words = (s: string) => s.trim().split(/\s+/)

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
