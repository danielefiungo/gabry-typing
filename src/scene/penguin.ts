import * as THREE from 'three'
import { buildScarf, type Rig } from './rig.ts'
import { canvasTexture, mesh } from './util.ts'

const INK = '#1d2650'
const CREAM = '#fffaf0'
const ORANGE = '#ff9a2e'

/** Il pinguino, alto circa 2,9: guarda verso +z, con i piedi a y = 0. */
export function buildPenguin(): Rig {
  const root = new THREE.Group()
  const body = new THREE.Group()
  const head = new THREE.Group()
  const jaw = new THREE.Group()
  const mouth = new THREE.Object3D()
  const arms: THREE.Group[] = []
  const feet: THREE.Group[] = []
  const eyes: THREE.Group[] = []
  root.add(body)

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
    body,
  )

  // Testa: maschera bianca a cuore e guance rosa.
  head.position.y = 2.12
  body.add(head)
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
    head,
  )
  skull.scale.set(1.04, 0.96, 1)

  for (const s of [-1, 1]) {
    const eye = new THREE.Group()
    eye.position.set(s * 0.27, 0.07, 0.655)
    head.add(eye)
    const pupil = mesh(new THREE.SphereGeometry(0.115, 24, 16), soft('#10142c', 0.15), eye)
    pupil.scale.set(0.9, 1.15, 0.55)
    const glint = mesh(new THREE.SphereGeometry(0.036, 12, 8), new THREE.MeshBasicMaterial({ color: '#fff' }), eye, [0.03, 0.055, 0.055])
    glint.castShadow = false
    eyes.push(eye)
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
  head.add(snout)
  beak(snout, 0.55)
  jaw.position.y = -0.03
  snout.add(jaw)
  beak(jaw, 0.36).position.y = -0.02
  mouth.position.set(0, -0.02, 0.3)
  snout.add(mouth)

  // Ciuffo ribelle.
  for (const [x, tilt, h] of [[-0.07, 0.5, 0.26], [0.02, 0.05, 0.36], [0.1, -0.45, 0.24]]) {
    const tuft = mesh(new THREE.ConeGeometry(0.055, h, 10), ink, head, [x, 0.74, 0])
    tuft.rotation.z = tilt
    tuft.rotation.x = -0.25
  }

  const scarf = buildScarf(body, [0, 1.62, 0.02], [0.36, 1.6, 0.66])

  // Pinne, piedi e coda.
  for (const s of [-1, 1]) {
    const f = new THREE.Group()
    f.position.set(s * 0.68, 1.42, 0)
    body.add(f)
    const g = new THREE.SphereGeometry(0.5, 24, 16)
    g.scale(0.24, 1, 0.52)
    g.translate(s * 0.06, -0.42, 0)
    mesh(g, ink, f)
    arms.push(f)

    const foot = new THREE.Group()
    foot.position.set(s * 0.4, 0.07, 0.32)
    root.add(foot)
    for (const a of [-0.45, 0, 0.45]) {
      const toe = new THREE.SphereGeometry(0.17, 16, 10)
      toe.scale(0.7, 0.45, 1.5)
      toe.translate(0, 0, 0.17)
      mesh(toe, orange, foot).rotation.y = a
    }
    feet.push(foot)
  }
  const rump = mesh(new THREE.ConeGeometry(0.24, 0.5, 16), ink, body, [0, 0.42, -0.88])
  rump.rotation.x = -2.1
  rump.scale.z = 0.5
  return {
    root, body, head, arms, armRest: 0.24, armGain: 1, feet, footZ: 0.32, eyes, mouth, scarf,
    open: (amount) => { jaw.rotation.x = amount },
  }
}
