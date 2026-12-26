import * as THREE from 'three'
import { MAX_LIVES } from '../game.ts'
import { hash, mesh } from './util.ts'

/** La lastra di ghiaccio è il contatore delle vite: un nucleo e cinque pezzi che si staccano. */

const PER_CHUNK = 4
const SAMPLES = MAX_LIVES * PER_CHUNK
const START = -Math.PI / 2 + 0.35

interface Chunk {
  mesh: THREE.Mesh
  home: THREE.Vector3
  state: 'fixed' | 'adrift' | 'gone' | 'returning'
  time: number
}

const ring = (rx: number, rz: number, rough: number, seed: number) =>
  Array.from({ length: SAMPLES }, (_, i) => {
    const a = START + (i / SAMPLES) * Math.PI * 2
    const r = 1 + (hash(i + seed) - 0.5) * rough
    return new THREE.Vector2(Math.cos(a) * rx * r, Math.sin(a) * rz * r)
  })

function slab(points: THREE.Vector2[], depth: number) {
  const geo = new THREE.ExtrudeGeometry(
    new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, -p.y))),
    { depth, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.1, bevelOffset: -0.12, bevelSegments: 1 },
  )
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, -depth - 0.1, 0) // la superficie sta a y = 0
  return geo
}

export class Floe {
  readonly root = new THREE.Group()
  #chunks: Chunk[] = []

  constructor() {
    const top = new THREE.MeshStandardMaterial({ color: '#f2f8ff', roughness: 0.75, flatShading: true })
    const side = new THREE.MeshStandardMaterial({
      color: '#8ccdf0', roughness: 0.25, flatShading: true, emissive: '#2c8fd0', emissiveIntensity: 0.22,
    })
    const inner = ring(2.9, 2.2, 0.16, 3)
    const outer = ring(6, 4, 0.22, 9)
    mesh(slab(inner, 0.95), [top, side], this.root)

    for (let c = 0; c < MAX_LIVES; c++) {
      const idx = Array.from({ length: PER_CHUNK + 1 }, (_, k) => (c * PER_CHUNK + k) % SAMPLES)
      const points = [...idx.map((i) => outer[i]), ...idx.toReversed().map((i) => inner[i])]
      const mid = points.reduce((a, p) => a.add(p), new THREE.Vector2()).divideScalar(points.length)
      const geo = slab(points.map((p) => p.clone().sub(mid)), 0.7 + hash(c) * 0.25)
      const home = new THREE.Vector3(mid.x, -0.03 - hash(c + 5) * 0.06, mid.y)
      const m = mesh(geo, [top, side], this.root)
      m.position.copy(home)
      this.#chunks.push({ mesh: m, home, state: 'fixed', time: 0 })
    }
  }

  reset() {
    for (const c of this.#chunks) {
      c.state = 'fixed'
      c.mesh.visible = true
      c.mesh.position.copy(c.home)
      c.mesh.rotation.set(0, 0, 0)
    }
  }

  /** Stacca il pezzo ancora attaccato più vicino al punto colpito. */
  breakNear(at: THREE.Vector3): THREE.Vector3 | null {
    const near = this.#chunks
      .filter((c) => c.state === 'fixed' || c.state === 'returning')
      .sort((a, b) => a.home.distanceToSquared(at) - b.home.distanceToSquared(at))[0]
    if (!near) return null
    near.state = 'adrift'
    near.time = 0
    return near.home
  }

  regrow(): THREE.Vector3 | null {
    const lost = this.#chunks.find((c) => c.state === 'gone') ?? this.#chunks.find((c) => c.state === 'adrift')
    if (!lost) return null
    lost.state = 'returning'
    lost.time = 0
    return lost.home
  }

  update(dt: number) {
    for (const c of this.#chunks) {
      if (c.state === 'fixed' || c.state === 'gone') continue
      c.time += dt
      if (c.state === 'adrift') {
        const out = c.home.clone().setY(0).normalize()
        const k = c.time
        c.mesh.position.copy(c.home).addScaledVector(out, k * 0.9)
        c.mesh.position.y = c.home.y - Math.max(0, k - 0.9) ** 2 * 0.32
        c.mesh.rotation.set(out.z * k * 0.16, k * 0.06, -out.x * k * 0.16)
        if (k > 3.6) {
          c.state = 'gone'
          c.mesh.visible = false
        }
      } else {
        const k = Math.min(c.time / 0.9, 1)
        const s = 1 - (1 - k) ** 3
        c.mesh.visible = true
        c.mesh.rotation.set(0, 0, 0)
        c.mesh.position.copy(c.home)
        c.mesh.position.y = c.home.y - (1 - s) * 1.8
        if (k === 1) c.state = 'fixed'
      }
    }
  }
}
