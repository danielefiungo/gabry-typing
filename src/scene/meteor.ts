import * as THREE from 'three'
import { mesh, roughen } from './util.ts'

/** Un meteorite imbronciato. Guarda verso +z, con la scia dietro. */

const rockGeos = [3, 8, 14].map((seed) => roughen(new THREE.IcosahedronGeometry(1, 2), 0.24, seed))
const craterGeo = new THREE.TorusGeometry(0.2, 0.065, 8, 14)
const eyeGeo = new THREE.SphereGeometry(0.22, 20, 14)
const pupilGeo = new THREE.SphereGeometry(0.11, 14, 10)
const browGeo = new THREE.CapsuleGeometry(0.065, 0.34, 4, 10)
const flameGeo = (() => {
  const g = new THREE.ConeGeometry(0.95, 3.6, 20, 1, true)
  g.rotateX(-Math.PI / 2)
  g.translate(0, 0, -1.9)
  return g
})()

const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 })
const black = new THREE.MeshStandardMaterial({ color: '#10142c', roughness: 0.2 })

export class MeteorModel {
  readonly root = new THREE.Group()
  #rock: THREE.MeshStandardMaterial
  #flames: THREE.Mesh[] = []
  #inner = new THREE.Group()
  #phase = Math.random() * 10
  #flash = 0

  constructor(color: string, size: number, variant: number) {
    this.#inner.scale.setScalar(size)
    this.root.add(this.#inner)
    const base = new THREE.Color(color)
    const dark = base.clone().offsetHSL(0, -0.15, -0.2)
    this.#rock = new THREE.MeshStandardMaterial({ color: base, roughness: 0.85, flatShading: true, emissive: base, emissiveIntensity: 0.12 })
    const brow = new THREE.MeshStandardMaterial({ color: dark, roughness: 0.9 })
    mesh(rockGeos[variant % rockGeos.length], this.#rock, this.#inner)

    for (const [x, y, z] of [[0.75, 0.5, 0.2], [-0.72, -0.35, 0.45], [0.2, -0.75, 0.5], [-0.5, 0.78, 0.1]]) {
      const dir = new THREE.Vector3(x, y, z).normalize()
      const crater = mesh(craterGeo, brow, this.#inner)
      crater.position.copy(dir).multiplyScalar(0.96)
      crater.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir)
    }
    for (const s of [-1, 1]) {
      const eye = mesh(eyeGeo, white, this.#inner, [s * 0.32, 0.12, 0.86])
      mesh(pupilGeo, black, eye, [s * -0.03, -0.03, 0.14])
      const b = mesh(browGeo, brow, this.#inner, [s * 0.34, 0.36, 1.0])
      b.rotation.z = Math.PI / 2 + s * 0.42
    }
    for (const [scale, opacity, tint] of [[1, 0.3, color], [0.62, 0.55, '#ffe9b0']] as const) {
      const flame = new THREE.Mesh(flameGeo, new THREE.MeshBasicMaterial({
        color: tint, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }))
      flame.scale.setScalar(scale)
      this.#inner.add(flame)
      this.#flames.push(flame)
    }
  }

  /** Lampeggia e sobbalza a ogni lettera giusta. */
  flash() {
    this.#flash = 1
  }

  update(dt: number, time: number) {
    this.#flash = Math.max(0, this.#flash - dt * 5)
    this.#rock.emissiveIntensity = 0.12 + this.#flash * 0.9
    this.#inner.rotation.z = Math.sin(time * 2 + this.#phase) * 0.22
    this.#inner.position.z = -this.#flash * 0.5
    this.#flames.forEach((f, i) => {
      f.scale.z = (i ? 0.62 : 1) * (1 + Math.sin(time * 28 + this.#phase + i * 2) * 0.14)
    })
  }

  dispose() {
    this.#rock.dispose()
    for (const f of this.#flames) (f.material as THREE.Material).dispose()
  }
}
