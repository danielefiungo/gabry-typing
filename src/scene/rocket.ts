import * as THREE from 'three'
import { Astronaut } from './astronaut.ts'
import { clamp, ease, lerp, mesh } from './util.ts'

const UP = new THREE.Vector3(0, 1, 0)
const HOVER = 1.15
/** Caduta: secondi a motore spento, secondi per risalire e di quanto scende, senza toccare il pianeta. */
const DROP_TIME = 1.8
const CLIMB_TIME = 1.1
const DROP = 1.9

/** Un razzo panciuto, con un grande oblò da cui si vede l'astronauta. */
export class Rocket {
  readonly root = new THREE.Group()
  readonly nose = new THREE.Object3D()
  #hull = new THREE.Group()
  #flames: THREE.Mesh[] = []
  #pilot = new Astronaut()
  #aim: THREE.Vector3 | null = null
  #side = 1
  #recoil = 0
  #thrust = 1
  #leaving = -1
  #falling = -1
  /** Da chiamare quando il motore si riaccende. */
  #relit: (() => void) | null = null
  #playing = false

  constructor() {
    this.root.add(this.#hull)
    this.#build()
    this.reset(false)
  }

  reset(playing: boolean) {
    this.#playing = playing
    this.#leaving = this.#falling = -1
    this.#relit = null
    this.#aim = null
    this.#pilot.reset(playing)
    this.root.position.set(0, HOVER, 1.2)
    this.root.quaternion.identity()
  }

  pointer(x: number, y: number) {
    this.#pilot.lookAtPointer(x, y)
  }

  aimAt(at: THREE.Vector3 | null) {
    this.#aim = at
    this.#pilot.watch(at)
  }

  fire() {
    this.#recoil = 1
  }

  cheer() {
    this.#pilot.cheer()
  }

  shudder() {
    this.#pilot.mope()
  }

  /** Senza scudi il razzo fa un giro della morte e rientra. */
  leave() {
    this.#leaving = 0
    this.#aim = null
  }

  /** Il motore si spegne e il razzo perde quota; poi si riaccende (`relit`) e torna su. */
  fall(relit: () => void) {
    this.#falling = 0
    this.#relit = relit
    this.#aim = null
  }

  update(dt: number, time: number) {
    this.#pilot.update(dt, time)
    this.#recoil = ease(this.#recoil, 0, 12, dt)
    const p = this.root.position
    const tilt = new THREE.Quaternion()

    if (this.#leaving >= 0) {
      this.#leaving += dt
      const k = clamp(this.#leaving / 1.7, 0, 1)
      const s = k * k * (3 - 2 * k)
      const a = s * Math.PI * 2
      p.set(lerp(0, 2.9, s) + Math.sin(a) * 2.4, HOVER + (1 - Math.cos(a)) * 1.9 + Math.sin(time * 1.6) * 0.1, lerp(1.2, 2.6, s))
      tilt.setFromAxisAngle(new THREE.Vector3(0, 0, 1), -a + Math.sin(time * 1.1) * 0.06)
      this.root.quaternion.copy(tilt)
      this.#thrust = k < 1 ? 1.8 : 1
    } else if (this.#falling >= 0) {
      this.#falling += dt
      const down = clamp(this.#falling / DROP_TIME, 0, 1)
      const up = clamp((this.#falling - DROP_TIME) / CLIMB_TIME, 0, 1)
      const low = down * down * (1 - up * up * (3 - 2 * up))
      p.x = ease(p.x, 0, 3, dt)
      p.y = HOVER - low * DROP + Math.sin(time * 1.9) * 0.12
      tilt.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.sin(this.#falling * 7) * 0.38 * low)
      this.root.quaternion.slerp(tilt, 1 - Math.exp(-9 * dt))
      this.#thrust = ease(this.#thrust, up > 0 ? 1.8 : 0.08, 9, dt)
      if (up > 0) {
        this.#relit?.()
        this.#relit = null
      }
      if (up === 1) this.#falling = -1
    } else {
      // Si tiene di lato: così non copre mai il meteorite che sta puntando.
      if (this.#aim && Math.abs(this.#aim.x) > 1) this.#side = Math.sign(this.#aim.x)
      const x = this.#aim ? clamp(this.#aim.x - this.#side * 2.7, -2.7, 2.7) : 0
      const before = p.x
      p.x = ease(p.x, x, 4, dt)
      p.y = HOVER + Math.sin(time * 1.9) * 0.12
      const dir = UP.clone()
      if (this.#aim) dir.lerp(this.#aim.clone().sub(p).normalize(), 0.42).normalize()
      else if (!this.#playing) dir.set(Math.sin(time * 0.9) * 0.08, 1, 0).normalize()
      tilt.setFromUnitVectors(UP, dir)
      this.root.quaternion.slerp(tilt, 1 - Math.exp(-9 * dt))
      this.#thrust = ease(this.#thrust, 1 + Math.abs(p.x - before) * 14, 8, dt)
    }

    this.#hull.position.y = -this.#recoil * 0.28
    this.#hull.scale.set(1 + this.#recoil * 0.07, 1 - this.#recoil * 0.09, 1 + this.#recoil * 0.07)
    this.#flames.forEach((f, i) => {
      f.scale.y = this.#thrust * (1 + Math.sin(time * 34 + i * 2) * 0.16)
    })
  }

  #build() {
    const paint = (color: string, roughness = 0.35) => new THREE.MeshStandardMaterial({ color, roughness })
    const red = paint('#e63b3e')
    const shell = paint('#fff6e8')
    const metal = new THREE.MeshStandardMaterial({ color: '#ffc04a', roughness: 0.3, metalness: 0.25 })

    const curve = new THREE.SplineCurve(
      [[0.5, 0], [0.82, 0.45], [1.0, 1.15], [0.94, 1.85], [0.66, 2.55], [0.3, 3.1], [0, 3.4]].map(([x, y]) => new THREE.Vector2(x, y)),
    ).getPoints(48)
    const split = curve.findIndex((v) => v.y > 2.35)
    mesh(new THREE.LatheGeometry(curve.slice(0, split + 1), 48), shell, this.#hull)
    mesh(new THREE.LatheGeometry(curve.slice(split), 48), red, this.#hull)
    const band = mesh(new THREE.TorusGeometry(curve[split].x, 0.055, 10, 48), metal, this.#hull, [0, curve[split].y, 0])
    band.rotation.x = Math.PI / 2
    mesh(new THREE.SphereGeometry(0.12, 16, 12), metal, this.#hull, [0, 3.44, 0])
    this.nose.position.set(0, 3.6, 0)
    this.#hull.add(this.nose)

    // Oblò con il pilota.
    const port = new THREE.Group()
    port.position.set(0, 1.42, 0.8)
    this.#hull.add(port)
    this.#pilot.root.scale.setScalar(0.95)
    this.#pilot.root.position.z = 0.1
    port.add(this.#pilot.root)
    mesh(new THREE.TorusGeometry(0.6, 0.1, 14, 48), metal, port, [0, 0, 0.2])
    const cabin = new THREE.Mesh(new THREE.CircleGeometry(0.6, 40), new THREE.MeshStandardMaterial({ color: '#35509a', roughness: 0.9 }))
    cabin.position.z = 0.19
    port.add(cabin)
    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: '#cfeeff', transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false }),
    )
    glass.rotation.x = Math.PI / 2
    glass.scale.y = 0.85
    glass.position.z = 0.2
    port.add(glass)

    // Tre pinne e l'ugello.
    const s = new THREE.Shape()
    s.moveTo(0, 0.95)
    s.quadraticCurveTo(0.75, 0.7, 0.82, -0.35)
    s.quadraticCurveTo(0.45, 0.02, -0.12, 0.05)
    s.closePath()
    const fin = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 14 })
    fin.translate(0.68, 0, -0.06)
    for (const a of [0, Math.PI, Math.PI / 2]) mesh(fin, red, this.#hull).rotation.y = a
    mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.28, 28), metal, this.#hull, [0, -0.08, 0])

    for (const [r, h, color, opacity] of [[0.44, 1.7, '#ff7a2e', 0.75], [0.25, 1.05, '#fff2b8', 0.95]] as const) {
      const g = new THREE.ConeGeometry(r, h, 20, 1, true)
      g.rotateX(Math.PI)
      g.translate(0, -h / 2, 0)
      const f = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }))
      f.position.y = -0.2
      this.#hull.add(f)
      this.#flames.push(f)
    }
  }
}
