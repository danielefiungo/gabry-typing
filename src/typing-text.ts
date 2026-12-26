import type { SpeedTest } from './speed.ts'
import { $, el } from './ui.ts'

/** Il testo del test di velocità: tre righe che scorrono quando si va a capo. */
export class TypingText {
  #box = $('text')
  #lines = el('div')
  #words: HTMLElement[] = []
  #test: SpeedTest | null = null
  #drawn = 0

  show(test: SpeedTest) {
    this.#test = test
    this.#drawn = 0
    this.#words = test.words.map((w) => {
      const node = el('span')
      node.append(...[...w].map((c) => el('i', '', c)))
      return node
    })
    this.#lines = el('div')
    this.#lines.append(...this.#words.flatMap((w) => [w, document.createTextNode(' ')]))
    this.#box.replaceChildren(this.#lines)
    this.update()
  }

  /** Ridisegna la parola di adesso e quelle toccate dall'ultimo aggiornamento. */
  update() {
    const test = this.#test
    if (!test) return
    for (let i = Math.min(this.#drawn, test.at); i <= Math.max(this.#drawn, test.at); i++) this.#draw(test, i)
    this.#drawn = test.at
    this.scroll()
  }

  /** La riga di adesso sta in mezzo, tranne all'inizio. */
  scroll() {
    const word = this.#words[this.#drawn]
    if (!word) return
    const line = parseFloat(getComputedStyle(this.#box).lineHeight)
    this.#lines.style.translate = `0 ${-Math.max(0, word.offsetTop - line)}px`
  }

  #draw(test: SpeedTest, i: number) {
    const word = test.words[i]
    const typed = test.typed[i] ?? ''
    const now = i === test.at
    const node = this.#words[i]
    node.className = now ? 'now' : i < test.at && typed !== word ? 'bad' : ''
    const letters = [...word].map((c, k) =>
      el('i', k < typed.length ? (typed[k] === c ? 'ok' : 'no') : now && k === typed.length ? 'caret' : '', c))
    letters.push(...[...typed.slice(word.length)].map((c) => el('i', 'no', c)))
    if (now && typed.length >= word.length) letters.at(-1)!.classList.add('caret-end')
    node.replaceChildren(...letters)
  }
}
