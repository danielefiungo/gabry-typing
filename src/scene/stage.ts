import * as THREE from 'three'
import type { Flyer } from '../game.ts'
import type { Act, Shot } from './act.ts'
import type { Who } from './hero.ts'
import { IceAct } from './ice-act.ts'
import { PathAct } from './path-act.ts'
import { RaceAct } from './race-act.ts'
import { SpaceAct } from './space-act.ts'
import { ease } from './util.ts'

export type Mode = 'pinguino' | 'razzo' | 'tastiera' | 'velocita'

const ACTS: Record<Mode, new () => Act> = { pinguino: IceAct, razzo: SpaceAct, tastiera: PathAct, velocita: RaceAct }

export interface ScreenSpot {
  x: number
  y: number
  /** 0 lontano, 1 vicinissimo. */
  near: number
}

/** Renderer e telecamera, condivisi da tutte le modalità. */
export class Stage {
  onFinish: () => void = () => {}
  act!: Act

  #renderer: THREE.WebGLRenderer
  #camera = new THREE.PerspectiveCamera(46, 1, 0.1, 700)
  #acts = new Map<Mode, Act>()
  #hero: Who = null
  #time = 0
  #shot: Shot = 'menu'
  #from = new THREE.Vector3()
  #to = new THREE.Vector3()
  #shift = { x: 0, y: 0 }
  #inset = { left: 0, bottom: 0 }
  #shake = 0
  #size = { w: 1, h: 1 }
  #calm = matchMedia('(prefers-reduced-motion: reduce)').matches

  constructor(canvas: HTMLCanvasElement, mode: Mode) {
    this.#renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.#renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    this.#renderer.toneMapping = THREE.NeutralToneMapping
    this.#renderer.shadowMap.enabled = true
    this.#renderer.shadowMap.type = THREE.PCFShadowMap
    this.setMode(mode)
    this.resize()
  }

  /** Ogni gioco si costruisce solo la prima volta che serve. */
  setMode(mode: Mode) {
    let act = this.#acts.get(mode)
    if (!act) {
      act = new ACTS[mode]()
      act.onFinish = () => this.onFinish()
      this.#acts.set(mode, act)
    }
    this.act = act
    act.hero?.(this.#hero)
    const view = act.shots[this.#shot]
    this.#from.set(...view.from)
    this.#to.set(...view.to)
  }

  setHero(who: Who) {
    this.#hero = who
    this.act.hero?.(who)
  }

  resize() {
    const w = innerWidth
    const h = innerHeight
    // Ridimensionare svuota il canvas e lo rialloca: si fa solo se la finestra è cambiata davvero.
    if (w === this.#size.w && h === this.#size.h) return
    this.#size = { w, h }
    this.#renderer.setSize(w, h, false)
    this.#camera.aspect = w / h
    // Su schermi stretti allarga il campo, così le corsie laterali restano visibili.
    const minHalfWidth = Math.tan(THREE.MathUtils.degToRad(27))
    const vertical = THREE.MathUtils.radToDeg(Math.atan(minHalfWidth / this.#camera.aspect)) * 2
    this.#camera.fov = Math.min(Math.max(46, vertical), 82)
  }

  /** Pixel occupati dall'interfaccia: la scena si centra nello spazio che resta. */
  setInset(left: number, bottom: number) {
    this.#inset = { left, bottom }
  }

  setShot(shot: Shot) {
    this.#shot = shot
  }

  reset(shot: Shot) {
    this.#shot = shot
    this.#shake = 0
    this.act.reset(shot)
  }

  shake() {
    if (!this.#calm) this.#shake = 0.35
  }

  /** Posizione a schermo di un bersaglio, per metterci sopra l'etichetta. */
  spot(id: number): ScreenSpot | null {
    const at = this.act.positionOf(id)
    if (!at) return null
    const near = THREE.MathUtils.smoothstep(at.z, -40, 0)
    const v = at.clone()
    v.y += 1.2
    v.project(this.#camera)
    return { x: ((v.x + 1) / 2) * this.#size.w, y: ((1 - v.y) / 2) * this.#size.h, near }
  }

  update(dt: number, urgent: Flyer | null) {
    this.#time += dt
    this.act.update(dt, this.#time, urgent)
    this.#aim(dt)
    this.#renderer.render(this.act.scene, this.#camera)
  }

  #aim(dt: number) {
    const time = this.#time
    const view = this.act.shots[this.#shot]
    const k = 1 - Math.exp(-(this.#calm ? 60 : 2.6) * dt)
    const goal = new THREE.Vector3(...view.from)
    if (!this.#calm) goal.x += Math.sin(time * 0.3) * 0.25
    this.#from.lerp(goal, k)
    this.#to.lerp(new THREE.Vector3(...view.to), k)
    this.#camera.position.copy(this.#from)
    if (this.#shake > 0) {
      this.#shake = Math.max(0, this.#shake - dt)
      this.#camera.position.x += Math.sin(time * 70) * this.#shake * 0.3
      this.#camera.position.y += Math.cos(time * 60) * this.#shake * 0.25
    }
    this.#camera.lookAt(this.#to)

    this.#shift.x = ease(this.#shift.x, this.#inset.left / 2, 6, dt)
    this.#shift.y = ease(this.#shift.y, this.#inset.bottom / 2, 6, dt)
    const { w, h } = this.#size
    this.#camera.setViewOffset(w, h, -this.#shift.x, this.#shift.y, w, h)
  }
}
