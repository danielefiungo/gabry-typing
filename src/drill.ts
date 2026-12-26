import type { Flyer, GameEvent, Stats } from './game.ts'

/** Una tappa di "Tastiera": venti tasti da premere in ordine, senza fretta e senza vite da perdere. */

export const DRILL_LENGTH = 20
/** Precisione minima per superare una tappa. */
export const DRILL_ACCURACY = 80
/** Stelline di una tappa finita: tre con un errore al massimo, zero se non è superata. */
export const starsFor = (accuracy: number) => (accuracy >= 95 ? 3 : accuracy >= 90 ? 2 : accuracy >= DRILL_ACCURACY ? 1 : 0)
/** Quanti tasti si vedono in anticipo, compreso quello da premere adesso. */
export const AHEAD = 4

export class Drill {
  /** I prossimi tasti, dal più vicino: l'`id` è il posto nel sentiero, da 1 in su. */
  flyers: Flyer[] = []
  combo = 0
  caught = 0
  over = false
  stats: Stats = { hits: 0, misses: 0, seconds: 0, trouble: new Map() }
  readonly keys: string[]

  constructor(keys: string[], fresh: string[], weak: string[] = [], random: () => number = Math.random) {
    this.keys = sequence(keys, fresh, weak.filter((k) => keys.includes(k)), random)
  }

  get target(): Flyer | null {
    return this.flyers[0] ?? null
  }

  get urgent(): Flyer | null {
    return this.target
  }

  get nextKey(): string | null {
    return this.target?.text ?? null
  }

  update(dt: number): GameEvent[] {
    if (this.over) return []
    // Il cronometro parte dal primo tasto: prima si può guardare la tastiera con calma.
    if (this.stats.hits + this.stats.misses > 0) this.stats.seconds += dt
    const events: GameEvent[] = []
    while (this.flyers.length < AHEAD) {
      const place = this.caught + this.flyers.length
      if (place >= this.keys.length) break
      const flyer: Flyer = { id: place + 1, text: this.keys[place], typed: 0, lane: 0, t: 0, flight: Infinity }
      this.flyers.push(flyer)
      events.push({ type: 'spawn', flyer })
    }
    return events
  }

  type(raw: string): GameEvent[] {
    const flyer = this.target
    if (this.over || !flyer) return []
    const char = raw.toLowerCase()
    if (char !== flyer.text) {
      this.stats.misses++
      this.combo = 0
      this.stats.trouble.set(flyer.text, (this.stats.trouble.get(flyer.text) ?? 0) + 1)
      return [{ type: 'miss', expected: flyer.text, flyer }]
    }
    flyer.typed++
    this.stats.hits++
    this.combo++
    this.caught++
    this.flyers.shift()
    const events: GameEvent[] = [{ type: 'hit', flyer, char }, { type: 'catch', flyer, points: 0 }]
    if (this.caught === this.keys.length) {
      this.over = true
      events.push({ type: 'goal' })
    }
    return events
  }

  /** Qui non ci sono parole da lasciare a metà. */
  release(): void {}
}

/** Apre con i due tasti nuovi, poi insiste su quelli e sui tasti sbagliati spesso; mai tre uguali di fila. */
function sequence(keys: string[], fresh: string[], weak: string[], random: () => number): string[] {
  const pick = (list: string[]) => list[Math.min(Math.floor(random() * list.length), list.length - 1)]
  const out = [...fresh]
  while (out.length < DRILL_LENGTH) {
    const tired = out.at(-1) === out.at(-2) ? out.at(-1) : null
    const dice = random()
    const pool = (dice < 0.5 ? fresh : dice < 0.7 && weak.some((k) => k !== tired) ? weak : keys).filter((k) => k !== tired)
    out.push(pick(pool))
  }
  return out
}
