import type { Bonus, Difficulty, Goal } from './game.ts'
import { fingerFor, type Finger } from './keyboard.ts'
import type { Step } from './lessons.ts'
import type { Mode } from './scene/stage.ts'

/** I testi del gioco che dipendono da cosa sta succedendo. */

export const MODE_INFO: Record<Mode, string> = {
  pinguino: 'Prendi al volo i pesci prima che rompano il ghiaccio.',
  razzo: 'Colpisci i meteoriti prima che arrivino al pianeta.',
  tastiera: 'Impara dove sono i tasti, due alla volta e senza fretta.',
  velocita: 'Quante parole riesci a scrivere prima che scada il tempo?',
}

export const COPY = {
  pinguino: {
    lost: (n: number) => (n === 1 ? 'Resta un solo pezzo di ghiaccio!' : `Si è staccato un pezzo di ghiaccio: ne restano ${n}.`),
    level: 'Un pezzo di ghiaccio è tornato a galla.',
    life: 'Vita in più: è tornato un pezzo di ghiaccio!',
    fall: (n: number) => `Che tuffo! Il ghiaccio riparte da ${n} pezzi.`,
    overTitle: 'Splash!',
    overText: 'Il ghiaccio è finito e non resta che un bel tuffo. L’acqua è fantastica.',
    caught: 'pesci presi',
    toGo: (n: number) => (n === 1 ? 'Manca 1 pesce' : `Mancano ${n} pesci`),
  },
  razzo: {
    lost: (n: number) => (n === 1 ? 'Resta un solo scudo!' : `Uno scudo è saltato: ne restano ${n}.`),
    level: 'Uno scudo si è riacceso.',
    life: 'Vita in più: uno scudo si è riacceso!',
    fall: (n: number) => `Si perde quota! Si riaccendono ${n} scudi.`,
    overTitle: 'Si rientra!',
    overText: 'Gli scudi sono finiti e il razzo torna alla base. L’astronauta sta benone.',
    caught: 'meteoriti colpiti',
    toGo: (n: number) => (n === 1 ? 'Manca 1 meteorite' : `Mancano ${n} meteoriti`),
  },
}

export const BONUS_TEXT: Record<Exclude<Bonus, 'vita'>, string> = {
  lento: 'Tempo lento per 8 secondi!',
  doppio: 'Punti doppi per 10 secondi!',
  onda: 'Via tutti, e 50 punti in più!',
}
export const BONUS_SIGNS: Record<Bonus, string> = { vita: '♥', lento: '½', doppio: '×2', onda: '✦' }

export const DIFFICULTY_NAMES: Record<Difficulty, string> = {
  facilissimo: 'Facilissimo', facile: 'Facile', medio: 'Medio', difficile: 'Difficile',
}

/** "80%" vuole l'articolo giusto: l'80, l'85, il 90. */
const percent = (n: number) => `${n >= 80 && n < 90 ? 'l’' : 'il '}${n}%`
export const goalText = ({ accuracy, speed }: Goal) =>
  `Per passare: almeno ${percent(accuracy)} di precisione e ${speed} tasti al minuto.`
/** Dopo una caduta: che cosa serve per cancellarla. */
export const comebackText = (level: number) => `Rimonta: supera il livello ${level}`
/** Che cosa è mancato per passare di livello. */
export const missedText = (accuracy: number, speed: number, goal: Goal) => [
  ...(accuracy < goal.accuracy ? [`Precisione ${accuracy}%: serve almeno ${percent(goal.accuracy)}. Vai più piano.`] : []),
  ...(speed < goal.speed ? [`Velocità ${speed}: servono almeno ${goal.speed} tasti al minuto.`] : []),
]

const PAIRS: Partial<Record<Finger, string>> = {
  'mignolo-sx': 'i mignoli', 'anulare-sx': 'gli anulari', 'medio-sx': 'i medi', 'indice-sx': 'gli indici',
}
const SIGNS: Record<string, string> = { ',': 'virgola', '.': 'punto', '-': 'trattino' }
export const nameOf = (key: string) => SIGNS[key] ?? key.toUpperCase()
/** "F e J, con gli indici" */
export const describe = ({ fresh: [left, right] }: Step) =>
  `${nameOf(left)} e ${nameOf(right)}, con ${PAIRS[fingerFor(left)]}`

export const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n)
export const today = () => new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' })
export const clock = (seconds: number) => {
  const s = Math.ceil(seconds)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
