import * as THREE from 'three'
import { canvasTexture, mesh } from './util.ts'

/** Le parti mobili di un personaggio: chi lo anima (`hero.ts`) non deve sapere chi è. */
export interface Rig {
  root: THREE.Group
  /** Tutto tranne i piedi: si allunga e si schiaccia. */
  body: THREE.Group
  head: THREE.Group
  /** Pendono lungo il corpo; ruotando attorno a z si alzano. Prima la sinistra, poi la destra. */
  arms: THREE.Group[]
  /** Posizione di riposo delle braccia, in radianti, e quanto seguono i gesti. */
  armRest: number
  armGain: number
  feet: THREE.Group[]
  footZ: number
  eyes: THREE.Group[]
  /** Dove devono arrivare i pesci. */
  mouth: THREE.Object3D
  /** Apre la bocca, da 0 (chiusa) a circa 0,75. */
  open(amount: number): void
  scarf?: THREE.Group
}

const CREAM = '#fffaf0'
const RED = '#e63b3e'

/** La sciarpa a righe di chi sta giocando: un anello e la coda che svolazza. */
export function buildScarf(parent: THREE.Object3D, ringAt: [number, number, number], tailAt: [number, number, number], size = 1) {
  const wool = canvasTexture(512, 32, (c) => {
    for (let i = 0; i < 16; i++) {
      c.fillStyle = i % 4 === 3 ? CREAM : RED
      c.fillRect(i * 32, 0, 32, 32)
    }
  })
  const ring = mesh(
    new THREE.TorusGeometry(0.56, 0.17, 16, 56), new THREE.MeshStandardMaterial({ map: wool, roughness: 0.95 }), parent, ringAt,
  )
  ring.rotation.x = Math.PI / 2 - 0.08
  ring.scale.setScalar(size)
  const strip = canvasTexture(32, 256, (c) => {
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i === 5 || i === 7 ? CREAM : RED
      c.fillRect(0, i * 32, 32, 32)
    }
  })
  const loose = new THREE.Group()
  loose.position.set(...tailAt)
  loose.scale.setScalar(size)
  parent.add(loose)
  const tail = mesh(
    new THREE.CapsuleGeometry(0.15, 0.52, 6, 16), new THREE.MeshStandardMaterial({ map: strip, roughness: 0.95 }), loose, [0, -0.32, 0.06],
  )
  tail.scale.z = 0.45
  return loose
}
