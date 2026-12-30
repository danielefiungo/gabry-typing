import * as THREE from 'three'
import { LANES, type Flyer } from '../game.ts'
import { colorFor } from '../keyboard.ts'
import type { Act, Shot, View } from './act.ts'
import { giftBubble } from './gift.ts'
import { MeteorModel } from './meteor.ts'
import { Particles } from './particles.ts'
import { Rocket } from './rocket.ts'
import { canvasTexture, ease, hash, lerp, mesh, roughen } from './util.ts'

const SHIELD = '#56f0d8'
const BOLT_TIME = 0.16
const PLANET_RADIUS = 30
/** I pianeti lontani attraversano il cielo; usciti da un lato rientrano dall'altro. */
const SKY_EDGE = 165
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.15 : 1

interface Wanderer { root: THREE.Object3D; globe: THREE.Object3D; x: number; y: number; speed: number; spin: number }

interface Rock { model: MeteorModel; flyer: Flyer; pos: THREE.Vector3; doomed: boolean }
interface Bolt { mesh: THREE.Mesh; from: THREE.Vector3; rock: Rock; time: number; last: boolean }
interface Plate { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; up: boolean; size: number; glow: number }

/** Il razzo difende il pianeta: cinque scudi, uno per corsia, fanno da vite. */
export class SpaceAct implements Act {
  readonly scene = new THREE.Scene()
  readonly shots: Record<Shot, View> = {
    menu: { from: [0.5, 3.3, 9.8], to: [0, 2.5, -1] },
    play: { from: [0, 5.4, 14], to: [0, 3, -4] },
    end: { from: [2, 3.6, 12.5], to: [2.2, 2.4, 1] },
  }
  onFinish = () => {}

  #rocket = new Rocket()
  #sparks: Particles
  #rocks = new Map<number, Rock>()
  #dying: Rock[] = []
  #bolts: Bolt[] = []
  #plates: Plate[] = []
  #planet = new THREE.Group()
  #wanderers: Wanderer[] = []
  #moon = new THREE.Group()
  #boltGeo = new THREE.SphereGeometry(0.16, 12, 10).scale(1, 1, 3.4)

  constructor() {
    this.#backdrop()
    this.#buildPlanet()
    this.#buildShields()
    this.scene.add(this.#rocket.root)
    this.#sparks = new Particles(this.scene, 1.5, true)
  }

  reset(shot: Shot) {
    for (const r of [...this.#rocks.values(), ...this.#dying]) this.#discard(r)
    for (const b of this.#bolts) this.scene.remove(b.mesh)
    this.#rocks.clear()
    this.#dying = []
    this.#bolts = []
    for (const p of this.#plates) p.up = true
    this.#rocket.reset(shot === 'play')
  }

  pointer(x: number, y: number) {
    this.#rocket.pointer(x, y)
  }

  positionOf(id: number) {
    return this.#rocks.get(id)?.pos ?? null
  }

  spawn(flyer: Flyer) {
    const model = new MeteorModel(colorFor(flyer.text[0]), 0.85 + Math.min(flyer.text.length, 9) * 0.05, flyer.id)
    const pos = this.#path(flyer, flyer.t, new THREE.Vector3())
    if (flyer.bonus) model.root.add(giftBubble(flyer.bonus, 1.6))
    this.scene.add(model.root)
    this.#rocks.set(flyer.id, { model, flyer, pos, doomed: false })
  }

  hit(flyer: Flyer) {
    const rock = this.#rocks.get(flyer.id)
    if (rock) this.#fire(rock, flyer.typed === flyer.text.length)
  }

  /** Il colpo finale è già partito con `hit`: il meteorite esplode quando arriva. */
  catch(flyer: Flyer) {
    const rock = this.#rocks.get(flyer.id)
    if (!rock) return
    this.#rocks.delete(flyer.id)
    rock.doomed = true
    this.#dying.push(rock)
    this.#rocket.cheer()
  }

  land(flyer: Flyer) {
    const rock = this.#rocks.get(flyer.id)
    if (!rock) return
    this.#rocks.delete(flyer.id)
    this.#discard(rock)
    const plate = this.#plates
      .filter((p) => p.up)
      .sort((a, b) => Math.abs(a.mesh.position.x - rock.pos.x) - Math.abs(b.mesh.position.x - rock.pos.x))[0]
    if (plate) {
      plate.up = false
      this.#sparks.burst(plate.mesh.position, SHIELD, 26, 6, 0.13, 0)
    }
    this.#sparks.burst(rock.pos, colorFor(flyer.text[0]), 16, 5, 0.16, 0)
    this.#rocket.shudder()
  }

  regrow() {
    const plate = this.#plates.find((p) => !p.up)
    if (!plate) return
    plate.up = true
    plate.glow = 1
  }

  fall(lives: number) {
    this.#scatter()
    this.#rocket.fall(() => {
      for (let i = 0; i < lives; i++) this.regrow()
    })
  }

  finale() {
    this.#scatter()
    this.#rocket.leave()
  }

  /** I meteoriti ancora in volo si sbriciolano. */
  #scatter() {
    for (const r of this.#rocks.values()) {
      this.#sparks.burst(r.pos, colorFor(r.flyer.text[0]), 8, 4, 0.12, 0)
      this.#discard(r)
    }
    this.#rocks.clear()
  }

  update(dt: number, time: number, urgent: Flyer | null) {
    // Il pianeta scorre sotto il razzo, come se volasse in avanti.
    this.#planet.rotation.x += dt * 0.075 * calm
    this.#moon.rotation.y += dt * 0.45 * calm
    for (const w of this.#wanderers) {
      w.x += w.speed * dt * calm
      if (w.x > SKY_EDGE) w.x -= SKY_EDGE * 2
      w.root.position.x = w.x
      w.root.position.y = w.y - (w.x / SKY_EDGE) ** 2 * 10
      w.globe.rotation.y += w.spin * dt * calm
    }
    const ahead = new THREE.Vector3()
    for (const r of [...this.#rocks.values(), ...this.#dying]) {
      this.#path(r.flyer, r.flyer.t, r.pos)
      r.model.root.position.copy(r.pos)
      r.model.root.lookAt(this.#path(r.flyer, r.flyer.t + 0.012, ahead))
      r.model.update(dt, time)
    }
    const watched = urgent && this.#rocks.get(urgent.id)
    this.#rocket.aimAt(watched ? watched.pos : null)
    this.#rocket.update(dt, time)
    this.#fly(dt)

    this.#plates.forEach((p, i) => {
      p.size = ease(p.size, p.up ? 1 : 0, p.up ? 6 : 16, dt)
      p.glow = Math.max(0, p.glow - dt)
      p.mesh.visible = p.size > 0.01
      p.mesh.scale.setScalar(Math.max(p.size, 0.001))
      p.mesh.position.y = -0.05 - Math.abs(LANES[i]) * 0.35 + Math.sin(time * 1.4 + i) * 0.06
      p.mat.emissiveIntensity = 0.75 + Math.sin(time * 2 + i) * 0.12 + p.glow * 1.5
    })
    this.#sparks.update(dt)
  }

  #fire(rock: Rock, last: boolean) {
    const from = this.#rocket.nose.getWorldPosition(new THREE.Vector3())
    const bolt = new THREE.Mesh(this.#boltGeo, new THREE.MeshBasicMaterial({ color: '#fff6c9' }))
    bolt.position.copy(from)
    if (last) bolt.scale.setScalar(1.8)
    this.scene.add(bolt)
    this.#bolts.push({ mesh: bolt, from, rock, time: 0, last })
    this.#rocket.fire()
  }

  #fly(dt: number) {
    this.#bolts = this.#bolts.filter((b) => {
      b.time += dt
      const k = Math.min(b.time / BOLT_TIME, 1)
      b.mesh.position.lerpVectors(b.from, b.rock.pos, k)
      b.mesh.lookAt(b.rock.pos)
      if (k < 1) return true
      this.scene.remove(b.mesh)
      ;(b.mesh.material as THREE.Material).dispose()
      const color = colorFor(b.rock.flyer.text[0])
      if (b.last) {
        this.#sparks.burst(b.rock.pos, color, 34, 9, 0.3, 0)
        this.#sparks.burst(b.rock.pos, '#fff2b8', 14, 5, 0.2, 0)
        this.#dying = this.#dying.filter((r) => r !== b.rock)
        this.#discard(b.rock)
        this.onFinish()
      } else {
        b.rock.model.flash()
        this.#sparks.burst(b.rock.pos, color, 6, 5, 0.13, 0)
      }
      return false
    })
  }

  #discard(rock: Rock) {
    this.scene.remove(rock.model.root)
    rock.model.dispose()
  }

  /** Dallo spazio profondo allo scudo della propria corsia. */
  #path(flyer: Flyer, t: number, out: THREE.Vector3) {
    const k = 1 - (1 - Math.min(t, 1)) ** 1.6
    out.x = lerp(flyer.lane * 20, flyer.lane * 6, k)
    out.z = lerp(-52, 0.4, k)
    out.y = lerp(3 + hash(flyer.id) * 3, 0.3, Math.min(t, 1) ** 2) + Math.sin(Math.min(t, 1) * Math.PI) * 2.4
    if (t > 1) out.y -= (t - 1) * 20
    return out
  }

  #backdrop() {
    this.scene.add(new THREE.HemisphereLight('#c6ccff', '#3a6f8a', 1.5))
    const sun = new THREE.DirectionalLight('#fff0d8', 2.6)
    sun.position.set(7, 12, 11)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -7, near: 1, far: 40 })
    sun.shadow.normalBias = 0.03
    sun.shadow.bias = -0.0006
    this.scene.add(sun)
    const rim = new THREE.DirectionalLight('#c06bff', 2.4)
    rim.position.set(-9, 5, -12)
    this.scene.add(rim)

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(300, 32, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        vertexShader: `varying vec3 vDir;
          void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec3 vDir;
          float wave(vec3 p) { return sin(p.x * 3.1 + sin(p.y * 4.3)) * sin(p.y * 3.7 + sin(p.z * 2.9)) * 0.5 + 0.5; }
          void main() {
            vec3 d = normalize(vDir);
            vec3 col = mix(vec3(0.085, 0.045, 0.21), vec3(0.012, 0.016, 0.075), smoothstep(-0.05, 0.75, d.y));
            float cloud = wave(d * 1.7) * 0.65 + wave(d * 4.1 + 2.0) * 0.35;
            col += vec3(0.30, 0.05, 0.27) * smoothstep(0.52, 0.95, cloud) * 0.8;
            col += vec3(0.02, 0.17, 0.27) * smoothstep(0.5, 0.95, wave(d * 2.3 + 5.0)) * 0.7;
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    )
    sky.renderOrder = -1
    this.scene.add(sky)

    for (const [count, size, seed] of [[900, 1.0, 1], [160, 2.1, 5000]]) {
      const pts = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) {
        const a = hash(i + seed) * Math.PI * 2
        const y = hash(i + seed + 2000) * 1.15 - 0.15
        const r = Math.sqrt(Math.max(0, 1 - y * y))
        pts.set([Math.cos(a) * r * 260, y * 260, Math.sin(a) * r * 260], i * 3)
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.BufferAttribute(pts, 3))
      this.scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#fff8e6', size, transparent: true, opacity: 0.9 })))
    }

    this.#buildWanderers()
  }

  #buildWanderers() {
    const globe = (radius: number, glow: string, draw: (c: CanvasRenderingContext2D) => void) => {
      const map = canvasTexture(512, 256, draw)
      map.wrapS = THREE.RepeatWrapping
      const m = mesh(
        new THREE.SphereGeometry(radius, 48, 32),
        new THREE.MeshStandardMaterial({ map, roughness: 0.9, emissive: glow, emissiveIntensity: 0.35 }),
        new THREE.Group(),
      )
      m.castShadow = false
      return m
    }
    const spots = (c: CanvasRenderingContext2D, color: string, count: number, size: number, seed: number) => {
      c.fillStyle = color
      for (let i = 0; i < count; i++) {
        c.beginPath()
        c.ellipse(20 + hash(seed + i) * 472, 40 + hash(seed + i + 99) * 176, size * (0.4 + hash(seed + i + 7)), size * (0.3 + hash(seed + i + 7) * 0.7), 0, 0, Math.PI * 2)
        c.fill()
      }
    }
    const add = (body: THREE.Mesh, x: number, y: number, z: number, tilt: number, speed: number, spin: number) => {
      const root = body.parent as THREE.Group
      root.position.set(x, y, z)
      root.rotation.set(0.5, 0, tilt)
      this.scene.add(root)
      this.#wanderers.push({ root, globe: body, x, y, speed, spin })
      return root
    }

    // Un gigante gassoso a fasce, con gli anelli e una luna.
    const giant = add(globe(9, '#b0486a', (c) => {
      const bands = ['#ff9f78', '#ffb48c', '#f58a6c', '#ffc7a0', '#ff9f78', '#e97b66', '#ffb48c', '#ff9f78']
      bands.forEach((color, i) => { c.fillStyle = color; c.fillRect(0, i * 32, 512, 33) })
      spots(c, '#e06a58', 5, 26, 3)
    }), -52, 14, -120, 0.3, 1.9, 0.18)
    for (const [inner, outer, color, opacity] of [[11.5, 14.5, '#ffd9a8', 0.8], [15.1, 16.8, '#e79ad0', 0.55]] as const) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(inner, outer, 72),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide }),
      )
      ring.rotation.x = Math.PI / 2
      giant.add(ring)
    }
    const moon = globe(1.7, '#4a4a78', (c) => {
      c.fillStyle = '#d9d6ea'
      c.fillRect(0, 0, 512, 256)
      spots(c, '#b3aecd', 16, 26, 60)
    })
    moon.position.x = 21
    this.#moon.add(moon)
    giant.add(this.#moon)

    add(globe(4.2, '#1c6a7a', (c) => {
      c.fillStyle = '#5fd0d6'
      c.fillRect(0, 0, 512, 256)
      spots(c, '#eafcff', 12, 46, 140)
    }), 66, 17, -140, -0.4, 1.2, 0.3)
    add(globe(2.6, '#7a2a4a', (c) => {
      c.fillStyle = '#f0719a'
      c.fillRect(0, 0, 512, 256)
      spots(c, '#c94c7c', 14, 30, 220)
    }), 14, 5, -95, 0.2, 3.1, 0.5)
  }

  #buildPlanet() {
    this.#planet.position.set(0, -PLANET_RADIUS - 1.6, -1)
    this.scene.add(this.#planet)
    const geo = roughen(new THREE.IcosahedronGeometry(PLANET_RADIUS, 38), 0.4, 4)
    const colors = new Float32Array(geo.attributes.position.count * 3)
    const p = geo.attributes.position
    const c = new THREE.Color()
    const mid = new THREE.Vector3()
    for (let i = 0; i < p.count; i += 3) {
      mid.set(p.getX(i) + p.getX(i + 1) + p.getX(i + 2), p.getY(i) + p.getY(i + 1) + p.getY(i + 2), p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)).divideScalar(3)
      const land = Math.sin(mid.x * 0.33 + 1) + Math.sin(mid.y * 0.29 + mid.z * 0.36) + Math.sin(mid.z * 0.21)
      c.set(land > 0.25 ? '#58c08a' : land > 0 ? '#f1d79a' : '#3a8fd0').offsetHSL(0, 0, (hash(i) - 0.5) * 0.035)
      for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3)
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    const ground = mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, flatShading: true }), this.#planet)
    ground.castShadow = false
  }

  #buildShields() {
    const geo = new THREE.CylinderGeometry(1.32, 1.32, 0.12, 6)
    const edge = new THREE.EdgesGeometry(geo)
    LANES.forEach((lane) => {
      const mat = new THREE.MeshStandardMaterial({
        color: SHIELD, emissive: SHIELD, emissiveIntensity: 0.75, transparent: true, opacity: 0.4, roughness: 0.2, depthWrite: false,
      })
      const m = new THREE.Mesh(geo, mat)
      m.position.set(lane * 6, 0, 0.4 + Math.abs(lane) * 0.4)
      m.rotation.set(0.2, 0, -lane * 0.22)
      m.add(new THREE.LineSegments(edge, new THREE.LineBasicMaterial({ color: '#d8fff8' })))
      this.scene.add(m)
      this.#plates.push({ mesh: m, mat, up: true, size: 1, glow: 0 })
    })
  }
}
