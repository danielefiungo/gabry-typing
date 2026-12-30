import * as THREE from 'three'
import { FRIENDS, buildFriend } from './friends.ts'
import { buildPenguin } from './penguin.ts'
import type { Rig } from './rig.ts'
import { clamp, ease, lerp } from './util.ts'

/** Chi: il posto in `FRIENDS`, oppure null per il pinguino. */
export type Who = number | null

/** Un personaggio fermo, alto circa 1,5: per chi aspetta sul ghiaccio e per la compagnia del menu. */
export function figure(who: Who): THREE.Group {
  const root = new THREE.Group()
  const rig = who === null ? buildPenguin() : buildFriend(FRIENDS[who])
  if (who === null) rig.root.scale.setScalar(0.55)
  rig.arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * rig.armRest })
  root.add(rig.root)
  return root
}

const JUMP_TIME = 0.6
const CHEER_TIME = 1.0
const REACH = 1.7
/** Dopo una caduta: quanto resta a mollo e quanto dura il salto per tornare sul ghiaccio. */
const SOAK_TIME = 1.1
const RETURN_TIME = 0.75
const HOME = new THREE.Vector3(0, 0, 0.1)
const WATER = new THREE.Vector3(3.4, -1.35, 3.4)

type Mood = 'menu' | 'play' | 'dive' | 'swim' | 'return'

/** Chi gioca: il pinguino o uno degli amici salvati, con gli stessi movimenti. */
export class Hero {
  readonly root = new THREE.Group()
  onSplash: (at: THREE.Vector3) => void = () => {}

  #rig!: Rig
  #rigs = new Map<Who, Rig>()
  #jaw = 0

  #mood: Mood = 'menu'
  #goalX = 0
  #yaw = 0
  #side = 1
  #jump = 0
  #cheer = 0
  #sad = 0
  #gulp = 0
  #dive = 0
  /** Se c'è, dopo il tuffo torna sul ghiaccio; si chiama quando riemerge. */
  #back: (() => void) | null = null
  #blink = 2
  #waddle = 0
  #look = new THREE.Vector2()
  #watch: THREE.Vector3 | null = null

  constructor() {
    this.become(null)
    this.reset()
  }

  /** Cambia personaggio; ognuno si costruisce solo la prima volta che serve. */
  become(who: Who) {
    let rig = this.#rigs.get(who)
    if (!rig) {
      rig = who === null ? buildPenguin() : buildFriend(FRIENDS[who], true)
      if (who !== null) rig.root.scale.setScalar(1.75)
      this.#rigs.set(who, rig)
    }
    if (rig === this.#rig) return
    if (this.#rig) this.root.remove(this.#rig.root)
    this.#rig = rig
    this.root.add(rig.root)
  }

  /** Dove devono arrivare i pesci. */
  get mouth() {
    return this.#rig.mouth
  }

  reset(mood: Mood = 'menu') {
    this.#mood = mood
    this.#goalX = 0
    this.#jump = this.#cheer = this.#sad = this.#gulp = this.#dive = 0
    this.root.position.copy(HOME)
    this.root.rotation.set(0, 0, 0)
    this.root.visible = true
  }

  /** Va verso la corsia del pesce, restando sul ghiaccio che non si rompe. */
  goTo(x: number) {
    this.#goalX = clamp(x, -REACH, REACH)
  }

  watch(at: THREE.Vector3 | null) {
    this.#watch = at
  }

  /** Nel menu la testa segue il puntatore (-1..1). */
  lookAtPointer(x: number, y: number) {
    this.#look.set(x, y)
  }

  leap() {
    this.#jump = JUMP_TIME
    this.#cheer = CHEER_TIME
    this.#sad = 0
  }

  swallow() {
    this.#gulp = 0.35
  }

  mope() {
    this.#sad = 0.9
  }

  /** Si tuffa. Con `back` poi risale: viene chiamato quando riemerge, per preparare il ghiaccio. */
  dive(back: (() => void) | null = null) {
    this.#mood = 'dive'
    this.#dive = 0
    this.#back = back
  }

  update(dt: number, time: number) {
    this.#jump = Math.max(0, this.#jump - dt)
    this.#cheer = Math.max(0, this.#cheer - dt)
    this.#sad = Math.max(0, this.#sad - dt)
    this.#gulp = Math.max(0, this.#gulp - dt)

    if (this.#mood === 'dive') return this.#updateDive(dt, time)
    if (this.#mood === 'swim') return this.#updateSwim(dt, time)
    if (this.#mood === 'return') return this.#updateReturn(dt, time)

    const p = this.root.position
    const gap = this.#goalX - p.x
    const step = clamp(gap, -6.5 * dt, 6.5 * dt)
    p.x += step
    const walking = Math.abs(gap) > 0.03 ? 1 : 0
    this.#waddle = ease(this.#waddle, walking, 12, dt)

    const j = this.#jump > 0 ? 1 - this.#jump / JUMP_TIME : 0
    p.y = Math.sin(j * Math.PI) * 1.15 + Math.abs(Math.sin(time * 13)) * 0.09 * this.#waddle

    // In gioco guarda il mare di profilo; quando mangia si gira verso di noi.
    let yaw = 0
    if (this.#mood === 'play' && this.#cheer <= 0) {
      if (this.#watch) {
        const dx = this.#watch.x - p.x
        if (Math.abs(dx) > 0.7) this.#side = Math.sign(dx)
      }
      yaw = this.#side * (walking ? 1.35 : 1.0)
    }
    this.#yaw = ease(this.#yaw, yaw, 11, dt)
    this.root.rotation.y = this.#yaw
    this.root.rotation.z = Math.sin(time * 13) * 0.13 * this.#waddle

    // Molleggio: si allunga in salto, si schiaccia quando inghiotte.
    const breath = Math.sin(time * 2.4) * 0.012
    const gulp = Math.sin((this.#gulp / 0.35) * Math.PI) * 0.1
    const stretch = 1 + breath + Math.sin(j * Math.PI) * 0.08 - gulp - (this.#sad > 0 ? 0.05 : 0)
    this.#rig.body.scale.set(1 / Math.sqrt(stretch) + gulp * 0.4, stretch, 1 / Math.sqrt(stretch) + gulp * 0.4)

    this.#updateHead(dt, time)
    this.#updateLimbs(dt, time)
  }

  #updateHead(dt: number, time: number) {
    let yaw = 0
    let pitch = 0
    if (this.#mood === 'menu') {
      yaw = this.#look.x * 0.6
      pitch = -this.#look.y * 0.3
    } else if (this.#sad > 0) {
      yaw = Math.sin(time * 16) * 0.3
      pitch = 0.32
    } else if (this.#cheer > 0) {
      pitch = this.#jump > 0.25 ? -0.45 : -0.08
    } else {
      yaw = this.#side * 0.55
      pitch = -0.22
    }
    this.#rig.head.rotation.y = ease(this.#rig.head.rotation.y, yaw, 10, dt)
    this.#rig.head.rotation.x = ease(this.#rig.head.rotation.x, pitch, 10, dt)
    this.#rig.head.rotation.z = Math.sin(time * 1.3) * 0.03

    const open = this.#jump > 0.2 ? 0.75 : 0
    this.#jaw = ease(this.#jaw, open, 22, dt)
    this.#rig.open(this.#jaw)

    this.#blink -= dt
    if (this.#blink < -0.13) this.#blink = 1.6 + Math.random() * 3
    const lid = this.#blink < 0 ? 0.1 : this.#sad > 0 ? 0.55 : 1
    for (const e of this.#rig.eyes) e.scale.y = ease(e.scale.y, lid, 40, dt)
  }

  #updateLimbs(dt: number, time: number) {
    const cheering = this.#cheer > 0
    this.#rig.arms.forEach((f, i) => {
      const side = i === 0 ? -1 : 1
      let lift = 0.24 + Math.sin(time * 2.4) * 0.04
      if (cheering) lift = 1.9 + Math.sin(time * 26) * 0.35
      else if (this.#sad > 0) lift = 0.08
      else if (this.#waddle > 0.2) lift = 0.6
      // Un saluto ogni tanto, dal menu.
      else if (this.#mood === 'menu' && side === 1 && time % 6 < 1.6) lift = 2.3 + Math.sin(time * 12) * 0.35
      f.rotation.z = ease(f.rotation.z, side * this.#angle(lift), 14, dt)
    })
    this.#rig.feet.forEach((f, i) => {
      const step = Math.sin(time * 13 + i * Math.PI) * this.#waddle
      f.rotation.x = -Math.max(0, step) * 0.7 + (this.#jump > 0 ? 0.5 : 0)
      f.position.z = this.#rig.footZ * (1 + step * 0.5)
    })
    const scarf = this.#rig.scarf
    if (!scarf) return
    scarf.rotation.z = 0.12 + Math.sin(time * 2) * 0.06 - this.root.rotation.z * 1.5
    scarf.rotation.x = ease(scarf.rotation.x, this.#jump > 0 ? -1.2 : -0.4, 9, dt)
  }

  /** I gesti sono pensati per le pinne del pinguino; chele e punte partono da un'altra posizione. */
  #angle(lift: number) {
    return this.#rig.armRest + (lift - 0.24) * this.#rig.armGain
  }

  #updateDive(dt: number, time: number) {
    const before = this.#dive
    this.#dive += dt / 1.0
    const k = Math.min(this.#dive, 1)
    const p = this.root.position
    p.x = lerp(p.x, 4.3, k * 0.12)
    p.y = Math.sin(k * Math.PI) * 2.6 - k * k * 3
    p.z = 0.1 + k * 3.4
    this.root.rotation.set(0, 0.7 * k, -k * 2.7)
    for (const [i, f] of this.#rig.arms.entries()) f.rotation.z = (i ? 1 : -1) * this.#angle(1.4 + Math.sin(time * 40) * 0.5)
    if (before < 0.86 && this.#dive >= 0.86) this.onSplash(p.clone().setY(0))
    if (this.#dive >= 1.7) {
      this.#mood = 'swim'
      this.#dive = 0
      this.onSplash(WATER.clone().setY(0))
      this.#back?.()
    } else if (this.#dive >= 1) this.root.visible = false
  }

  /** Dopo il tuffo riemerge e galleggia: qui in acqua stanno tutti benissimo. */
  #updateSwim(dt: number, time: number) {
    this.root.visible = true
    this.root.position.copy(WATER)
    this.root.position.y += Math.sin(time * 2.2) * 0.1
    this.root.rotation.set(-0.12, -0.35, Math.sin(time * 1.7) * 0.07)
    this.#rig.body.scale.setScalar(1)
    this.#rig.head.rotation.set(-0.05, Math.sin(time * 0.9) * 0.3, 0)
    this.#rig.open((this.#jaw = 0))
    for (const e of this.#rig.eyes) e.scale.y = time % 3.4 < 0.13 ? 0.1 : 1
    for (const [i, f] of this.#rig.arms.entries()) f.rotation.z = (i ? 1 : -1) * this.#angle(1.5 + Math.sin(time * 5) * 0.3)
    if (!this.#back) return
    this.#dive += dt
    if (this.#dive < SOAK_TIME) return
    this.#mood = 'return'
    this.#dive = 0
    this.onSplash(WATER.clone().setY(0))
  }

  /** Un salto dall'acqua al centro del ghiaccio, e si ricomincia. */
  #updateReturn(dt: number, time: number) {
    this.#dive += dt / RETURN_TIME
    const k = Math.min(this.#dive, 1)
    this.root.position.lerpVectors(WATER, HOME, k)
    this.root.position.y += Math.sin(k * Math.PI) * 2.4
    this.root.rotation.set(-0.12 * (1 - k), -0.35 * (1 - k), Math.sin(k * Math.PI) * 0.3)
    for (const [i, f] of this.#rig.arms.entries()) f.rotation.z = (i ? 1 : -1) * this.#angle(1.9 + Math.sin(time * 26) * 0.35)
    if (k < 1) return
    this.#mood = 'play'
    this.#back = null
    this.#goalX = this.#yaw = 0
    this.#gulp = 0.35 // si schiaccia un po' quando atterra
  }
}
