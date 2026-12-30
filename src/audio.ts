/** Suoni sintetizzati al volo: nessun file da caricare. */

let ctx: AudioContext | null = null
let muted = false

const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568]

export function setMuted(value: boolean) {
  muted = value
}

/** I browser accendono l'audio solo dopo un gesto: chiamare al primo tasto o clic. */
export function wake(): AudioContext {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Con la scheda nascosta tace tutto, musica compresa. */
export function setAsleep(asleep: boolean) {
  if (ctx) void (asleep ? ctx.suspend() : ctx.resume())
}

function tone(freq: number, to: number, length: number, volume: number, type: OscillatorType, delay = 0) {
  if (!ctx || muted) return
  const at = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + length)
  gain.gain.setValueAtTime(0.0001, at)
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(gain).connect(ctx.destination)
  osc.start(at)
  osc.stop(at + length + 0.02)
}

function noise(length: number, volume: number, from: number, to: number, delay = 0) {
  if (!ctx || muted) return
  const at = ctx.currentTime + delay
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2
  const src = ctx.createBufferSource()
  src.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(from, at)
  filter.frequency.exponentialRampToValueAtTime(to, at + length)
  const gain = ctx.createGain()
  gain.gain.value = volume
  src.connect(filter).connect(gain).connect(ctx.destination)
  src.start(at)
}

export const sfx = {
  /** Ogni lettera giusta sale di una nota: la parola diventa una melodia. */
  letter: (index: number) => {
    const f = SCALE[index % SCALE.length]
    tone(f, f, 0.13, 0.12, 'triangle')
  },
  wrong: () => tone(170, 110, 0.14, 0.1, 'square'),
  gulp: () => {
    tone(260, 620, 0.12, 0.16, 'sine')
    tone(500, 180, 0.1, 0.12, 'sine', 0.1)
  },
  crack: () => {
    noise(0.5, 0.5, 5000, 200)
    tone(110, 45, 0.35, 0.25, 'sine')
  },
  bonus: () => [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, f * 1.01, 0.16, 0.1, 'sine', i * 0.05)),
  key: () => tone(620, 480, 0.04, 0.05, 'triangle'),
  level: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.2, 0.12, 'triangle', i * 0.09)),
  /** Livello da ripetere: due note che restano in sospeso, senza rimproverare. */
  retry: () => [523, 440].forEach((f, i) => tone(f, f, 0.24, 0.11, 'triangle', i * 0.16)),
  boom: () => {
    noise(0.4, 0.4, 3000, 150)
    tone(180, 50, 0.25, 0.2, 'sine')
  },
  splash: (delay = 0) => noise(0.9, 0.45, 2600, 300, delay),
  /** Caduta: un fischio che scende. */
  fall: () => tone(880, 200, 0.85, 0.12, 'sine'),
}
