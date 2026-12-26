import * as THREE from 'three'
import { FRIENDS, buildFriend } from './friends.ts'
import { canvasTexture, clamp, ease, mesh } from './util.ts'

/** L'amico rimasto solo sul suo pezzo di ghiaccio, in fondo alla tappa: il pinguino arriva e lo salva. */

/** Secondi prima del salto, per dare tempo al pinguino di arrivare, e durata del salto. */
const WAIT = 0.5
const JUMP = 0.65
export const RESCUE_TIME = WAIT + JUMP
/** Quanto salta verso il pinguino. */
const LEAP: [x: number, z: number] = [-1.7, 0.7]

const signs = new Map<string, THREE.Texture>()
function sign(text: string) {
  let tex = signs.get(text)
  if (!tex) {
    tex = canvasTexture(512, 224, (c) => {
      c.fillStyle = '#f6faff'
      c.beginPath()
      c.roundRect(8, 8, 496, 156, 60)
      c.moveTo(220, 160)
      c.lineTo(256, 216)
      c.lineTo(292, 160)
      c.fill()
      c.fillStyle = '#17204a'
      c.font = '84px "Bagel Fat One", sans-serif'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(text, 256, 90, 440)
    })
    signs.set(text, tex)
  }
  return tex
}

export class Castaway {
  readonly root = new THREE.Group()
  #floe: THREE.Mesh
  #body: THREE.Group
  #bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: sign('Aiuto!'), depthWrite: false }))
  #state: 'aspetta' | 'salvo' | 'resta' = 'aspetta'
  #time = 0

  constructor(id: number, geo: THREE.BufferGeometry, ice: THREE.Material[]) {
    this.#floe = mesh(geo, ice, this.root)
    this.#floe.scale.set(0.95, 1, 0.95)
    this.#body = buildFriend(FRIENDS[id])
    this.#body.scale.setScalar(1.15)
    this.root.add(this.#body, this.#bubble)
  }

  end(saved: boolean) {
    this.#state = saved ? 'salvo' : 'resta'
    this.#time = 0
    if (!saved) this.#say('Ti aspetto!')
  }

  /** `far`: quanti pezzi mancano oltre quelli in vista. Da lontano il fumetto è più grande, per farsi notare. */
  update(dt: number, time: number, far: number) {
    this.#time += dt
    const body = this.#body
    let hop = Math.max(0, Math.sin(time * 5)) * 0.22
    let turn = -0.6
    if (this.#state === 'salvo') {
      const p = clamp((this.#time - WAIT) / JUMP, 0, 1)
      body.position.x = LEAP[0] * p
      body.position.z = LEAP[1] * p
      if (p > 0) hop = Math.sin(p * Math.PI) * 1.5
      if (p === 1) {
        this.#say('Evviva!')
        hop = Math.abs(Math.sin((this.#time - RESCUE_TIME) * 5)) * 0.4
      }
      turn = -0.6 * (1 - p)
      // Il pezzo di ghiaccio, ormai vuoto, va a fondo.
      this.#floe.position.y = -((p * 1.4) ** 2)
    } else if (this.#state === 'resta') {
      hop = 0
      turn = -0.3
    }
    body.position.y = hop
    body.rotation.y = ease(body.rotation.y, turn, 8, dt)
    body.rotation.z = this.#state === 'aspetta' ? Math.sin(time * 10) * 0.06 : 0
    const size = 1 + far * 0.09
    this.#bubble.scale.set(1.7 * size, 0.74 * size, 1)
    this.#bubble.position.set(body.position.x, 2.15 + hop * 0.5 + 0.37 * size, body.position.z)
  }

  #say(text: string) {
    this.#bubble.material.map = sign(text)
  }
}
