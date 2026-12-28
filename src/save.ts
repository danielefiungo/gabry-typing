import type { Difficulty } from './game.ts'
import { LESSONS, STEPS } from './lessons.ts'
import type { Mode } from './scene/stage.ts'

/** Preferenze, record e progressi: restano nel browser di chi gioca. */

export interface Score { value: number; date: string }

export interface Saved {
  mode: Mode
  lesson: string
  difficulty: Difficulty
  /** Scalata a difficoltà crescente, esercizio finché ci sono vite, oppure sfida di un minuto. */
  length: 'scalata' | 'libera' | 'minuto'
  /** Scalata: livello più alto raggiunto e fase da cui partire. */
  climb: number
  phase: number
  /** Durata del test di velocità. */
  minutes: number
  best: Record<string, number>
  /** Classifiche: i cinque risultati migliori di ogni sfida a tempo. */
  top: Record<string, Score[]>
  step: string
  /** Stelline di ogni tappa superata, da 1 a 3. */
  stars: Record<string, number>
  /** Quanto dà ancora fastidio ogni tasto: sale a ogni errore, scende a ogni colpo giusto. */
  weak: Record<string, number>
  name: string
  /** Chi gioca: 'pinguino', oppure la tappa in fondo a cui è stato salvato. */
  hero: string
  muted: boolean
  music: boolean
  keys: boolean
}

const STORE = 'gabrytyping'
export const saved: Saved = {
  mode: 'pinguino', lesson: LESSONS[0].id, difficulty: 'facile', length: 'scalata', climb: 0, phase: 0, minutes: 1, best: {}, top: {},
  step: STEPS[0].id, stars: {}, weak: {}, name: '', hero: 'pinguino',
  muted: false, music: true, keys: true,
}

export function load() {
  try {
    // Prima la difficoltà si chiamava "pace": i record già fatti restano validi.
    const text = (localStorage.getItem(STORE) ?? '{}')
      .replaceAll('"pace":', '"difficulty":')
      .replace(/\bcalmo\b/g, 'facile')
      .replace(/\bnormale\b/g, 'medio')
      .replace(/\bveloce\b/g, 'difficile')
    Object.assign(saved, JSON.parse(text))
  } catch { /* dati illeggibili: si riparte dai valori iniziali */ }
}

export function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify(saved))
  } catch { /* navigazione privata: si gioca lo stesso */ }
}

const TOP = 5

/** Mette il risultato in classifica e dice in che posto è finito (0 = primo), o -1 se resta fuori. */
export function rank(list: Score[], value: number, date: string): number {
  if (value <= 0) return -1
  // A pari merito resta davanti chi c'era già.
  const at = list.filter((s) => s.value >= value).length
  if (at >= TOP) return -1
  list.splice(at, 0, { value, date })
  list.length = Math.min(list.length, TOP)
  return at
}

export function learn(weak: Record<string, number>, key: string, right: boolean) {
  const now = (weak[key] ?? 0) + (right ? -0.34 : 1)
  if (now <= 0) delete weak[key]
  else weak[key] = Math.min(now, 6)
}

/** I tasti su cui insistere: almeno due errori non ancora recuperati. */
export function weakKeys(weak: Record<string, number>): string[] {
  return Object.entries(weak).filter(([, n]) => n >= 1.6).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => k)
}
