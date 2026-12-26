import * as THREE from 'three'
import { mesh } from './util.ts'

/** Gli amici del pinguino: uno per ogni tappa del percorso, nello stesso ordine. */

type Extra =
  | 'zampe' | 'ali' | 'chele' | 'guscio' | 'tentacoli' | 'zanne' | 'coda' | 'corna' | 'ciuffo' | 'raggi' | 'macchia' | 'baffi'

interface Look {
  name: string
  color: string
  belly: string
  ears?: 'lunghe' | 'tonde' | 'a punta'
  nose: 'becco' | 'muso' | 'punto' | 'niente'
  extras: Extra[]
}

export const FRIENDS: Look[] = [
  { name: 'Pip il pulcino', color: '#ffd84a', belly: '#fff0a8', nose: 'becco', extras: ['ali', 'zampe', 'ciuffo'] },
  { name: 'Nina la foca', color: '#9fb2c9', belly: '#e6eef7', nose: 'muso', extras: ['ali', 'baffi'] },
  { name: 'Gino il granchio', color: '#ff6b4a', belly: '#ffb199', nose: 'niente', extras: ['chele', 'zampe'] },
  { name: 'Olmo l’orsetto', color: '#fbfdff', belly: '#ffffff', ears: 'tonde', nose: 'muso', extras: ['ali', 'zampe'] },
  { name: 'Lola la coniglietta', color: '#f3c6d6', belly: '#fff4f7', ears: 'lunghe', nose: 'punto', extras: ['zampe', 'baffi'] },
  { name: 'Teo il tricheco', color: '#a9745a', belly: '#d9ab8f', nose: 'muso', extras: ['ali', 'zanne'] },
  { name: 'Fiamma la volpe', color: '#ff8a3c', belly: '#fff4e6', ears: 'a punta', nose: 'punto', extras: ['coda', 'zampe'] },
  { name: 'Ugo il gufo', color: '#8a6bbf', belly: '#d9c9f2', ears: 'a punta', nose: 'becco', extras: ['ali', 'zampe'] },
  { name: 'Rina la rana', color: '#62c45a', belly: '#d8f5b8', nose: 'niente', extras: ['zampe', 'macchia'] },
  { name: 'Stella la stella marina', color: '#ff9fb5', belly: '#ffd0da', nose: 'niente', extras: ['raggi'] },
  { name: 'Otto il polpo', color: '#b06be0', belly: '#d9aef5', nose: 'niente', extras: ['tentacoli'] },
  { name: 'Mimì la gatta', color: '#59627f', belly: '#e9edf8', ears: 'a punta', nose: 'punto', extras: ['coda', 'zampe', 'baffi'] },
  { name: 'Tito la tartaruga', color: '#7ccf8a', belly: '#e9f5c9', nose: 'niente', extras: ['guscio', 'zampe', 'ali'] },
  { name: 'Bea la balena', color: '#4a8fe0', belly: '#dcecff', nose: 'niente', extras: ['ali', 'coda', 'ciuffo'] },
  { name: 'Nino il drago', color: '#2fb59a', belly: '#ffe58a', nose: 'muso', extras: ['corna', 'ali', 'coda', 'zampe'] },
]

const ball = new THREE.SphereGeometry(1, 36, 26)
const cone = new THREE.ConeGeometry(1, 1, 14)
const pill = new THREE.CapsuleGeometry(1, 2, 6, 12)
const paint = (color: string, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness })
const black = paint('#10142c', 0.15)
const white = paint('#ffffff', 0.3)
const orange = paint('#ff9a2e', 0.5)
const blush = new THREE.MeshStandardMaterial({ color: '#ff8f9c', transparent: true, opacity: 0.6 })

/** Alto circa 1,5, guarda verso +z, con i piedi a y = 0. */
export function buildFriend(look: Look): THREE.Group {
  const root = new THREE.Group()
  const skin = paint(look.color)
  const light = paint(look.belly)
  const dark = paint('#' + new THREE.Color(look.color).offsetHSL(0, 0, -0.16).getHexString())
  type V3 = [number, number, number]
  const part = (geo: THREE.BufferGeometry, mat: THREE.Material, pos: V3, size: V3, turn: V3 = [0, 0, 0]) => {
    const m = mesh(geo, mat, root, pos)
    m.scale.set(...size)
    m.rotation.set(...turn)
    return m
  }
  const both = (draw: (s: number) => void) => [-1, 1].forEach(draw)

  part(ball, skin, [0, 0.52, 0], [0.48, 0.52, 0.44])
  part(ball, light, [0, 0.47, 0.2], [0.34, 0.38, 0.29])
  part(ball, skin, [0, 1.08, 0.03], [0.46, 0.42, 0.42])
  both((s) => {
    part(ball, black, [s * 0.17, 1.14, 0.415], [0.062, 0.08, 0.04])
    part(ball, white, [s * 0.17 + 0.02, 1.175, 0.452], [0.02, 0.022, 0.012])
    part(ball, blush, [s * 0.29, 1.0, 0.355], [0.075, 0.05, 0.03])
  })

  if (look.nose === 'becco') part(cone, orange, [0, 1.03, 0.52], [0.085, 0.2, 0.06], [Math.PI / 2, 0, 0])
  if (look.nose === 'muso') part(ball, light, [0, 0.99, 0.37], [0.19, 0.13, 0.13])
  if (look.nose === 'muso' || look.nose === 'punto') part(ball, black, [0, 1.04, look.nose === 'muso' ? 0.5 : 0.455], [0.05, 0.038, 0.035])
  if (look.nose === 'niente') {
    const smile = mesh(new THREE.TorusGeometry(0.075, 0.016, 8, 14, Math.PI), black, root, [0, 1.03, 0.445])
    smile.rotation.z = Math.PI
  }

  both((s) => {
    if (look.ears === 'lunghe') {
      part(pill, skin, [s * 0.17, 1.68, 0], [0.09, 0.14, 0.06], [0, 0, s * -0.16])
      part(pill, light, [s * 0.17, 1.68, 0.045], [0.045, 0.1, 0.03], [0, 0, s * -0.16])
    }
    if (look.ears === 'tonde') part(ball, skin, [s * 0.32, 1.42, 0], [0.14, 0.14, 0.08])
    if (look.ears === 'a punta') part(cone, skin, [s * 0.28, 1.48, 0], [0.13, 0.32, 0.08], [0, 0, s * -0.32])
  })

  const draw: Record<Extra, () => void> = {
    zampe: () => both((s) => part(ball, look.nose === 'becco' ? orange : dark, [s * 0.2, 0.05, 0.22], [0.15, 0.07, 0.2])),
    ali: () => both((s) => part(ball, dark, [s * 0.5, 0.58, 0.02], [0.08, 0.3, 0.17], [0, 0, s * 0.45])),
    chele: () => both((s) => {
      part(pill, skin, [s * 0.56, 0.72, 0.1], [0.05, 0.1, 0.05], [0, 0, s * -0.9])
      part(ball, skin, [s * 0.76, 0.98, 0.12], [0.18, 0.2, 0.12])
      part(cone, white, [s * 0.76, 1.13, 0.17], [0.05, 0.16, 0.04], [Math.PI, 0, 0])
    }),
    guscio: () => {
      part(ball, paint('#a5713f'), [0, 0.58, -0.2], [0.56, 0.56, 0.42])
      for (const [x, y] of [[0, 0.72], [-0.4, 0.5], [0.4, 0.5]]) part(ball, paint('#c99455'), [x, y, -0.34 - (x ? 0 : 0.18)], [0.17, 0.17, 0.14])
    },
    tentacoli: () => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        part(pill, i % 2 ? dark : skin, [Math.sin(a) * 0.45, 0.14, Math.cos(a) * 0.42], [0.09, 0.12, 0.09], [Math.cos(a) * -1.1, 0, Math.sin(a) * 1.1])
      }
    },
    zanne: () => both((s) => part(cone, white, [s * 0.1, 0.78, 0.45], [0.04, 0.3, 0.04], [Math.PI, 0, 0])),
    coda: () => {
      part(ball, skin, [0.5, 0.42, -0.28], [0.17, 0.4, 0.17], [0, 0, -0.75])
      part(ball, light, [0.72, 0.66, -0.28], [0.13, 0.18, 0.13], [0, 0, -0.75])
    },
    corna: () => {
      both((s) => part(cone, orange, [s * 0.2, 1.54, 0], [0.07, 0.3, 0.07], [0, 0, s * -0.25]))
      for (const [y, z] of [[1.35, -0.32], [1.05, -0.42], [0.75, -0.46]]) part(cone, orange, [0, y, z], [0.09, 0.24, 0.07], [-1.1, 0, 0])
    },
    ciuffo: () => [-0.5, 0, 0.5].forEach((t) => part(cone, dark, [t * 0.13, 1.56, 0], [0.04, 0.2, 0.04], [0, 0, -t])),
    raggi: () => {
      for (const a of [0, 1.25, -1.25, 2.45, -2.45]) {
        part(cone, skin, [Math.sin(a) * 0.62, 0.86 + Math.cos(a) * 0.68, -0.02], [0.24, 0.6, 0.17], [0, 0, -a])
      }
    },
    macchia: () => both((s) => {
      part(ball, skin, [s * 0.22, 1.42, 0.12], [0.17, 0.17, 0.16])
      part(ball, white, [s * 0.22, 1.45, 0.2], [0.12, 0.12, 0.1])
      part(ball, black, [s * 0.22, 1.45, 0.29], [0.06, 0.07, 0.03])
    }),
    baffi: () => both((s) => [-0.05, 0.05].forEach((y) => part(pill, black, [s * 0.3, 0.98 + y, 0.42], [0.008, 0.05, 0.008], [0, 0, Math.PI / 2 + y * s * 3]))),
  }
  for (const extra of look.extras) draw[extra]()
  return root
}
