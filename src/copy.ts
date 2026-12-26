import type { Bonus, Difficulty } from './game.ts'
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
    overTitle: 'Splash!',
    overText: 'Il ghiaccio è finito e non resta che un bel tuffo. L’acqua è fantastica.',
    caught: 'pesci presi',
  },
  razzo: {
    lost: (n: number) => (n === 1 ? 'Resta un solo scudo!' : `Uno scudo è saltato: ne restano ${n}.`),
    level: 'Uno scudo si è riacceso.',
    life: 'Vita in più: uno scudo si è riacceso!',
    overTitle: 'Si rientra!',
    overText: 'Gli scudi sono finiti e il razzo torna alla base. L’astronauta sta benone.',
    caught: 'meteoriti colpiti',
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
