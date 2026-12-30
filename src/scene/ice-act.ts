import * as THREE from 'three'
import type { Flyer } from '../game.ts'
import { colorFor } from '../keyboard.ts'
import type { Act, Shot, View } from './act.ts'
import { FishModel } from './fish.ts'
import { Floe } from './floe.ts'
import { Hero, type Who } from './hero.ts'
import { giftBubble } from './gift.ts'
import { lerp } from './util.ts'
import { World, seaHeight } from './world.ts'

const EAT_TIME = 0.4

interface Swimmer { model: FishModel; flyer: Flyer; pos: THREE.Vector3 }
interface Snack { model: FishModel; color: string; from: THREE.Vector3; time: number }

export class IceAct implements Act {
  readonly scene = new THREE.Scene()
  readonly shots: Record<Shot, View> = {
    menu: { from: [0.6, 2.5, 8.6], to: [0, 1.75, -1] },
    play: { from: [0, 4.9, 13.2], to: [0, 2.5, -4] },
    end: { from: [2.2, 2.6, 11.5], to: [2.4, 1.1, 1] },
  }
  onFinish = () => {}

  #hero = new Hero()
  #world = new World(this.scene)
  #floe = new Floe()
  #swimmers = new Map<number, Swimmer>()
  #snacks: Snack[] = []

  constructor() {
    this.scene.add(this.#floe.root)
    this.#floe.root.add(this.#hero.root)
    this.#hero.onSplash = (at) => this.#world.splash(at, 7)
  }

  reset(shot: Shot) {
    for (const s of [...this.#swimmers.values(), ...this.#snacks]) this.scene.remove(s.model.root)
    this.#swimmers.clear()
    this.#snacks = []
    this.#floe.reset()
    this.#hero.reset(shot === 'play' ? 'play' : 'menu')
  }

  hero(who: Who) {
    this.#hero.become(who)
  }

  pointer(x: number, y: number) {
    this.#hero.lookAtPointer(x, y)
  }

  positionOf(id: number) {
    return this.#swimmers.get(id)?.pos ?? null
  }

  spawn(flyer: Flyer) {
    const model = new FishModel(
      colorFor(flyer.text[0]),
      1.2 + Math.min(flyer.text.length, 9) * 0.05,
      flyer.lane > 0 ? -0.75 : 0.75,
    )
    const pos = this.#path(flyer, flyer.t, new THREE.Vector3())
    if (flyer.bonus) model.root.add(giftBubble(flyer.bonus, 1.75))
    this.scene.add(model.root)
    this.#swimmers.set(flyer.id, { model, flyer, pos })
    this.#world.splash(pos, 6)
  }

  hit() {}

  catch(flyer: Flyer) {
    const s = this.#swimmers.get(flyer.id)
    if (!s) return
    this.#swimmers.delete(flyer.id)
    this.#snacks.push({ model: s.model, color: colorFor(flyer.text[0]), from: s.pos.clone(), time: 0 })
    this.#hero.goTo(s.pos.x)
    this.#hero.leap()
  }

  land(flyer: Flyer) {
    const s = this.#swimmers.get(flyer.id)
    if (!s) return
    this.#swimmers.delete(flyer.id)
    this.scene.remove(s.model.root)
    const broken = this.#floe.breakNear(s.pos)
    this.#world.particles.burst(s.pos, '#eef7ff', 16, 5, 0.17)
    if (broken) this.#world.splash(broken.clone().multiplyScalar(1.25), 5)
    this.#hero.mope()
  }

  regrow() {
    const at = this.#floe.regrow()
    if (at) this.#world.splash(at.clone().multiplyScalar(1.2), 4)
  }

  fall(lives: number) {
    this.#scatter()
    this.#hero.dive(() => {
      for (let i = 0; i < lives; i++) this.regrow()
    })
  }

  finale() {
    this.#scatter()
    this.#hero.dive()
  }

  /** I pesci ancora in volo tornano in mare. */
  #scatter() {
    for (const s of this.#swimmers.values()) {
      this.#world.splash(s.pos, 3)
      this.scene.remove(s.model.root)
    }
    this.#swimmers.clear()
  }

  update(dt: number, time: number, urgent: Flyer | null) {
    this.#world.update(dt, time)
    this.#floe.update(dt)
    const floe = this.#floe.root
    floe.position.y = seaHeight(0, 0, time) * 0.5
    floe.rotation.x = Math.sin(time * 0.8) * 0.012
    floe.rotation.z = Math.sin(time * 0.6 + 1) * 0.014

    const ahead = new THREE.Vector3()
    for (const s of this.#swimmers.values()) {
      this.#path(s.flyer, s.flyer.t, s.pos)
      s.model.root.position.copy(s.pos)
      s.model.root.lookAt(this.#path(s.flyer, s.flyer.t + 0.012, ahead))
      s.model.update(time)
    }

    const watched = urgent && this.#swimmers.get(urgent.id)
    this.#hero.watch(watched ? watched.pos : null)
    if (watched && urgent.typed > 0) this.#hero.goTo(watched.pos.x * 0.6)
    this.#hero.update(dt, time)
    this.#feed(dt, time)
  }

  /** Arco dal mare all'orizzonte fino al ghiaccio; rallenta avvicinandosi, così si legge meglio. */
  #path(flyer: Flyer, t: number, out: THREE.Vector3) {
    const k = 1 - (1 - Math.min(t, 1)) ** 1.7
    out.x = lerp(flyer.lane * 19, flyer.lane * 4.4, k)
    out.z = lerp(-44, 0.9, k)
    out.y = lerp(-0.6, 0.3, t) + Math.sin(Math.min(t, 1) * Math.PI) * 6.2
    if (t > 1) out.y -= (t - 1) * 20
    return out
  }

  #feed(dt: number, time: number) {
    const mouth = this.#hero.mouth.getWorldPosition(new THREE.Vector3())
    this.#snacks = this.#snacks.filter((s) => {
      s.time += dt
      const k = Math.min(s.time / EAT_TIME, 1)
      const root = s.model.root
      root.position.lerpVectors(s.from, mouth, k * k * (3 - 2 * k))
      root.position.y += Math.sin(k * Math.PI) * 0.8
      root.lookAt(mouth)
      root.scale.setScalar(lerp(1, 0.35, k ** 3))
      s.model.update(time * 1.6)
      if (k < 1) return true
      this.scene.remove(root)
      this.#world.particles.burst(mouth, s.color, 14, 4, 0.12)
      this.#hero.swallow()
      this.onFinish()
      return false
    })
  }
}
