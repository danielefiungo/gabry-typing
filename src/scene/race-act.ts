import * as THREE from 'three'
import type { Act, Shot, View } from './act.ts'
import { Hero, type Who } from './hero.ts'
import { ease, hash, lerp, mesh, roughen } from './util.ts'
import { SEA_LEVEL, World, seaHeight } from './world.ts'

/** Il pinguino fa surf su una lastra di ghiaccio: più si scrive in fretta, più corre. */

const RANGE = 46
const FORWARD = new THREE.Vector3(8, 0, 0)

export class RaceAct implements Act {
  readonly scene = new THREE.Scene()
  readonly shots: Record<Shot, View> = {
    menu: { from: [0.6, 2.7, 9.4], to: [0.1, 1.6, -1] },
    play: { from: [0.8, 3.9, 13.5], to: [0.8, 3.5, -2] },
    end: { from: [1.2, 2.9, 11], to: [0.6, 1.7, -1] },
  }
  onFinish = () => {}

  #world = new World(this.scene)
  #hero = new Hero()
  #board = new THREE.Group()
  #ice: { mesh: THREE.Mesh; x: number }[] = []
  #pace = 0
  #speed = 1
  #spray = 0
  #party = false
  #nextLeap = 0

  constructor() {
    const top = new THREE.MeshStandardMaterial({ color: '#f2f8ff', roughness: 0.6, flatShading: true })
    const side = new THREE.MeshStandardMaterial({
      color: '#8ccdf0', roughness: 0.25, flatShading: true, emissive: '#2c8fd0', emissiveIntensity: 0.22,
    })
    const slab = mesh(new THREE.CylinderGeometry(1, 0.86, 0.42, 9), [side, top, side], this.#board, [0, -0.21, 0])
    slab.scale.set(2.5, 1, 1.35)
    this.#board.add(this.#hero.root)
    this.scene.add(this.#board)

    const chunk = new THREE.MeshStandardMaterial({ color: '#e4f0ff', roughness: 0.6, flatShading: true, emissive: '#5b8fd0', emissiveIntensity: 0.16 })
    for (let i = 0; i < 16; i++) {
      const m = mesh(roughen(new THREE.IcosahedronGeometry(1, 1), 0.5, i * 5 + 1), chunk, this.scene)
      const near = i < 4
      const size = near ? 0.35 + hash(i) * 0.25 : 0.6 + hash(i) * 1.1
      m.scale.set(size * 1.3, size, size)
      m.position.set(0, SEA_LEVEL, near ? 3.2 + hash(i + 40) * 2 : -3.5 - hash(i + 40) * 15)
      this.#ice.push({ mesh: m, x: (hash(i + 80) - 0.5) * RANGE })
    }
  }

  reset(shot: Shot) {
    this.#party = false
    this.#pace = 0
    this.#hero.reset(shot === 'play' ? 'play' : 'menu')
  }

  hero(who: Who) {
    this.#hero.become(who)
  }

  pointer(x: number, y: number) {
    this.#hero.lookAtPointer(x, y)
  }

  /** Slancio di chi scrive, da 0 a 1. */
  pace(value: number) {
    this.#pace = Math.min(value, 1)
  }

  positionOf() {
    return null
  }
  spawn() {}
  hit() {}
  catch() {}
  land() {}
  regrow() {}

  finale() {
    this.#party = true
    this.#pace = 0
    this.#nextLeap = 0
  }

  update(dt: number, time: number) {
    this.#world.update(dt, time)
    this.#speed = ease(this.#speed, lerp(1.2, 20, this.#pace), 2.5, dt)
    const push = (this.#speed - 1.2) / 18.8

    for (const c of this.#ice) {
      c.x -= this.#speed * dt
      if (c.x < -RANGE / 2) c.x += RANGE
      const { position, rotation } = c.mesh
      position.x = c.x
      position.y = SEA_LEVEL + seaHeight(c.x, position.z, time)
      rotation.z = Math.sin(time + c.x * 0.1) * 0.08
    }

    this.#board.position.y = seaHeight(0, 0, time) * 0.6 + push * 0.18 + Math.sin(time * 17) * 0.025 * push
    this.#board.rotation.z = Math.sin(time * 1.1) * 0.03 + push * 0.13

    this.#spray -= dt * push
    if (this.#spray <= 0 && push > 0.12) {
      this.#spray = 0.03
      const at = new THREE.Vector3(-2.3, SEA_LEVEL + 0.1, (Math.random() - 0.5) * 1.8)
      this.#world.particles.burst(at, '#eef8ff', 2, 1.5 + push * 3, 0.13)
    }

    if (this.#party && (this.#nextLeap -= dt) <= 0) {
      this.#nextLeap = 0.75
      this.#hero.leap()
    }
    this.#hero.watch(FORWARD)
    this.#hero.update(dt, time)
  }
}
