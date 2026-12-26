import * as THREE from 'three'
import { canvasTexture, clamp, ease, lerp, mesh } from './util.ts'

const INK = '#1d2650'
const CREAM = '#fffaf0'
const ORANGE = '#ff9a2e'
const SCARF = '#e63b3e'

const JUMP_TIME = 0.6
const CHEER_TIME = 1.0
const REACH = 1.7

type Mood = 'menu' | 'play' | 'dive' | 'swim'

export class Penguin {
  readonly root = new THREE.Group()
  /** Dove devono arrivare i pesci. */
  readonly mouth = new THREE.Object3D()
  onSplash: (at: THREE.Vector3) => void = () => {}

  #body = new THREE.Group()
  #head = new THREE.Group()
  #jaw = new THREE.Group()
  #flippers: THREE.Group[] = []
  #feet: THREE.Group[] = []
  #eyes: THREE.Group[] = []
  #scarfTail = new THREE.Group()

  #mood: Mood = 'menu'
  #goalX = 0
  #yaw = 0
  #side = 1
  #jump = 0
  #cheer = 0
  #sad = 0
  #gulp = 0
  #dive = 0
  #blink = 2
  #waddle = 0
  #look = new THREE.Vector2()
  #watch: THREE.Vector3 | null = null

  constructor() {
    this.root.add(this.#body)
    this.#build()
    this.reset()
  }

  reset(mood: Mood = 'menu') {
    this.#mood = mood
    this.#goalX = 0
    this.#jump = this.#cheer = this.#sad = this.#gulp = this.#dive = 0
    this.root.position.set(0, 0, 0.1)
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

  dive() {
    this.#mood = 'dive'
    this.#dive = 0
  }

  update(dt: number, time: number) {
    this.#jump = Math.max(0, this.#jump - dt)
    this.#cheer = Math.max(0, this.#cheer - dt)
    this.#sad = Math.max(0, this.#sad - dt)
    this.#gulp = Math.max(0, this.#gulp - dt)

    if (this.#mood === 'dive') return this.#updateDive(dt, time)
    if (this.#mood === 'swim') return this.#updateSwim(time)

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
    this.#body.scale.set(1 / Math.sqrt(stretch) + gulp * 0.4, stretch, 1 / Math.sqrt(stretch) + gulp * 0.4)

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
    this.#head.rotation.y = ease(this.#head.rotation.y, yaw, 10, dt)
    this.#head.rotation.x = ease(this.#head.rotation.x, pitch, 10, dt)
    this.#head.rotation.z = Math.sin(time * 1.3) * 0.03

    const open = this.#jump > 0.2 ? 0.75 : 0
    this.#jaw.rotation.x = ease(this.#jaw.rotation.x, open, 22, dt)

    this.#blink -= dt
    if (this.#blink < -0.13) this.#blink = 1.6 + Math.random() * 3
    const lid = this.#blink < 0 ? 0.1 : this.#sad > 0 ? 0.55 : 1
    for (const e of this.#eyes) e.scale.y = ease(e.scale.y, lid, 40, dt)
  }

  #updateLimbs(dt: number, time: number) {
    const cheering = this.#cheer > 0
    this.#flippers.forEach((f, i) => {
      const side = i === 0 ? -1 : 1
      let lift = 0.24 + Math.sin(time * 2.4) * 0.04
      if (cheering) lift = 1.9 + Math.sin(time * 26) * 0.35
      else if (this.#sad > 0) lift = 0.08
      else if (this.#waddle > 0.2) lift = 0.6
      // Un saluto ogni tanto, dal menu.
      else if (this.#mood === 'menu' && side === 1 && time % 6 < 1.6) lift = 2.3 + Math.sin(time * 12) * 0.35
      f.rotation.z = ease(f.rotation.z, side * lift, 14, dt)
    })
    this.#feet.forEach((f, i) => {
      const step = Math.sin(time * 13 + i * Math.PI) * this.#waddle
      f.rotation.x = -Math.max(0, step) * 0.7 + (this.#jump > 0 ? 0.5 : 0)
      f.position.z = 0.32 + step * 0.16
    })
    this.#scarfTail.rotation.z = 0.12 + Math.sin(time * 2) * 0.06 - this.root.rotation.z * 1.5
    this.#scarfTail.rotation.x = ease(this.#scarfTail.rotation.x, this.#jump > 0 ? -1.2 : -0.4, 9, dt)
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
    for (const [i, f] of this.#flippers.entries()) f.rotation.z = (i ? 1 : -1) * (1.4 + Math.sin(time * 40) * 0.5)
    if (before < 0.86 && this.#dive >= 0.86) this.onSplash(p.clone().setY(0))
    if (this.#dive >= 1.7) {
      this.#mood = 'swim'
      this.#dive = 0
      this.onSplash(new THREE.Vector3(3.4, 0, 3.4))
    } else if (this.#dive >= 1) this.root.visible = false
  }

  /** Dopo il tuffo riemerge e galleggia: i pinguini in acqua stanno benissimo. */
  #updateSwim(time: number) {
    this.root.visible = true
    this.root.position.set(3.4, -1.35 + Math.sin(time * 2.2) * 0.1, 3.4)
    this.root.rotation.set(-0.12, -0.35, Math.sin(time * 1.7) * 0.07)
    this.#body.scale.setScalar(1)
    this.#head.rotation.set(-0.05, Math.sin(time * 0.9) * 0.3, 0)
    this.#jaw.rotation.x = 0
    for (const e of this.#eyes) e.scale.y = time % 3.4 < 0.13 ? 0.1 : 1
    for (const [i, f] of this.#flippers.entries()) f.rotation.z = (i ? 1 : -1) * (1.5 + Math.sin(time * 5) * 0.3)
  }

  #build() {
    const soft = (color: string, roughness = 0.62) => new THREE.MeshStandardMaterial({ color, roughness })
    const orange = soft(ORANGE, 0.5)
    const ink = soft(INK)

    // Corpo: profilo a pera, con la pancia dipinta sulla texture.
    const profile = new THREE.SplineCurve(
      [[0, 0.06], [0.5, 0.08], [0.86, 0.36], [0.96, 0.78], [0.86, 1.22], [0.64, 1.6], [0.46, 1.86], [0, 1.95]]
        .map(([x, y]) => new THREE.Vector2(x, y)),
    ).getPoints(40)
    const belly = canvasTexture(1024, 512, (c) => {
      c.fillStyle = INK
      c.fillRect(0, 0, 1024, 512)
      c.fillStyle = CREAM
      c.beginPath()
      c.ellipse(512, 300, 178, 235, 0, 0, Math.PI * 2)
      c.fill()
    })
    mesh(
      new THREE.LatheGeometry(profile, 56, -Math.PI),
      new THREE.MeshStandardMaterial({ map: belly, roughness: 0.62 }),
      this.#body,
    )

    // Testa: maschera bianca a cuore e guance rosa.
    this.#head.position.y = 2.12
    this.#body.add(this.#head)
    const face = canvasTexture(1024, 512, (c) => {
      c.fillStyle = INK
      c.fillRect(0, 0, 1024, 512)
      c.fillStyle = CREAM
      for (const s of [-1, 1]) {
        c.beginPath()
        c.ellipse(512 + s * 66, 262, 84, 96, s * -0.12, 0, Math.PI * 2)
        c.fill()
      }
      c.beginPath()
      c.ellipse(512, 330, 118, 78, 0, 0, Math.PI * 2)
      c.fill()
      for (const s of [-1, 1]) {
        const g = c.createRadialGradient(512 + s * 108, 318, 4, 512 + s * 108, 318, 36)
        g.addColorStop(0, 'rgba(255,128,128,.85)')
        g.addColorStop(1, 'rgba(255,128,128,0)')
        c.fillStyle = g
        c.fillRect(512 + s * 108 - 40, 278, 80, 80)
      }
    })
    const skull = mesh(
      new THREE.SphereGeometry(0.74, 48, 32, -Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: face, roughness: 0.62 }),
      this.#head,
    )
    skull.scale.set(1.04, 0.96, 1)

    for (const s of [-1, 1]) {
      const eye = new THREE.Group()
      eye.position.set(s * 0.27, 0.07, 0.655)
      this.#head.add(eye)
      const pupil = mesh(new THREE.SphereGeometry(0.115, 24, 16), soft('#10142c', 0.15), eye)
      pupil.scale.set(0.9, 1.15, 0.55)
      const glint = mesh(new THREE.SphereGeometry(0.036, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff' }), eye, [0.03, 0.055, 0.055])
      glint.castShadow = false
      this.#eyes.push(eye)
    }

    // Becco in due metà, così si apre.
    const beak = (parent: THREE.Object3D, h: number) => {
      const g = new THREE.ConeGeometry(0.19, 0.42, 24)
      g.rotateX(Math.PI / 2)
      g.translate(0, 0, 0.16)
      const m = mesh(g, orange, parent)
      m.scale.set(1.1, h, 1)
      return m
    }
    const snout = new THREE.Group()
    snout.position.set(0, -0.1, 0.7)
    this.#head.add(snout)
    beak(snout, 0.55)
    this.#jaw.position.y = -0.03
    snout.add(this.#jaw)
    beak(this.#jaw, 0.36).position.y = -0.02
    this.mouth.position.set(0, -0.02, 0.3)
    snout.add(this.mouth)

    // Ciuffo ribelle.
    for (const [x, tilt, h] of [[-0.07, 0.5, 0.26], [0.02, 0.05, 0.36], [0.1, -0.45, 0.24]]) {
      const tuft = mesh(new THREE.ConeGeometry(0.055, h, 10), ink, this.#head, [x, 0.74, 0])
      tuft.rotation.z = tilt
      tuft.rotation.x = -0.25
    }

    // Sciarpa a righe.
    const wool = canvasTexture(512, 32, (c) => {
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 4 === 3 ? CREAM : SCARF
        c.fillRect(i * 32, 0, 32, 32)
      }
    })
    const woolMat = new THREE.MeshStandardMaterial({ map: wool, roughness: 0.95 })
    const ring = mesh(new THREE.TorusGeometry(0.56, 0.17, 16, 56), woolMat, this.#body, [0, 1.62, 0.02])
    ring.rotation.x = Math.PI / 2 - 0.08
    this.#scarfTail.position.set(0.36, 1.6, 0.66)
    this.#body.add(this.#scarfTail)
    const strip = canvasTexture(32, 256, (c) => {
      for (let i = 0; i < 8; i++) {
        c.fillStyle = i === 5 || i === 7 ? CREAM : SCARF
        c.fillRect(0, i * 32, 32, 32)
      }
    })
    const tail = mesh(new THREE.CapsuleGeometry(0.15, 0.52, 6, 16), new THREE.MeshStandardMaterial({ map: strip, roughness: 0.95 }), this.#scarfTail, [0, -0.32, 0.06])
    tail.scale.z = 0.45

    // Pinne, piedi e coda.
    for (const s of [-1, 1]) {
      const f = new THREE.Group()
      f.position.set(s * 0.68, 1.42, 0)
      this.#body.add(f)
      const g = new THREE.SphereGeometry(0.5, 24, 16)
      g.scale(0.24, 1, 0.52)
      g.translate(s * 0.06, -0.42, 0)
      mesh(g, ink, f)
      this.#flippers.push(f)

      const foot = new THREE.Group()
      foot.position.set(s * 0.4, 0.07, 0.32)
      this.root.add(foot)
      for (const a of [-0.45, 0, 0.45]) {
        const toe = new THREE.SphereGeometry(0.17, 16, 10)
        toe.scale(0.7, 0.45, 1.5)
        toe.translate(0, 0, 0.17)
        mesh(toe, orange, foot).rotation.y = a
      }
      this.#feet.push(foot)
    }
    const rump = mesh(new THREE.ConeGeometry(0.24, 0.5, 16), ink, this.#body, [0, 0.42, -0.88])
    rump.rotation.x = -2.1
    rump.scale.z = 0.5
  }
}
