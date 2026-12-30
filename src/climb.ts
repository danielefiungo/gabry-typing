import { speedFor, type Course } from './game.ts'
import { PHASES } from './lessons.ts'

/** La "Scalata": una partita sola in cui crescono insieme velocità, affollamento e cose da scrivere, senza un tetto. */

export const LEVELS_PER_PHASE = 3
/** A ogni livello il tempo a disposizione cala del 6%. Non c'è un minimo: prima o poi vince il gioco. */
const HURRY = 0.94

export const phaseAt = (level: number) => Math.min(Math.floor((level - 1) / LEVELS_PER_PHASE), PHASES.length - 1)
export const firstLevel = (phase: number) => phase * LEVELS_PER_PHASE + 1

/** Tempo per scrivere un bersaglio: conta le lettere, così passare alle parole non è un salto improvviso. */
const pace = (level: number, text: string) => (1 + 2 * text.length) * HURRY ** (level - 1)

export const climb: Course = {
  items: (level) => PHASES[phaseAt(level)].items,
  crowd: (level) => Math.min(2 + Math.floor((level - 1) / 3), 5),
  gap: pace,
  flight: (level, text) => 3 + 2 * pace(level, text),
  // Con le lettere sono pochi tasti e un errore pesa molto; con le parole si può chiedere di più.
  goal: (level) => ({
    accuracy: level < 10 ? 80 : level < 19 ? 85 : 90,
    speed: speedFor(climb.items(level), (text) => pace(level, text)),
  }),
  // Un livello solo darebbe appena il 6% di tempo in più, e spesso le stesse richieste: non si sentirebbe.
  fall: { levels: 2, lives: 3 },
}
