import * as THREE from 'three'
import { DRILL_LENGTH } from '../drill.ts'
import type { Flyer } from '../game.ts'
import { colorFor } from '../keyboard.ts'
import type { Act, Shot, View } from './act.ts'
import { Castaway, RESCUE_TIME } from './castaway.ts'
import { Hero, figure, type Who } from './hero.ts'
import { ease, hash, mesh } from './util.ts'
import { World, seaHeight } from './world.ts'

/** Un sentiero di pezzi di ghiaccio sul mare: a ogni lettera giusta il pinguino salta su quello dopo.
 * In fondo c'è un amico da salvare. */

/** Il pinguino resta fermo a sinistra ed è il sentiero a scorrere, da leggere come una riga di testo. */
const HOME_X = -3.5
const STEP_X = 2.25
const STEP_Z = -0.35

interface Tile { root: THREE.Group; place: number; at: THREE.Vector3; time: number }

/** Dove si siedono gli amici: a gradinata dietro al pinguino. L'ultimo arrivato sta davanti. */
const SEATS: [x: number, z: number][] = [
  [2.1, -3], [-2.3, -3], [4.3, -3], [0.9, -4.6], [3.2, -4.6],
  [5.4, -4.6], [-1.4, -6.2], [2, -6.2], [4.3, -6.2], [0.5, -7.8],
  [3.2, -7.8], [5.6, -7.8], [-0.9, -9.4], [1.9, -9.4], [4.5, -9.4],
]
const seatHeight = (z: number) => Math.max(0, -z - 3) * 0.5
const FRONT: [number, number] = [2, 2.3]
const PAD = new THREE.CylinderGeometry(0.85, 0.75, 0.3, 8).translate(0, -0.15, 0)

/** Quattro sagome irregolari, usate a turno: neve sopra, ghiaccio azzurro sotto. */
const FLOES = [2, 11, 23, 37].map((seed) => {
  const outline = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 9) * Math.PI * 2 + hash(seed + i) * 0.35
    const r = 0.8 + hash(seed + i + 50) * 0.2
    return new THREE.Vector2(Math.cos(a) * r * 1.08, Math.sin(a) * r)
  })
  const geo = new THREE.ExtrudeGeometry(new THREE.Shape(outline), {
    depth: 0.6, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.08, bevelOffset: -0.07, bevelSegments: 1,
  })
  return geo.rotateX(-Math.PI / 2).translate(0, -0.68, 0)
})

export class PathAct implements Act {
  readonly scene = new THREE.Scene()
  readonly shots: Record<Shot, View> = {
    menu: { from: [HOME_X + 1.9, 2.7, 9.6], to: [HOME_X + 1.1, 1.5, -1] },
    play: { from: [0.4, 4.4, 12.6], to: [0.4, 1.5, -2] },
    end: { from: [-1.6, 3, 10.5], to: [-2.6, 1.5, -1] },
  }
  onFinish = () => {}

  #world = new World(this.scene)
  #hero = new Hero()
  #tiles: Tile[] = []
  #ice = new THREE.MeshStandardMaterial({
    color: '#dff0ff', roughness: 0.4, flatShading: true, emissive: '#2c8fd0', emissiveIntensity: 0.15,
  })
  #snow = new THREE.MeshStandardMaterial({ color: '#f2f8ff', roughness: 0.75, flatShading: true })
  #side = new THREE.MeshStandardMaterial({
    color: '#8ccdf0', roughness: 0.25, flatShading: true, emissive: '#2c8fd0', emissiveIntensity: 0.22,
  })
  /** Pezzo su cui sta il pinguino, e punto del sentiero raggiunto dallo scorrimento. */
  #place = 0
  #scroll = 0
  #party = false
  #nextLeap = 0
  #castaway: Castaway | null = null
  #who: Who = null
  /** Figure già costruite, da riusare: rifarle ogni volta lascerebbe le vecchie in memoria. */
  #seated = new Map<Who, THREE.Group>()
  #stranded = new Map<Who, THREE.Group>()
  #friends: { root: THREE.Group; body: THREE.Group; id: number; hop: number; seat: number }[] = []

  constructor() {
    const stand = new THREE.Group()
    stand.position.x = HOME_X
    stand.add(this.#hero.root)
    this.scene.add(stand)
  }

  reset(shot: Shot) {
    for (const t of this.#tiles) this.scene.remove(t.root)
    this.#tiles = []
    this.#place = this.#scroll = 0
    for (const f of this.#friends) f.root.visible = shot === 'menu'
    this.#party = false
    if (this.#castaway) this.scene.remove(this.#castaway.root)
    this.#castaway = null
    this.#hero.reset(shot === 'play' ? 'play' : 'menu')
    for (let i = 0; i <= (shot === 'play' ? 0 : 4); i++) this.#add(i)
    for (const t of this.#tiles) t.time = 1
  }

  friends(ids: number[], newest: number | null) {
    for (const f of this.#friends) this.scene.remove(f.root)
    this.#friends = ids.map((id) => {
      const root = new THREE.Group()
      const isNew = id === newest
      const [x, z] = isNew ? FRONT : SEATS[id]
      root.position.set(HOME_X + x, 0, z)
      const seat = seatHeight(z)
      mesh(PAD, this.#ice, root).scale.y = 1 + seat * 4
      const body = this.#figure(this.#seated, id)
      body.scale.setScalar(isNew ? 1.15 : 1.25)
      body.rotation.y = -x * 0.04
      root.add(body)
      this.scene.add(root)
      return { root, body, id, hop: isNew ? 1 : 0, seat }
    })
  }

  rescue(id: number) {
    this.#castaway = new Castaway(this.#figure(this.#stranded, id), FLOES[id % FLOES.length], [this.#snow, this.#side])
    this.scene.add(this.#castaway.root)
  }

  hero(who: Who) {
    this.#who = who
    this.#hero.become(who)
  }

  pointer(x: number, y: number) {
    this.#hero.lookAtPointer(x, y)
  }

  positionOf(id: number) {
    return this.#tiles.find((t) => t.place === id)?.at ?? null
  }

  spawn(flyer: Flyer) {
    this.#add(flyer.id)
  }

  hit() {}

  catch(flyer: Flyer) {
    this.#place = flyer.id
    this.#hero.leap()
    this.#world.particles.burst(new THREE.Vector3(HOME_X, 0.2, 0.6), colorFor(flyer.text), 12, 4, 0.12)
  }

  land() {}
  regrow() {}

  finale(won = true) {
    this.#party = won
    this.#nextLeap = RESCUE_TIME
    this.#castaway?.end(won)
  }

  update(dt: number, time: number) {
    this.#world.update(dt, time)
    this.#scroll = ease(this.#scroll, this.#place, 9, dt)

    this.#tiles = this.#tiles.filter((t) => {
      t.time += dt
      const ahead = t.place - this.#scroll
      const x = HOME_X + ahead * STEP_X
      const z = ahead * STEP_Z
      // Emerge quando compare e affonda quando è stato lasciato indietro.
      const rise = Math.min(t.time / 0.5, 1)
      const sink = Math.max(0, -ahead - 0.7)
      t.root.position.set(x, seaHeight(x, z, time) * 0.35 - (1 - rise) ** 3 * 1.8 - sink * 1.5, z)
      t.root.rotation.z = Math.sin(time * 0.9 + t.place) * 0.02
      t.at.copy(t.root.position)
      t.at.y -= 0.55 // l'etichetta sta appena sopra il ghiaccio
      if (ahead > -2.5) return true
      this.scene.remove(t.root)
      return false
    })
    const under = this.#tiles.find((t) => t.place === this.#place)
    this.#hero.root.parent!.position.y = ease(this.#hero.root.parent!.position.y, under?.root.position.y ?? 0, 14, dt)

    if (this.#party && (this.#nextLeap -= dt) <= 0) {
      this.#nextLeap = 0.7
      this.#hero.leap()
      for (const k of 'asdfjklò') {
        const at = new THREE.Vector3(HOME_X + (Math.random() - 0.5) * 4, 2.5 + Math.random() * 1.5, 0)
        this.#world.particles.burst(at, colorFor(k), 5, 4, 0.13)
      }
    }
    if (this.#castaway) {
      // Da lontano sta all'orizzonte, sempre in vista; negli ultimi passi entra in fila con il sentiero.
      const ahead = DRILL_LENGTH + 1 - this.#scroll
      const far = Math.max(0, ahead - 5)
      const x = HOME_X + 0.9 + Math.min(ahead, 5) * STEP_X + far * 0.08
      const z = ahead * STEP_Z - far * 0.9
      this.#castaway.root.position.set(x, seaHeight(x, z, time) * 0.35, z)
      this.#castaway.update(dt, time, far)
    }
    for (const f of this.#friends) {
      const { x, z } = f.root.position
      f.root.position.y = f.seat + seaHeight(x, z, time) * 0.4
      // Ognuno saltella quando gli va; l'ultimo arrivato non sta fermo un attimo.
      const beat = (time * (f.hop ? 1.7 : 0.45) + f.id * 0.37) % 1
      const jump = Math.max(0, Math.sin(beat * Math.PI * (f.hop ? 1 : 3))) * (beat < (f.hop ? 1 : 0.33) ? 1 : 0)
      f.body.position.y = jump * (f.hop ? 0.55 : 0.28)
      f.body.scale.y = f.body.scale.x * (1 + jump * 0.06 + Math.sin(time * 2.5 + f.id) * 0.012)
    }
    // Guarda sempre avanti, verso il prossimo pezzo.
    this.#hero.watch(FORWARD)
    this.#hero.update(dt, time)
  }

  /** Se un amico sta giocando, al suo posto c'è il pinguino. */
  #standIn(id: number): Who {
    return id === this.#who ? null : id
  }

  #figure(built: Map<Who, THREE.Group>, id: number) {
    const who = this.#standIn(id)
    let body = built.get(who)
    if (!body) built.set(who, (body = figure(who)))
    return body
  }

  #add(place: number) {
    const root = new THREE.Group()
    const floe = mesh(FLOES[place % FLOES.length], [this.#snow, this.#side], root)
    floe.rotation.y = hash(place) * 6
    if (place === DRILL_LENGTH) {
      // L'ultimo è più grande: ci devono stare in due.
      floe.scale.set(1.55, 1, 1.55)
      floe.position.set(0.65, 0, 0.2)
    }
    // Fuori vista finché il primo aggiornamento non lo mette al suo posto.
    root.position.set(HOME_X + (place - this.#scroll) * STEP_X, -5, 0)
    this.scene.add(root)
    this.#tiles.push({ root, place, at: root.position.clone(), time: 0 })
  }
}

const FORWARD = new THREE.Vector3(8, 0, 0)
