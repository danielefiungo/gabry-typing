/** Tastiera italiana e diteggiatura: la stessa mappa colora i tasti e i pesci. */

export type Finger =
  | 'mignolo-sx' | 'anulare-sx' | 'medio-sx' | 'indice-sx'
  | 'indice-dx' | 'medio-dx' | 'anulare-dx' | 'mignolo-dx'
  | 'pollice'

export const FINGERS: Record<Finger, { name: string; color: string }> = {
  'mignolo-sx': { name: 'mignolo sinistro', color: '#f0567a' },
  'anulare-sx': { name: 'anulare sinistro', color: '#ff8a3c' },
  'medio-sx': { name: 'medio sinistro', color: '#ffc933' },
  'indice-sx': { name: 'indice sinistro', color: '#5ec46a' },
  'indice-dx': { name: 'indice destro', color: '#22b8b0' },
  'medio-dx': { name: 'medio destro', color: '#4a9df0' },
  'anulare-dx': { name: 'anulare destro', color: '#8d7bf0' },
  'mignolo-dx': { name: 'mignolo destro', color: '#d668d6' },
  pollice: { name: 'pollice', color: '#c9d4e4' },
}

export const ROWS: string[][] = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'è', '+'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ò', 'à', 'ù'],
  ['<', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '-'],
]

const NUMBER_ROW = ['\\', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', "'", 'ì']

/** La riga dei numeri si mostra solo quando serve (la ì sta lassù). */
export function rowsFor(needed: Iterable<string>): string[][] {
  const set = new Set(needed)
  return NUMBER_ROW.some((k) => set.has(k)) ? [NUMBER_ROW, ...ROWS] : ROWS
}

const FINGER_KEYS: Record<Finger, string> = {
  'mignolo-sx': '\\1qa<z',
  'anulare-sx': '2wsx',
  'medio-sx': '3edc',
  'indice-sx': '45rtfgvb',
  'indice-dx': '67yuhjnm',
  'medio-dx': '8ik,',
  'anulare-dx': '9ol.',
  'mignolo-dx': "0'ìpè+òàù-",
  pollice: ' ',
}

const byKey = new Map<string, Finger>()
for (const [finger, keys] of Object.entries(FINGER_KEYS)) {
  for (const key of keys) byKey.set(key, finger as Finger)
}

export function fingerFor(char: string): Finger {
  return byKey.get(char) ?? 'pollice'
}

export function colorFor(char: string): string {
  return FINGERS[fingerFor(char)].color
}
