import type { Flyer, GameEvent, Stats } from './game.ts'

/** Il test di velocità: parole ferme sullo schermo e un tempo che scade. */

export const SPEED_MINUTES = [1, 2, 5]
/** Più parole di quante se ne possano scrivere: il testo non finisce prima del tempo. */
const WORDS_PER_MINUTE = 240
const EXTRA = 6

export class SpeedTest {
  readonly words: string[]
  /** Quello che è stato scritto, parola per parola. */
  readonly typed: string[] = ['']
  readonly length: number
  left: number
  over = false
  combo = 0
  stats: Stats = { hits: 0, misses: 0, seconds: 0, trouble: new Map() }
  /** Slancio del momento, circa da 0 a 1: muove la scena. */
  flow = 0
  // Qui non vola niente.
  readonly flyers: Flyer[] = []
  readonly target = null
  readonly urgent = null
  readonly nextKey = null

  constructor(pool: string[], minutes: number, random: () => number = Math.random) {
    this.length = this.left = minutes * 60
    const words: string[] = []
    while (words.length < minutes * WORDS_PER_MINUTE) {
      const word = pool[Math.min(Math.floor(random() * pool.length), pool.length - 1)]
      if (word !== words.at(-1)) words.push(word)
    }
    this.words = words
  }

  /** Parola che si sta scrivendo. */
  get at(): number {
    return this.typed.length - 1
  }

  /** Il tempo parte dal primo tasto. */
  get started(): boolean {
    return this.stats.hits + this.stats.misses > 0
  }

  get rightWords(): number {
    return this.typed.filter((t, i) => i < this.at && t === this.words[i]).length
  }

  /** Come nei test classici, una "parola" vale cinque battute: solo quelle di parole giuste, spazi compresi. */
  get wordsPerMinute(): number {
    if (this.stats.seconds < 1) return 0
    const current = this.typed[this.at]
    const keys = this.typed.reduce(
      (sum, t, i) => sum + (i < this.at && t === this.words[i] ? t.length + 1 : 0),
      this.words[this.at].startsWith(current) ? current.length : 0,
    )
    return Math.round(keys / 5 / (this.stats.seconds / 60))
  }

  update(dt: number): GameEvent[] {
    if (this.over) return []
    this.flow *= Math.exp(-dt / 1.4)
    if (!this.started) return []
    this.stats.seconds = Math.min(this.stats.seconds + dt, this.length)
    this.left = this.length - this.stats.seconds
    if (this.left > 0) return []
    this.over = true
    return [{ type: 'goal' }]
  }

  type(raw: string): GameEvent[] {
    if (this.over) return []
    const char = raw.toLowerCase()
    const word = this.words[this.at]
    const text = this.typed[this.at]
    if (char === ' ') {
      if (!text || this.at === this.words.length - 1) return []
      this.typed.push('')
      return text === word ? this.#right(' ') : this.#wrong(null)
    }
    if (text.length >= word.length + EXTRA) return this.#wrong(null)
    this.typed[this.at] += char
    const expected = word[text.length] ?? null
    return char === expected ? this.#right(char) : this.#wrong(expected)
  }

  /** Backspace: cancella, e torna alla parola prima se era sbagliata. */
  release(): void {
    if (this.over) return
    const text = this.typed[this.at]
    if (text) this.typed[this.at] = text.slice(0, -1)
    else if (this.at > 0 && this.typed[this.at - 1] !== this.words[this.at - 1]) this.typed.pop()
  }

  #right(char: string): GameEvent[] {
    this.stats.hits++
    this.combo++
    this.flow = Math.min(this.flow + 0.16, 1.2)
    return [{ type: 'stroke', char }]
  }

  #wrong(expected: string | null): GameEvent[] {
    this.stats.misses++
    this.combo = 0
    if (expected) this.stats.trouble.set(expected, (this.stats.trouble.get(expected) ?? 0) + 1)
    return [{ type: 'miss', expected, flyer: null }]
  }
}
