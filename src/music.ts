/**
 * Musica di sottofondo composta qui, nota per nota: nessun file da caricare.
 * I brani usano solo le note di Do maggiore, come i suoni delle lettere (vedi audio.ts):
 * così chi scrive suona sempre intonato sopra la base.
 */

export type Song = 'pinguino' | 'razzo'

/** Una battuta: accordo e otto crome di melodia ("-" = pausa). */
type Bar = [chord: keyof typeof CHORDS, melody: string]

const CHORDS = {
  C: ['C3', 'E4', 'G4', 'C5'],
  F: ['F2', 'F4', 'A4', 'C5'],
  G: ['G2', 'D4', 'G4', 'B4'],
  Am: ['A2', 'E4', 'A4', 'C5'],
  Em: ['E2', 'E4', 'G4', 'B4'],
}

const SEMITONES: Record<string, number> = { C: -9, D: -7, E: -5, F: -4, G: -2, A: 0, B: 2 }
export const frequency = (note: string) => 440 * 2 ** ((SEMITONES[note[0]] + (Number(note[1]) - 4) * 12) / 12)

interface Sheet {
  bpm: number
  /** Ritardo delle crome in levare: dà l'andatura saltellante. */
  swing: number
  bars: Bar[]
}

const penguinA: Bar[] = [
  ['C', 'E5 - G5 E5 - C5 D5 E5'],
  ['Am', 'A4 - C5 E5 - D5 C5 -'],
  ['F', 'F5 - A5 F5 - C5 D5 F5'],
  ['G', 'G5 - F5 D5 - B4 - -'],
  ['C', 'E5 - G5 E5 - C5 E5 G5'],
  ['Am', 'A5 - G5 E5 - C5 - -'],
  ['G', 'D5 - E5 F5 - D5 B4 D5'],
  ['C', 'C5 - E5 G5 C5 - - -'],
]
const penguinB: Bar[] = [
  ['F', 'A5 - - F5 - A5 C6 -'],
  ['C', 'G5 - - E5 - G5 - -'],
  ['F', 'A5 - - F5 - A5 C6 -'],
  ['G', 'B5 - G5 - D5 - - -'],
  ['Em', 'G5 - E5 - B4 - E5 -'],
  ['Am', 'A5 - E5 - C5 - - -'],
  ['F', 'F5 - A5 - G5 F5 - D5'],
  ['G', 'G5 - - - - G4 A4 B4'],
]
const rocketA: Bar[] = [
  ['Am', 'A4 - C5 - E5 - D5 C5'],
  ['F', 'A4 - - - C5 - F5 -'],
  ['C', 'E5 - - D5 - C5 G4 -'],
  ['G', 'D5 - - - B4 - G4 -'],
  ['Am', 'A4 - C5 - E5 - G5 E5'],
  ['F', 'F5 - - E5 - C5 - -'],
  ['G', 'D5 - E5 - D5 - B4 -'],
  ['C', 'C5 - - - - - - -'],
]
const rocketB: Bar[] = [
  ['F', 'C6 - A5 - F5 - A5 -'],
  ['G', 'B5 - G5 - D5 - G5 -'],
  ['Am', 'A5 - - E5 - - C5 E5'],
  ['Am', 'A5 - - - - - - -'],
  ['F', 'C6 - A5 - F5 - A5 -'],
  ['G', 'B5 - G5 - D5 - G5 -'],
  ['C', 'G5 - E5 - G5 - C6 -'],
  ['G', 'B5 - - - - - - -'],
]

export const SHEETS: Record<Song, Sheet> = {
  pinguino: { bpm: 112, swing: 0.3, bars: [...penguinA, ...penguinA, ...penguinB, ...penguinA] },
  razzo: { bpm: 122, swing: 0, bars: [...rocketA, ...rocketA, ...rocketB, ...rocketB] },
}

/** Sedicesimi in una battuta. */
const STEPS = 16

// --- Strumenti ---

interface Voice { type: OscillatorType; volume: number; length: number; attack?: number; cutoff?: number; detune?: number }

function play(out: AudioNode, freq: number, at: number, v: Voice) {
  const ctx = out.context
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = v.type
  osc.frequency.value = freq
  osc.detune.value = v.detune ?? 0
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(v.volume, at + (v.attack ?? 0.006))
  gain.gain.exponentialRampToValueAtTime(0.0001, at + v.length)
  if (v.cutoff) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = v.cutoff
    osc.connect(filter).connect(gain)
  } else osc.connect(gain)
  gain.connect(out)
  osc.start(at)
  osc.stop(at + v.length + 0.02)
}

function kick(out: AudioNode, at: number, volume: number) {
  const ctx = out.context
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.setValueAtTime(140, at)
  osc.frequency.exponentialRampToValueAtTime(45, at + 0.12)
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18)
  osc.connect(gain).connect(out)
  osc.start(at)
  osc.stop(at + 0.2)
}

const hiss = new WeakMap<BaseAudioContext, AudioBuffer>()
function shaker(out: AudioNode, at: number, volume: number, length: number, cutoff: number) {
  const ctx = out.context
  let buffer = hiss.get(ctx)
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    hiss.set(ctx, buffer)
  }
  const src = ctx.createBufferSource()
  src.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'highpass'
  filter.frequency.value = cutoff
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  src.connect(filter).connect(gain).connect(out)
  src.start(at)
  src.stop(at + length + 0.02)
}

/** Marimba: fondamentale morbida più un tocco di legno in alto. */
function marimba(out: AudioNode, freq: number, at: number, volume: number) {
  play(out, freq, at, { type: 'sine', volume, length: 0.42, attack: 0.004 })
  play(out, freq * 4, at, { type: 'sine', volume: volume * 0.22, length: 0.09, attack: 0.002 })
}

/** Suona un sedicesimo del brano. `beat` è la durata di un sedicesimo in secondi. */
export function playStep(out: AudioNode, song: Song, step: number, at: number, beat: number) {
  const { bars, swing } = SHEETS[song]
  const [chord, melody] = bars[Math.floor(step / STEPS) % bars.length]
  const s = step % STEPS
  const [bass, ...notes] = CHORDS[chord]
  const lead = s % 2 === 0 ? melody.split(' ')[s / 2] : '-'
  if (s % 4 === 2) at += beat * swing

  if (song === 'pinguino') {
    if (lead !== '-') marimba(out, frequency(lead), at, 0.3)
    // Accompagnamento "um-pa": basso sui tempi, accordo in levare.
    if (s === 0 || s === 8) play(out, frequency(bass) * (s === 8 ? 1.5 : 1), at, { type: 'triangle', volume: 0.34, length: 0.3 })
    if (s % 4 === 2) for (const n of notes) play(out, frequency(n), at, { type: 'triangle', volume: 0.075, length: 0.13, cutoff: 2600 })
    if (s === 0 || s === 8) kick(out, at, 0.26)
    if (s % 2 === 0) shaker(out, at, s % 8 === 4 ? 0.11 : 0.04, s % 8 === 4 ? 0.09 : 0.04, 6000)
  } else {
    if (lead !== '-') {
      play(out, frequency(lead), at, { type: 'square', volume: 0.1, length: 0.36, cutoff: 2400 })
      play(out, frequency(lead), at + beat * 3, { type: 'square', volume: 0.028, length: 0.3, cutoff: 1500 }) // eco
    }
    // Arpeggio continuo e basso a ottave: la spinta dei motori.
    play(out, frequency(notes[[0, 1, 2, 1][s % 4]]), at, { type: 'sawtooth', volume: 0.05, length: 0.14, cutoff: 1700, detune: 6 })
    if (s % 2 === 0) play(out, frequency(bass) * (s % 4 === 2 ? 2 : 1), at, { type: 'sawtooth', volume: 0.17, length: 0.19, cutoff: 520 })
    if (s % 4 === 0) kick(out, at, 0.34)
    if (s % 4 === 2) shaker(out, at, 0.07, 0.05, 7000)
    if (s === 4 || s === 12) shaker(out, at, 0.15, 0.14, 1800)
  }
}

// --- Esecuzione dal vivo ---

/** Tarati perché i due brani si sentano ugualmente forti, sotto i suoni del gioco. */
const VOLUME: Record<Song, number> = { pinguino: 0.5, razzo: 0.65 }
const AHEAD = 0.15

export class Music {
  #out: GainNode | null = null
  #song: Song
  #step = 0
  #nextAt = 0
  #enabled = true
  #quiet = false
  #tempo = 1

  constructor(song: Song) {
    this.#song = song
  }

  /** Chiamabile a ogni gesto: parte una volta sola. */
  start(ctx: AudioContext) {
    if (this.#out) return
    this.#out = ctx.createGain()
    this.#out.gain.value = 0.0001
    this.#out.connect(ctx.destination)
    this.#nextAt = ctx.currentTime + 0.1
    this.#mix()
    setInterval(() => this.#schedule(ctx), 30)
  }

  set song(song: Song) {
    if (song === this.#song) return
    this.#song = song
    this.#step = 0
    this.#mix()
  }

  set enabled(on: boolean) {
    this.#enabled = on
    this.#mix()
  }

  /** In pausa la musica resta, ma più piano. */
  set quiet(on: boolean) {
    this.#quiet = on
    this.#mix()
  }

  /** Un pelo più svelta a ogni livello. */
  set level(level: number) {
    this.#tempo = 1 + Math.min(level - 1, 10) * 0.015
  }

  #mix() {
    if (!this.#out) return
    const goal = this.#enabled ? VOLUME[this.#song] * (this.#quiet ? 0.35 : 1) : 0
    this.#out.gain.setTargetAtTime(goal, this.#out.context.currentTime, 0.12)
  }

  #schedule(ctx: AudioContext) {
    if (ctx.state !== 'running') return
    const now = ctx.currentTime
    if (this.#nextAt < now) this.#nextAt = now + 0.05 // dopo un blocco non recupera le note perse
    while (this.#nextAt < now + AHEAD) {
      const beat = 60 / (SHEETS[this.#song].bpm * this.#tempo) / 4
      if (this.#enabled) playStep(this.#out!, this.#song, this.#step, this.#nextAt, beat)
      this.#step++
      this.#nextAt += beat
    }
  }
}
