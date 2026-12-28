import { BONUS_SIGNS } from './copy.ts'
import type { Flyer } from './game.ts'
import { Hands } from './hands.ts'
import { FINGERS, colorFor, fingerFor, rowsFor } from './keyboard.ts'
import type { Stage } from './scene/stage.ts'

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = '') {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text) node.textContent = text
  return node
}

/** Etichette HTML agganciate ai bersagli 3D: il testo resta nitido a ogni distanza. */
export class Labels {
  /** Tasti in fila uno accanto all'altro: su schermi stretti le etichette si rimpiccioliscono. */
  inRow = false
  /** Sopra questa altezza ci sono i comandi: le etichette restano sotto. */
  top = 72
  #root = $('labels')
  #nodes = new Map<number, { node: HTMLElement; typed: number; lift: number }>()

  clear() {
    this.#root.replaceChildren()
    this.#nodes.clear()
  }

  wrong(flyer: Flyer) {
    const node = this.#nodes.get(flyer.id)?.node
    if (!node) return
    node.classList.remove('wrong')
    void node.offsetWidth // riavvia l'animazione
    node.classList.add('wrong')
  }

  update(flyers: Flyer[], target: Flyer | null, stage: Stage) {
    const alive = new Set(flyers.map((f) => f.id))
    for (const [id, { node }] of this.#nodes) {
      if (alive.has(id)) continue
      node.remove()
      this.#nodes.delete(id)
    }
    // Le più urgenti scelgono per prime il posto; le altre si scansano in verticale.
    const placed: { x: number; y: number; w: number; h: number }[] = []
    const queue = [...flyers].sort((a, b) => Number(b === target) - Number(a === target) || b.t - a.t)
    for (const f of queue) {
      const spot = stage.spot(f.id)
      if (!spot) continue
      let entry = this.#nodes.get(f.id)
      if (!entry) {
        entry = { node: el('div', 'label'), typed: -1, lift: 0 }
        this.#nodes.set(f.id, entry)
        this.#root.append(entry.node)
      }
      const { node } = entry
      if (entry.typed !== f.typed) {
        entry.typed = f.typed
        node.style.setProperty('--finger', colorFor(f.text[f.typed]))
        const parts = [
          ['done', f.text.slice(0, f.typed)],
          ['next', f.text[f.typed]],
          ['', f.text.slice(f.typed + 1)],
        ]
        node.replaceChildren(...parts.filter(([, t]) => t).map(([c, t]) => el('i', c, t)))
        if (f.bonus) node.prepend(el('i', `gift ${f.bonus}`, BONUS_SIGNS[f.bonus]))
      }
      const locked = f === target
      node.classList.toggle('locked', locked)
      const single = f.text.length === 1
      const size = (single ? 26 : 21) + spot.near * (single ? 22 : 13) + (locked ? 4 : 0)
      node.style.fontSize = `${this.inRow ? Math.min(size, innerWidth * (locked ? 0.075 : 0.065)) : size}px`
      const w = node.offsetWidth
      const h = node.offsetHeight
      const x = Math.min(Math.max(spot.x, w / 2 + 12), innerWidth - w / 2 - 12)
      const home = Math.max(spot.y, this.top + h)
      let y = home
      for (const p of placed) {
        const apart = Math.abs(p.x - x) >= (p.w + w) / 2 + 8 || y - h - 8 >= p.y || p.y - p.h - 8 >= y
        if (apart) continue
        const above = p.y - p.h - 8
        y = above - h >= this.top ? above : p.y + h + 8
      }
      placed.push({ x, y, w, h })
      entry.lift += (y - home - entry.lift) * 0.2
      node.style.zIndex = String(Math.round(f.t * 100) + (locked ? 200 : 0))
      node.style.transform = `translate(${x}px, ${home + entry.lift}px) translate(-50%, -100%)`
    }
  }
}

export class Keyboard {
  onKey: (char: string) => void = () => {}
  #root = $('keyboard')
  #keys = new Map<string, HTMLElement>()
  #finger = el('p')
  #next: string | null = null
  #hands: Hands | null = null
  /** Centro di ogni tasto, contato dal centro della A. */
  #spots = new Map<string, { x: number; y: number }>()

  /** Accende solo i tasti dell'esercizio. */
  show(chars: Set<string>) {
    this.#keys.clear()
    this.#next = null
    const rows = rowsFor(chars)
    // Sfalsamento reale delle file, in larghezze di tasto.
    const offsets = rows.length === 4 ? [0, 1.5, 1.75, 1.25] : [0.25, 0.5, 0]
    this.#finger.replaceChildren()
    const homeRow = rows.length - 2
    const home = { x: offsets[homeRow] + 0.5, y: homeRow + 0.5 }
    this.#spots = new Map(rows.flatMap((row, i) =>
      row.map((k, j) => [k, { x: offsets[i] + j + 0.5 - home.x, y: i - homeRow }] as const)))
    const width = Math.max(...rows.map((row, i) => offsets[i] + row.length))
    const height = rows.length + 1.9 // barra spaziatrice e dorso delle mani
    this.#hands = new Hands(home, width, height)
    const space = el('div', 'key off space')
    space.style.marginLeft = `calc(var(--u) * ${home.x + 1.6} + 2px)`
    const keys = el('div', 'keys')
    keys.style.width = `calc(var(--u) * ${width})`
    keys.style.height = `calc(var(--u) * ${height})`
    keys.append(
      ...rows.map((row, i) => {
        const line = el('div', 'row')
        line.style.paddingLeft = `calc(var(--u) * ${offsets[i]})`
        for (const k of row) {
          const key = el('button', 'key', k)
          key.type = 'button'
          key.tabIndex = -1
          key.style.setProperty('--finger', colorFor(k))
          key.classList.toggle('off', !chars.has(k))
          key.classList.toggle('bump', k === 'f' || k === 'j')
          key.addEventListener('pointerdown', (e) => {
            e.preventDefault()
            this.onKey(k)
          })
          this.#keys.set(k, key)
          line.append(key)
        }
        return line
      }),
      space,
      this.#hands.root,
    )
    this.#root.replaceChildren(this.#finger, keys)
  }

  update(dt: number) {
    this.#hands?.update(dt)
  }

  next(char: string | null) {
    if (char === this.#next) return
    if (this.#next) this.#keys.get(this.#next)?.classList.remove('next')
    this.#next = char
    this.#finger.replaceChildren()
    this.#hands?.point(char ? fingerFor(char) : null, char ? (this.#spots.get(char) ?? null) : null)
    if (!char) return
    this.#keys.get(char)?.classList.add('next')
    const finger = FINGERS[fingerFor(char)]
    const name = el('b', '', finger.name)
    name.style.setProperty('--finger', finger.color)
    this.#finger.append(name)
  }

  press(char: string) {
    const key = this.#keys.get(char.toLowerCase())
    if (!key) return
    key.classList.add('down')
    setTimeout(() => key.classList.remove('down'), 110)
  }

  get height() {
    return this.#root.offsetHeight
  }
}

let toastTimer = 0
export function toast(text: string, ms = 2200) {
  const t = $('toast')
  t.textContent = text
  t.classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => t.classList.remove('on'), ms)
}

/** Annuncio grande al centro. Resta finché il gioco non riparte. */
export function announce(title: string, lines: string[], again = false) {
  const b = $('banner')
  b.classList.toggle('again', again)
  const box = el('div')
  box.append(el('b', '', title), ...lines.map((line) => el('p', '', line)))
  b.replaceChildren(box)
}
export const hush = () => $('banner').replaceChildren()
