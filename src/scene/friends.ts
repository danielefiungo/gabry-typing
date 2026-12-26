import * as THREE from 'three'
import { buildScarf, type Rig } from './rig.ts'
import { mesh } from './util.ts'

/** Gli amici del pinguino: uno per ogni tappa del percorso, nello stesso ordine. */

type Extra =
  | 'zampe' | 'ali' | 'chele' | 'guscio' | 'tentacoli' | 'zanne' | 'coda' | 'corna' | 'ciuffo' | 'raggi' | 'macchia' | 'baffi'

interface Look {
  /** Nome e soprannome, come nelle frasi: la prima parola è il nome. */
  name: string
  species: string
  color: string
  belly: string
  ears?: 'lunghe' | 'tonde' | 'a punta'
  nose: 'becco' | 'muso' | 'punto' | 'niente'
  extras: Extra[]
}

export const PENGUIN = { name: 'Pino il pinguino', species: 'pinguino' }

export const FRIENDS: Look[] = [
  { name: 'Pip il pulcino', species: 'pulcino', color: '#ffd84a', belly: '#fff0a8', nose: 'becco', extras: ['ali', 'zampe', 'ciuffo'] },
  { name: 'Nina la foca', species: 'foca', color: '#9fb2c9', belly: '#e6eef7', nose: 'muso', extras: ['ali', 'baffi'] },
  { name: 'Gino il granchio', species: 'granchio', color: '#ff6b4a', belly: '#ffb199', nose: 'niente', extras: ['chele', 'zampe'] },
  { name: 'Olmo l’orsetto', species: 'orso polare', color: '#fbfdff', belly: '#ffffff', ears: 'tonde', nose: 'muso', extras: ['ali', 'zampe'] },
  { name: 'Lola la coniglietta', species: 'coniglio', color: '#f3c6d6', belly: '#fff4f7', ears: 'lunghe', nose: 'punto', extras: ['zampe', 'baffi'] },
  { name: 'Teo il tricheco', species: 'tricheco', color: '#a9745a', belly: '#d9ab8f', nose: 'muso', extras: ['ali', 'zanne'] },
  { name: 'Fiamma la volpe', species: 'volpe', color: '#ff8a3c', belly: '#fff4e6', ears: 'a punta', nose: 'punto', extras: ['coda', 'zampe'] },
  { name: 'Ugo il gufo', species: 'gufo', color: '#8a6bbf', belly: '#d9c9f2', ears: 'a punta', nose: 'becco', extras: ['ali', 'zampe'] },
  { name: 'Rina la rana', species: 'rana', color: '#62c45a', belly: '#d8f5b8', nose: 'niente', extras: ['zampe', 'macchia'] },
  { name: 'Stella la stella marina', species: 'stella marina', color: '#ff9fb5', belly: '#ffd0da', nose: 'niente', extras: ['raggi'] },
  { name: 'Otto il polpo', species: 'polpo', color: '#b06be0', belly: '#d9aef5', nose: 'niente', extras: ['tentacoli'] },
  { name: 'Mimì la gatta', species: 'gatto', color: '#59627f', belly: '#e9edf8', ears: 'a punta', nose: 'punto', extras: ['coda', 'zampe', 'baffi'] },
  { name: 'Tito la tartaruga', species: 'tartaruga', color: '#7ccf8a', belly: '#e9f5c9', nose: 'niente', extras: ['guscio', 'zampe', 'ali'] },
  { name: 'Bea la balena', species: 'balena', color: '#4a8fe0', belly: '#dcecff', nose: 'niente', extras: ['ali', 'coda', 'ciuffo'] },
  { name: 'Nino il drago', species: 'drago', color: '#2fb59a', belly: '#ffe58a', nose: 'muso', extras: ['corna', 'ali', 'coda', 'zampe'] },
]

const ball = new THREE.SphereGeometry(1, 36, 26)
const cone = new THREE.ConeGeometry(1, 1, 14)
const pill = new THREE.CapsuleGeometry(1, 2, 6, 12)
const paint = (color: string, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness })
const black = paint('#10142c', 0.15)
const white = paint('#ffffff', 0.3)
const orange = paint('#ff9a2e', 0.5)
const throat = paint('#7a1f33')
const blush = new THREE.MeshStandardMaterial({ color: '#ff8f9c', transparent: true, opacity: 0.6 })

type V3 = [number, number, number]
const NECK = 0.8

/** Alto circa 1,5, guarda verso +z, con i piedi a y = 0. Chi gioca (`hero`) porta la sciarpa. */
export function buildFriend(look: Look, hero = false): Rig {
  const root = new THREE.Group()
  const body = new THREE.Group()
  const head = new THREE.Group()
  root.add(body)
  body.add(head)
  // La testa gira sul collo, ma le sue parti si disegnano con le stesse misure del corpo.
  head.position.y = NECK
  const face = new THREE.Group()
  face.position.y = -NECK
  head.add(face)

  const skin = paint(look.color)
  const light = paint(look.belly)
  const dark = paint('#' + new THREE.Color(look.color).offsetHSL(0, 0, -0.16).getHexString())
  const part = (parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, pos: V3, size: V3, turn: V3 = [0, 0, 0]) => {
    const m = mesh(geo, mat, parent, pos)
    m.scale.set(...size)
    m.rotation.set(...turn)
    return m
  }
  const both = (draw: (s: number) => void) => [-1, 1].forEach(draw)
  const joint = (parent: THREE.Object3D, list: THREE.Group[], at: V3) => {
    const g = new THREE.Group()
    g.position.set(...at)
    parent.add(g)
    list.push(g)
    return g
  }
  const has = (extra: Extra) => look.extras.includes(extra)
  const eyes: THREE.Group[] = []
  const arms: THREE.Group[] = []
  const feet: THREE.Group[] = []
  let armRest = 0.42
  let armGain = 0.95

  part(body, ball, skin, [0, 0.52, 0], [0.48, 0.52, 0.44])
  part(body, ball, light, [0, 0.47, 0.2], [0.34, 0.38, 0.29])
  part(face, ball, skin, [0, 1.08, 0.03], [0.46, 0.42, 0.42])
  both((s) => {
    part(face, ball, blush, [s * 0.29, 1.0, 0.355], [0.075, 0.05, 0.03])
    if (has('macchia')) {
      // Gli occhi della rana stanno in cima alla testa.
      part(face, ball, skin, [s * 0.22, 1.42, 0.12], [0.17, 0.17, 0.16])
      const eye = joint(face, eyes, [s * 0.22, 1.45, 0.2])
      part(eye, ball, white, [0, 0, 0], [0.12, 0.12, 0.1])
      part(eye, ball, black, [0, 0, 0.09], [0.06, 0.07, 0.03])
    } else {
      const eye = joint(face, eyes, [s * 0.17, 1.14, 0.415])
      part(eye, ball, black, [0, 0, 0], [0.062, 0.08, 0.04])
      part(eye, ball, white, [0.02, 0.035, 0.037], [0.02, 0.022, 0.012])
    }
  })

  // La bocca aperta si vede solo mentre mangia o esulta.
  const muzzle = look.nose === 'muso'
  const mouth = new THREE.Object3D()
  mouth.position.set(0, muzzle ? 0.92 : 0.95, muzzle ? 0.46 : 0.42)
  face.add(mouth)
  const gape = part(mouth, ball, throat, [0, 0, 0], [0.09, 0.1, 0.05])
  gape.visible = false
  if (look.nose === 'becco') part(face, cone, orange, [0, 1.03, 0.52], [0.085, 0.2, 0.06], [Math.PI / 2, 0, 0])
  if (muzzle) part(face, ball, light, [0, 0.99, 0.37], [0.19, 0.13, 0.13])
  if (muzzle || look.nose === 'punto') part(face, ball, black, [0, 1.04, muzzle ? 0.5 : 0.455], [0.05, 0.038, 0.035])
  const smile = look.nose === 'niente' ? mesh(new THREE.TorusGeometry(0.075, 0.016, 8, 14, Math.PI), black, face, [0, 1.03, 0.445]) : null
  if (smile) smile.rotation.z = Math.PI

  both((s) => {
    if (look.ears === 'lunghe') {
      part(face, pill, skin, [s * 0.17, 1.68, 0], [0.09, 0.14, 0.06], [0, 0, s * -0.16])
      part(face, pill, light, [s * 0.17, 1.68, 0.045], [0.045, 0.1, 0.03], [0, 0, s * -0.16])
    }
    if (look.ears === 'tonde') part(face, ball, skin, [s * 0.32, 1.42, 0], [0.14, 0.14, 0.08])
    if (look.ears === 'a punta') part(face, cone, skin, [s * 0.28, 1.48, 0], [0.13, 0.32, 0.08], [0, 0, s * -0.32])
  })

  const draw: Record<Extra, () => void> = {
    zampe: () => both((s) => {
      part(joint(root, feet, [s * 0.2, 0.05, 0.22]), ball, look.nose === 'becco' ? orange : dark, [0, 0, 0], [0.15, 0.07, 0.2])
    }),
    ali: () => both((s) => part(joint(body, arms, [s * 0.38, 0.84, 0.02]), ball, dark, [0, -0.28, 0], [0.08, 0.3, 0.17])),
    chele: () => {
      armRest = 2.35
      armGain = 0.25
      both((s) => {
        const arm = joint(body, arms, [s * 0.42, 0.6, 0.11])
        part(arm, pill, skin, [0, -0.2, 0], [0.05, 0.1, 0.05])
        part(arm, ball, skin, [0, -0.51, 0], [0.18, 0.2, 0.12])
        part(arm, cone, white, [0, -0.66, 0.05], [0.05, 0.16, 0.04])
      })
    },
    guscio: () => {
      part(body, ball, paint('#a5713f'), [0, 0.58, -0.2], [0.56, 0.56, 0.42])
      for (const [x, y] of [[0, 0.72], [-0.4, 0.5], [0.4, 0.5]]) {
        part(body, ball, paint('#c99455'), [x, y, -0.34 - (x ? 0 : 0.18)], [0.17, 0.17, 0.14])
      }
    },
    tentacoli: () => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        part(body, pill, i % 2 ? dark : skin, [Math.sin(a) * 0.45, 0.14, Math.cos(a) * 0.42], [0.09, 0.12, 0.09], [Math.cos(a) * -1.1, 0, Math.sin(a) * 1.1])
      }
    },
    zanne: () => both((s) => part(face, cone, white, [s * 0.1, 0.8, 0.52], [0.045, 0.32, 0.045], [Math.PI, 0, 0])),
    coda: () => {
      part(body, ball, skin, [0.5, 0.42, -0.28], [0.17, 0.4, 0.17], [0, 0, -0.75])
      part(body, ball, light, [0.72, 0.66, -0.28], [0.13, 0.18, 0.13], [0, 0, -0.75])
    },
    corna: () => {
      both((s) => part(face, cone, orange, [s * 0.2, 1.54, 0], [0.07, 0.3, 0.07], [0, 0, s * -0.25]))
      for (const [y, z] of [[1.35, -0.32], [1.05, -0.42], [0.75, -0.46]]) part(y > 1 ? face : body, cone, orange, [0, y, z], [0.09, 0.24, 0.07], [-1.1, 0, 0])
    },
    ciuffo: () => [-0.5, 0, 0.5].forEach((t) => part(face, cone, dark, [t * 0.13, 1.56, 0], [0.04, 0.2, 0.04], [0, 0, -t])),
    raggi: () => {
      // Cinque punte: una in testa, due come braccia, due come gambe.
      part(face, cone, skin, [0, 1.54, -0.02], [0.24, 0.6, 0.17])
      for (const a of [2.45, -2.45]) part(body, cone, skin, [Math.sin(a) * 0.62, 0.86 + Math.cos(a) * 0.68, -0.02], [0.24, 0.6, 0.17], [0, 0, -a])
      armRest = 1.85
      armGain = 0.3
      both((s) => part(joint(body, arms, [s * 0.02, 0.86, -0.02]), cone, skin, [0, -0.64, 0], [0.24, 0.6, 0.17], [Math.PI, 0, 0]))
    },
    macchia: () => {},
    baffi: () => both((s) => [-0.05, 0.05].forEach((y) => part(face, pill, black, [s * 0.3, 0.98 + y, 0.42], [0.008, 0.05, 0.008], [0, 0, Math.PI / 2 + y * s * 3]))),
  }
  for (const extra of look.extras) draw[extra]()
  if (!arms.length && !has('tentacoli')) {
    both((s) => part(joint(body, arms, [s * 0.38, 0.8, 0.06]), ball, skin, [0, -0.2, 0], [0.085, 0.23, 0.11]))
  }
  arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * armRest })

  return {
    root, body, head, arms, armRest, armGain, feet, footZ: 0.22, eyes, mouth,
    scarf: hero ? buildScarf(body, [0, 0.76, 0.02], [0.24, 0.75, 0.44], 0.68) : undefined,
    open(amount) {
      gape.visible = amount > 0.06
      gape.scale.y = 0.13 * Math.min(amount / 0.7, 1)
      if (smile) smile.visible = !gape.visible
    },
  }
}
