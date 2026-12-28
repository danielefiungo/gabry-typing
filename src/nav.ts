/** Le frecce spostano la scelta tra opzioni e pulsanti, così si gioca senza togliere le mani dalla tastiera. */

type Control = HTMLInputElement | HTMLButtonElement
const STEPS: Record<string, [x: number, y: number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
}
export const isArrow = (key: string) => key in STEPS

const boxOf = (c: Control) => (c.closest('label') ?? c).getBoundingClientRect()
/** Le opzioni di una stessa scelta stanno insieme; così i pulsanti di uno stesso riquadro. */
const sameGroup = (a: Control, b: Control) =>
  a.type === 'radio' ? a.name === (b as HTMLInputElement).name : b.type !== 'radio' && a.parentElement === b.parentElement

function pick(c: Control) {
  if (c instanceof HTMLInputElement && c.type === 'radio' && !c.checked) c.click()
  // Scegliendo un gioco il menu si ridisegna, ma l'opzione scelta resta la stessa.
  c.focus({ preventScroll: true })
  ;(c.closest('label') ?? c).scrollIntoView({ block: 'nearest' })
}

/** Si sposta tra i controlli visibili di `areas`; se non ce n'è uno attivo parte da `first`. */
export function moveFocus(key: string, areas: HTMLElement[], first: Control | null) {
  // "Gioca" non serve raggiungerlo: nel menu Invio fa partire da ogni punto.
  const all = areas.flatMap((a) => [...a.querySelectorAll<Control>('input, button:not([type=submit], [tabindex="-1"])')])
    .filter((c) => !c.disabled && c.getClientRects().length > 0)
  const current = all.find((c) => c === document.activeElement)
  if (!current) return first && pick(first)

  const [dx, dy] = STEPS[key]
  const from = boxOf(current)
  const near = (list: Control[]) => {
    let best: Control | null = null
    let least = Infinity
    for (const c of list) {
      const to = boxOf(c)
      const x = (to.left + to.right - from.left - from.right) / 2
      const y = (to.top + to.bottom - from.top - from.bottom) / 2
      const along = x * dx + y * dy
      const aside = Math.abs(x * dy) + Math.abs(y * dx)
      if (along < 8) continue
      // Di lato si resta sulla stessa riga; in verticale conta soprattutto la riga più vicina.
      if (dx && aside > from.height * 0.75) continue
      const cost = dx ? along + aside : along * 4 + aside
      if (cost < least) [best, least] = [c, cost]
    }
    return best
  }
  const inside = near(all.filter((c) => c !== current && sameGroup(current, c)))
  if (inside) return pick(inside)
  if (dx) return
  const outside = near(all.filter((c) => !sameGroup(current, c)))
  if (!outside) return
  // Entrando in un'altra scelta si parte da quella già fatta, senza cambiarla.
  const chosen = outside.type === 'radio' && all.find((c) => sameGroup(outside, c) && (c as HTMLInputElement).checked)
  pick(chosen || outside)
}
