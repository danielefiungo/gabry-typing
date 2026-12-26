import * as THREE from 'three'
import { ease, mesh } from './util.ts'

const CHEER_TIME = 1.0
const SAD_TIME = 0.9

/** Il pilota del razzo: si vede dall'oblò, quindi solo testa, casco e un guanto per salutare. */
export class Astronaut {
  readonly root = new THREE.Group()

  #head = new THREE.Group()
  #eyes: THREE.Group[] = []
  #brows: THREE.Mesh[] = []
  #smile!: THREE.Mesh
  #laugh!: THREE.Mesh
  #glove = new THREE.Group()

  #playing = false
  #side = 1
  #cheer = 0
  #sad = 0
  #blink = 2
  #look = new THREE.Vector2()
  #watch: THREE.Vector3 | null = null

  constructor() {
    this.root.add(this.#head, this.#glove)
    this.#build()
  }

  reset(playing: boolean) {
    this.#playing = playing
    this.#cheer = this.#sad = 0
    this.#watch = null
  }

  watch(at: THREE.Vector3 | null) {
    this.#watch = at
  }

  /** Nel menu la testa segue il puntatore (-1..1). */
  lookAtPointer(x: number, y: number) {
    this.#look.set(x, y)
  }

  cheer() {
    this.#cheer = CHEER_TIME
    this.#sad = 0
  }

  mope() {
    this.#sad = SAD_TIME
  }

  update(dt: number, time: number) {
    this.#cheer = Math.max(0, this.#cheer - dt)
    this.#sad = Math.max(0, this.#sad - dt)
    const cheering = this.#cheer > 0
    const sad = this.#sad > 0

    let yaw = this.#look.x * 0.5
    let pitch = -this.#look.y * 0.25
    if (sad) {
      yaw = Math.sin(time * 16) * 0.25
      pitch = 0.22
    } else if (cheering) {
      yaw = 0
      pitch = -0.08
    } else if (this.#playing) {
      if (this.#watch && Math.abs(this.#watch.x) > 0.7) this.#side = Math.sign(this.#watch.x)
      yaw = this.#watch ? this.#side * 0.5 : 0
      pitch = this.#watch ? -0.2 : 0
    }
    this.#head.rotation.y = ease(this.#head.rotation.y, yaw, 10, dt)
    this.#head.rotation.x = ease(this.#head.rotation.x, pitch, 10, dt)
    this.#head.rotation.z = Math.sin(time * 1.3) * 0.04 + (cheering ? Math.sin(time * 14) * 0.08 : 0)

    this.#blink -= dt
    if (this.#blink < -0.13) this.#blink = 1.6 + Math.random() * 3
    const lid = this.#blink < 0 ? 0.1 : sad ? 0.7 : 1
    for (const e of this.#eyes) e.scale.y = ease(e.scale.y, lid, 40, dt)
    this.#brows.forEach((b, i) => {
      const s = i ? 1 : -1
      b.position.y = ease(b.position.y, cheering ? 0.25 : 0.2, 14, dt)
      b.rotation.z = ease(b.rotation.z, Math.PI / 2 + s * (sad ? -0.4 : 0.12), 14, dt)
    })
    this.#laugh.visible = cheering
    this.#smile.visible = !cheering
    this.#smile.rotation.z = sad ? 0 : Math.PI // la bocca si capovolge quando è triste
    this.#smile.position.y = sad ? -0.2 : -0.12

    // Il guanto spunta per salutare: quando colpisce, e ogni tanto dal menu.
    const wave = cheering || (!this.#playing && time % 6 < 1.8)
    this.#glove.position.y = ease(this.#glove.position.y, wave ? -0.2 : -0.85, 12, dt)
    this.#glove.visible = this.#glove.position.y > -0.8
    this.#glove.rotation.z = -0.15 + Math.sin(time * 13) * 0.35
  }

  #build() {
    const paint = (color: string, roughness = 0.6) => new THREE.MeshStandardMaterial({ color, roughness })
    const skin = paint('#f2b48a')
    const hair = paint('#6b3a24', 0.85)
    const white = paint('#ffffff', 0.35)
    const red = paint('#e63b3e', 0.4)
    const dark = paint('#10142c', 0.15)

    // Casco aperto davanti, con bordo rosso e cuffie.
    const shell = new THREE.SphereGeometry(0.5, 40, 28, 0, Math.PI * 2, 0.98, Math.PI - 0.98)
    shell.rotateX(Math.PI / 2)
    const helmet = mesh(shell, paint('#ffffff', 0.35), this.#head)
    ;(helmet.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide
    mesh(new THREE.TorusGeometry(0.415, 0.038, 12, 44), red, this.#head, [0, 0, 0.28])
    for (const s of [-1, 1]) {
      const pad = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.08, 24), red, this.#head, [s * 0.5, 0, 0])
      pad.rotation.z = Math.PI / 2
    }

    const face = mesh(new THREE.SphereGeometry(0.4, 36, 26), skin, this.#head, [0, -0.02, 0.05])
    face.castShadow = false
    // Frangia: tre ciocche che scendono dal bordo del casco.
    for (const [x, y, tilt, size] of [[-0.17, 0.28, 0.75, 1], [0.02, 0.31, 0.25, 1.1], [0.19, 0.27, -0.7, 0.95]]) {
      const lock = mesh(new THREE.SphereGeometry(0.13, 16, 12), hair, this.#head, [x, y, 0.29])
      lock.scale.set(1.15 * size, 0.62 * size, 0.6)
      lock.rotation.z = tilt
    }

    for (const s of [-1, 1]) {
      const eye = new THREE.Group()
      eye.position.set(s * 0.145, 0.045, 0.41)
      this.#head.add(eye)
      mesh(new THREE.SphereGeometry(0.075, 20, 14), white, eye).scale.set(0.95, 1.2, 0.5)
      mesh(new THREE.SphereGeometry(0.05, 18, 12), dark, eye, [s * -0.008, -0.005, 0.024]).scale.set(0.95, 1.2, 0.5)
      mesh(new THREE.SphereGeometry(0.016, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff' }), eye, [0.014, 0.025, 0.05])
      this.#eyes.push(eye)
      this.#brows.push(mesh(new THREE.CapsuleGeometry(0.016, 0.08, 4, 8), hair, this.#head, [s * 0.15, 0.2, 0.4]))
      const cheek = mesh(new THREE.SphereGeometry(0.055, 16, 10), paint('#f58d7c', 0.8), this.#head, [s * 0.22, -0.09, 0.352])
      cheek.scale.set(1.1, 0.75, 0.3)
      cheek.castShadow = false
    }
    mesh(new THREE.SphereGeometry(0.045, 16, 12), skin, this.#head, [0, -0.045, 0.455])

    const mouth = paint('#8c2f35', 0.7)
    this.#smile = mesh(new THREE.TorusGeometry(0.075, 0.014, 8, 20, Math.PI), mouth, this.#head, [0, -0.12, 0.425])
    const open = new THREE.SphereGeometry(0.085, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)
    this.#laugh = mesh(open, mouth, this.#head, [0, -0.125, 0.405])
    this.#laugh.scale.z = 0.45

    // Guanto: palmo, quattro dita e pollice.
    this.#glove.position.set(0.3, -0.85, 0.52)
    mesh(new THREE.SphereGeometry(0.1, 18, 14), white, this.#glove).scale.set(1, 1, 0.6)
    for (const [x, tilt] of [[-0.066, 0.3], [-0.022, 0.1], [0.022, -0.1], [0.066, -0.3]]) {
      mesh(new THREE.CapsuleGeometry(0.026, 0.08, 4, 10), white, this.#glove, [x, 0.115, 0]).rotation.z = tilt
    }
    mesh(new THREE.CapsuleGeometry(0.028, 0.06, 4, 10), white, this.#glove, [-0.115, 0.02, 0]).rotation.z = 0.95
    const cuff = mesh(new THREE.TorusGeometry(0.075, 0.024, 10, 24), red, this.#glove, [0, -0.09, 0])
    cuff.rotation.x = Math.PI / 2
  }
}
