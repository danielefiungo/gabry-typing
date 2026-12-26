import { FINGERS, type Finger } from './keyboard.ts'

/**
 * Le due mani disegnate sopra la tastiera, in posizione di riposo.
 * Le misure sono in larghezze di tasto, contate dal centro della A.
 */

interface Point { x: number; y: number }
type Digit = Exclude<Finger, 'pollice'> | 'pollice-sx' | 'pollice-dx'

/** Dove riposa ogni polpastrello e da dove parte il dito. */
const POSE: Record<Digit, { rest: Point; knuckle: Point; width: number }> = {
  'mignolo-sx': { rest: { x: 0, y: 0 }, knuckle: { x: 0.75, y: 2.45 }, width: 0.52 },
  'anulare-sx': { rest: { x: 1, y: 0 }, knuckle: { x: 1.45, y: 2.2 }, width: 0.58 },
  'medio-sx': { rest: { x: 2, y: 0 }, knuckle: { x: 2.17, y: 2.1 }, width: 0.6 },
  'indice-sx': { rest: { x: 3, y: 0 }, knuckle: { x: 2.9, y: 2.25 }, width: 0.6 },
  'pollice-sx': { rest: { x: 4.05, y: 1.85 }, knuckle: { x: 2.95, y: 3.35 }, width: 0.64 },
  'pollice-dx': { rest: { x: 4.95, y: 1.85 }, knuckle: { x: 6.05, y: 3.35 }, width: 0.64 },
  'indice-dx': { rest: { x: 6, y: 0 }, knuckle: { x: 6.1, y: 2.25 }, width: 0.6 },
  'medio-dx': { rest: { x: 7, y: 0 }, knuckle: { x: 6.83, y: 2.1 }, width: 0.6 },
  'anulare-dx': { rest: { x: 8, y: 0 }, knuckle: { x: 7.55, y: 2.2 }, width: 0.58 },
  'mignolo-dx': { rest: { x: 9, y: 0 }, knuckle: { x: 8.25, y: 2.45 }, width: 0.52 },
}
const DIGITS = Object.keys(POSE) as Digit[]

/** Il polpastrello tocca la parte bassa del tasto, così la lettera resta leggibile. */
const BELOW_LETTER = 0.44

const PALMS = [
  'M0.5 2.45 C0.4 3.3 0.75 4.2 0.95 5.4 L3.05 5.4 C3.2 4.5 3.3 3.3 3.18 2.3 Q1.9 1.75 0.5 2.45Z',
  'M8.5 2.45 C8.6 3.3 8.25 4.2 8.05 5.4 L5.95 5.4 C5.8 4.5 5.7 3.3 5.82 2.3 Q7.1 1.75 8.5 2.45Z',
]

const svg = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v))
  return node
}

export class Hands {
  readonly root: SVGSVGElement
  #parts = new Map<Digit, { edge: SVGPathElement; skin: SVGPathElement; nail: SVGEllipseElement; tip: Point }>()
  #active: Digit | null = null
  #goal: Point | null = null

  /** `home` è il centro della A; larghezza e altezza sono quelle dell'area dei tasti. */
  constructor(home: Point, width: number, height: number) {
    this.root = svg('svg', { class: 'hands', viewBox: `0 0 ${width} ${height}`, 'aria-hidden': 'true' })
    const origin = svg('g', { transform: `translate(${home.x} ${home.y})` })
    this.root.append(origin)
    // Prima tutti i contorni e poi tutti i riempimenti: palmo e dita diventano una sagoma sola.
    const edges = svg('g', { class: 'edges' })
    const skins = svg('g', { class: 'skins' })
    const nails = svg('g', {})
    origin.append(edges, skins, nails)
    for (const d of PALMS) {
      edges.append(svg('path', { d, 'stroke-width': 0.14 }))
      skins.append(svg('path', { d, class: 'palm' }))
    }
    for (const digit of DIGITS) {
      const { rest, width: w } = POSE[digit]
      const edge = svg('path', { 'stroke-width': w + 0.14 })
      const skin = svg('path', { 'stroke-width': w })
      const color = FINGERS[digit.startsWith('pollice') ? 'pollice' : (digit as Finger)].color
      skin.style.setProperty('--finger', color)
      const nail = svg('ellipse', { rx: w * 0.27, ry: w * 0.34, fill: color, class: 'nail' })
      edges.append(edge)
      skins.append(skin)
      nails.append(nail)
      this.#parts.set(digit, { edge, skin, nail, tip: { x: rest.x, y: rest.y + BELOW_LETTER } })
      this.#draw(digit)
    }
  }

  /** Manda il dito sul tasto (posizione contata dalla A); tutte le altre dita tornano a riposo. */
  point(finger: Finger | null, key: Point | null) {
    if (this.#active) this.#parts.get(this.#active)!.skin.classList.remove('on')
    this.#active = finger && finger !== 'pollice' ? finger : null
    this.#goal = key
    if (!this.#active) return
    const { skin, nail } = this.#parts.get(this.#active)!
    skin.classList.add('on')
    skin.parentNode!.append(skin) // il dito attivo sta sopra gli altri
    nail.parentNode!.append(nail)
  }

  update(dt: number) {
    const k = 1 - Math.exp(-14 * dt)
    for (const [digit, part] of this.#parts) {
      const to = digit === this.#active && this.#goal ? this.#goal : POSE[digit].rest
      const dx = to.x - part.tip.x
      const dy = to.y + BELOW_LETTER - part.tip.y
      if (Math.abs(dx) + Math.abs(dy) < 0.002) continue
      part.tip.x += dx * k
      part.tip.y += dy * k
      this.#draw(digit)
    }
  }

  #draw(digit: Digit) {
    const { rest, knuckle } = POSE[digit]
    const { edge, skin, nail, tip } = this.#parts.get(digit)!
    // La nocca accompagna un poco il movimento, il palmo resta fermo.
    const base = { x: knuckle.x + (tip.x - rest.x) * 0.12, y: knuckle.y }
    const bend = { x: tip.x * 0.7 + base.x * 0.3, y: (tip.y + base.y) / 2 }
    const d = `M${knuckle.x} ${knuckle.y + 0.3} L${base.x} ${base.y} Q${bend.x} ${bend.y} ${tip.x} ${tip.y}`
    edge.setAttribute('d', d)
    skin.setAttribute('d', d)
    const angle = (Math.atan2(tip.x - bend.x, bend.y - tip.y) * 180) / Math.PI
    nail.setAttribute('transform', `translate(${tip.x} ${tip.y}) rotate(${angle})`)
  }
}
