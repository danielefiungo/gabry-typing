/** Regole del gioco. Niente grafica e niente DOM: qui dentro tutto è testabile. */

export type Difficulty = 'facilissimo' | 'facile' | 'medio' | 'difficile'

interface Rules {
  /** Secondi di volo di un bersaglio, più quelli concessi per ogni lettera oltre la prima. */
  flight: number
  perLetter: number
  /** Secondi tra un bersaglio e il successivo. */
  gap: number
  /** Quanti bersagli insieme: all'inizio e al massimo. */
  crowd: [start: number, max: number]
  /** Quanto si accorciano i tempi a ogni livello, e sotto quale limite non scendono. */
  hurry: number
  floor: number
  /** Precisione minima per passare di livello. */
  accuracy: number
}

export const DIFFICULTIES: Record<Difficulty, Rules> = {
  facilissimo: { flight: 13, perLetter: 1.1, gap: 4, crowd: [1, 2], hurry: 0.98, floor: 0.8, accuracy: 80 },
  facile: { flight: 9.5, perLetter: 0.75, gap: 3, crowd: [2, 3], hurry: 0.96, floor: 0.65, accuracy: 80 },
  medio: { flight: 7, perLetter: 0.5, gap: 2.1, crowd: [3, 4], hurry: 0.94, floor: 0.5, accuracy: 85 },
  difficile: { flight: 5, perLetter: 0.32, gap: 1.4, crowd: [4, 5], hurry: 0.92, floor: 0.45, accuracy: 90 },
}

/** Quello che serve per passare al livello dopo. */
export interface Goal {
  accuracy: number
  /** Tasti giusti al minuto. */
  speed: number
}

/** Che cosa arriva e con che ritmo, livello per livello. */
export interface Course {
  items(level: number): string[]
  /** Quanti bersagli possono stare in volo insieme. */
  crowd(level: number): number
  /** Secondi di volo di questo bersaglio. */
  flight(level: number, text: string): number
  /** Secondi da questo bersaglio al successivo. */
  gap(level: number, text: string): number
  goal(level: number): Goal
  /** Finite le vite si scende di `levels` livelli e si riparte con `lives` vite. Se manca, la partita finisce. */
  fall?: { levels: number; lives: number }
}

/**
 * Velocità da chiedere quando per ogni bersaglio ci sono `seconds` secondi, a passi di 5 tasti al minuto.
 * È l'80% del ritmo con cui arrivano: chi li prende quasi tutti ce la fa.
 */
export function speedFor(items: string[], seconds: (text: string) => number): number {
  const keys = items.reduce((sum, text) => sum + text.length, 0)
  const time = items.reduce((sum, text) => sum + seconds(text), 0)
  return Math.max(10, Math.round((0.8 * keys * 60) / time / 5) * 5)
}

/** Un esercizio a difficoltà fissa: il contenuto non cambia, a ogni livello si corre un po' di più. */
export function exercise(items: string[], difficulty: Difficulty): Course {
  const { flight, perLetter, gap, crowd: [start, max], hurry, floor, accuracy } = DIFFICULTIES[difficulty]
  const speedUp = (level: number) => Math.max(floor, hurry ** (level - 1))
  const course: Course = {
    items: () => items,
    crowd: (level) => Math.min(start + Math.floor((level - 1) / 2), max),
    flight: (level, text) => (flight + perLetter * (text.length - 1)) * speedUp(level),
    gap: (level) => gap * speedUp(level),
    goal: (level) => ({
      accuracy,
      speed: speedFor(items, (text) =>
        Math.max(course.gap(level, text), course.flight(level, text) / course.crowd(level))),
    }),
  }
  return course
}

export const MAX_LIVES = 5
export const LANES = [-1, -0.5, 0, 0.5, 1]
/** Bersagli da prendere in ogni livello. */
export const CATCHES_PER_LEVEL = 8
/** Secondi di cielo vuoto prima di un livello, per leggere l'annuncio; di più se il livello va ripetuto. */
const PAUSE_BEFORE = 2.6
const PAUSE_RETRY = 4
/** Dopo una caduta c'è anche da vedere il tuffo, o il razzo che perde quota. */
const PAUSE_FALL = 5

/** Regali portati da qualche bersaglio: vita in più, tempo lento, punti doppi, via tutti. */
export type Bonus = 'vita' | 'lento' | 'doppio' | 'onda'
export const SLOW_SECONDS = 8
export const DOUBLE_SECONDS = 10
export const SWEEP_POINTS = 50
const SLOW_RATE = 0.45

export interface GameOptions {
  /** Sfida a tempo: dura questi secondi e le vite non contano. */
  seconds?: number
  /** Tasti sbagliati spesso, da far tornare più volte. */
  weak?: string[]
  /** Livello di partenza. */
  level?: number
  random?: () => number
}

export interface Flyer {
  id: number
  text: string
  /** Quante lettere sono già state battute. */
  typed: number
  lane: number
  /** 0 = appare lontano, 1 = arriva a segno. */
  t: number
  flight: number
  bonus?: Bonus
}

export type GameEvent =
  | { type: 'spawn'; flyer: Flyer }
  | { type: 'hit'; flyer: Flyer; char: string }
  | { type: 'miss'; expected: string | null; flyer: Flyer | null }
  | { type: 'catch'; flyer: Flyer; points: number }
  | { type: 'land'; flyer: Flyer; lives: number }
  /** `recovered`: superato il livello da cui si era caduti. */
  | { type: 'level'; level: number; lifeRegained: boolean; recovered: boolean }
  /** Bersagli presi tutti, ma precisione o velocità non bastano: il livello si ripete. */
  | { type: 'retry'; level: number; accuracy: number; speed: number; goal: Goal }
  /** Vite finite, ma si riparte più in basso: comincia la rimonta. */
  | { type: 'fall'; from: number; level: number; lives: number }
  | { type: 'bonus'; bonus: Bonus }
  /** Solo nel test di velocità: un tasto giusto, spazio compreso. */
  | { type: 'stroke'; char: string }
  /** Tappa finita, oppure tempo scaduto. */
  | { type: 'goal' }
  | { type: 'over' }

export interface Stats {
  hits: number
  misses: number
  /** Secondi passati a scrivere: a cielo vuoto non contano. */
  seconds: number
  /** Tasto atteso -> numero di errori. */
  trouble: Map<string, number>
}

export class Game {
  flyers: Flyer[] = []
  target: Flyer | null = null
  score = 0
  combo = 0
  bestCombo = 0
  caught = 0
  level: number
  /** Livello più alto raggiunto: con le cadute può essere sopra a quello in corso. */
  top: number
  /** Rimonta: il livello da superare per cancellare la caduta. Finché c'è, finire le vite chiude la partita. */
  comeback: number | null = null
  lives = MAX_LIVES
  over = false
  /** Secondi rimasti, nella sfida a tempo. */
  left: number | null
  /** Secondi rimasti dei potenziamenti. */
  slow = 0
  double = 0
  /** Bersagli da far partire prima del prossimo regalo. */
  nextBonus: number
  stats: Stats = { hits: 0, misses: 0, seconds: 0, trouble: new Map() }
  /** Com'è andata finora nel livello in corso. */
  wave = { caught: 0, hits: 0, misses: 0, seconds: 0 }
  /** Secondi di pausa rimasti prima che il livello cominci. */
  rest: number

  readonly #course: Course
  readonly #random: () => number
  readonly #weak: string[]
  #nextId = 1
  #untilSpawn = 0.6
  #lastText = ''

  constructor(course: Course, { seconds, weak = [], level = 1, random = Math.random }: GameOptions = {}) {
    this.#course = course
    this.level = this.top = level
    this.#random = random
    this.#weak = weak
    this.left = seconds ?? null
    this.rest = this.left === null ? PAUSE_BEFORE : 0
    this.nextBonus = 5 + Math.floor(random() * 4)
  }

  get maxFlyers(): number {
    return this.#course.crowd(this.level)
  }

  /** Che cosa serve per passare di livello. Nella sfida a tempo basta prendere i bersagli. */
  get goal(): Goal | null {
    return this.left === null ? this.#course.goal(this.level) : null
  }

  /** Il bersaglio da guardare adesso: quello agganciato, oppure il più vicino. */
  get urgent(): Flyer | null {
    if (this.target) return this.target
    return this.flyers.reduce<Flyer | null>((a, f) => (!a || f.t > a.t ? f : a), null)
  }

  get nextKey(): string | null {
    const f = this.urgent
    return f ? f.text[f.typed] : null
  }

  update(dt: number): GameEvent[] {
    if (this.over) return []
    const events: GameEvent[] = []
    if (this.rest > 0) {
      this.rest = Math.max(0, this.rest - dt)
      return events
    }
    if (this.flyers.length) {
      this.stats.seconds += dt
      this.wave.seconds += dt
    }
    if (this.left !== null) {
      this.left = Math.max(0, this.left - dt)
      if (this.left === 0) {
        this.over = true
        return [{ type: 'goal' }]
      }
    }
    // Il tempo lento frena i bersagli, non l'orologio.
    const flow = this.slow > 0 ? dt * SLOW_RATE : dt
    this.slow = Math.max(0, this.slow - dt)
    this.double = Math.max(0, this.double - dt)

    for (const f of [...this.flyers]) {
      f.t += flow / f.flight
      if (f.t < 1) continue
      this.#remove(f)
      this.combo = 0
      if (this.left === null) this.lives--
      events.push({ type: 'land', flyer: f, lives: this.lives })
      if (this.lives <= 0) {
        events.push(this.#fall() ?? { type: 'over' })
        return events
      }
    }

    this.#untilSpawn -= flow
    if (this.flyers.length === 0) this.#untilSpawn = Math.min(this.#untilSpawn, 0.5)
    // Senza orologio ne partono solo quanti ne servono: così ogni livello finisce a cielo vuoto.
    const room = this.left === null ? Math.min(this.maxFlyers, CATCHES_PER_LEVEL - this.wave.caught) : this.maxFlyers
    if (this.#untilSpawn <= 0 && this.flyers.length < room) {
      const flyer = this.#spawn()
      if (flyer) {
        events.push({ type: 'spawn', flyer })
        this.#untilSpawn = this.#course.gap(this.level, flyer.text)
      }
    }
    return events
  }

  type(raw: string): GameEvent[] {
    if (this.over || this.flyers.length === 0) return []
    const char = raw.toLowerCase()

    const flyer = this.target ?? this.#closestStartingWith(char)
    if (!flyer || flyer.text[flyer.typed] !== char) {
      const expected = this.nextKey
      this.stats.misses++
      this.wave.misses++
      this.combo = 0
      if (expected) this.stats.trouble.set(expected, (this.stats.trouble.get(expected) ?? 0) + 1)
      return [{ type: 'miss', expected, flyer: this.target }]
    }

    this.target = flyer
    flyer.typed++
    this.stats.hits++
    this.wave.hits++
    const events: GameEvent[] = [{ type: 'hit', flyer, char }]
    if (flyer.typed === flyer.text.length) events.push(...this.#catch(flyer))
    return events
  }

  /** Lascia andare la parola iniziata e ne permette un'altra. */
  release(): void {
    if (!this.target) return
    this.target.typed = 0
    this.target = null
  }

  #catch(flyer: Flyer): GameEvent[] {
    this.#remove(flyer)
    this.combo++
    this.bestCombo = Math.max(this.bestCombo, this.combo)
    this.caught++
    const bonus = 1 + Math.min(Math.floor(this.combo / 5), 4)
    const points = flyer.text.length * 10 * bonus * (this.double > 0 ? 2 : 1)
    this.score += points
    const events: GameEvent[] = [{ type: 'catch', flyer, points }]

    if (++this.wave.caught === CATCHES_PER_LEVEL) events.push(this.#endLevel())
    if (flyer.bonus) events.push(...this.#unwrap(flyer.bonus))
    return events
  }

  #endLevel(): GameEvent {
    const { goal, wave } = this
    this.wave = { caught: 0, hits: 0, misses: 0, seconds: 0 }
    const result = { accuracy: accuracy(wave), speed: keysPerMinute(wave) }
    if (goal && (result.accuracy < goal.accuracy || result.speed < goal.speed)) {
      this.rest = PAUSE_RETRY
      return { type: 'retry', level: this.level, ...result, goal }
    }
    this.level++
    this.top = Math.max(this.top, this.level)
    // Tornare al livello della caduta non basta, va superato: altrimenti si potrebbe cadere e risalire all'infinito.
    const recovered = this.comeback !== null && this.level > this.comeback
    if (recovered) this.comeback = null
    const lifeRegained = this.lives < MAX_LIVES
    if (lifeRegained) this.lives++
    if (goal) this.rest = PAUSE_BEFORE
    return { type: 'level', level: this.level, lifeRegained, recovered }
  }

  /** Vite finite: si cade più in basso, oppure la partita termina e non dà niente. */
  #fall(): GameEvent | null {
    const { fall } = this.#course
    const from = this.level
    if (!fall || this.comeback !== null || from === 1) {
      this.over = true
      return null
    }
    this.comeback = from
    this.level = Math.max(1, from - fall.levels)
    this.lives = fall.lives
    this.flyers = []
    this.target = null
    this.wave = { caught: 0, hits: 0, misses: 0, seconds: 0 }
    this.rest = PAUSE_FALL
    return { type: 'fall', from, level: this.level, lives: this.lives }
  }

  #unwrap(bonus: Bonus): GameEvent[] {
    const events: GameEvent[] = [{ type: 'bonus', bonus }]
    if (bonus === 'vita') this.lives = Math.min(this.lives + 1, MAX_LIVES)
    if (bonus === 'lento') this.slow = SLOW_SECONDS
    if (bonus === 'doppio') this.double = DOUBLE_SECONDS
    if (bonus === 'onda') {
      this.score += SWEEP_POINTS
      for (const f of [...this.flyers]) {
        f.typed = f.text.length
        f.bonus = undefined
        events.push({ type: 'hit', flyer: f, char: f.text.at(-1)! }, ...this.#catch(f))
      }
    }
    return events
  }

  #gift(): Bonus | undefined {
    if (this.nextBonus-- > 0) return undefined
    this.nextBonus = 8 + Math.floor(this.#random() * 5)
    const gifts: Bonus[] = ['lento', 'doppio', 'onda']
    // La vita arriva solo a chi ne ha persa una, e allora più spesso.
    if (this.lives < MAX_LIVES) gifts.push('vita', 'vita')
    return this.#pick(gifts)
  }

  #closestStartingWith(char: string): Flyer | undefined {
    return this.flyers.filter((f) => f.text[0] === char).sort((a, b) => b.t - a.t)[0]
  }

  #spawn(): Flyer | null {
    // Due bersagli in volo non iniziano mai con la stessa lettera: la scelta resta chiara.
    const initials = new Set(this.flyers.map((f) => f.text[0]))
    const free = this.#course.items(this.level).filter((i) => !initials.has(i[0]))
    if (free.length === 0) return null
    const fresh = free.filter((i) => i !== this.#lastText)
    const pool = fresh.length ? fresh : free
    // Circa una volta su tre tocca a un tasto che si sbaglia spesso.
    const review = pool.filter((i) => this.#weak.some((k) => i.includes(k)))
    const text = this.#pick(review.length && this.#random() < 0.35 ? review : pool)
    this.#lastText = text

    const busy = new Set(this.flyers.map((f) => f.lane))
    const lane = this.#pick(LANES.filter((l) => !busy.has(l)))
    const flight = this.#course.flight(this.level, text)
    const flyer: Flyer = { id: this.#nextId++, text, typed: 0, lane, t: 0, flight, bonus: this.#gift() }
    this.flyers.push(flyer)
    return flyer
  }

  #pick<T>(list: T[]): T {
    return list[Math.min(Math.floor(this.#random() * list.length), list.length - 1)]
  }

  #remove(flyer: Flyer): void {
    this.flyers = this.flyers.filter((f) => f !== flyer)
    if (this.target === flyer) this.target = null
  }
}

type Pace = Pick<Stats, 'hits' | 'misses' | 'seconds'>

export function accuracy(s: Pace): number {
  const total = s.hits + s.misses
  return total === 0 ? 0 : Math.round((s.hits / total) * 100)
}

/** Battute giuste al minuto. */
export function keysPerMinute(s: Pace): number {
  return Math.round(s.hits / (Math.max(s.seconds, 0.1) / 60))
}

export function hardestKeys(s: Stats, max = 4): string[] {
  return [...s.trouble].sort((a, b) => b[1] - a[1]).slice(0, max).map(([k]) => k)
}
