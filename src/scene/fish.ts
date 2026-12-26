import * as THREE from 'three'
import { mesh } from './util.ts'

/** Un pesce guarda verso +z. Il colore è quello del dito che lo cattura. */

const bodyGeo = (() => {
  const profile = new THREE.SplineCurve(
    [[0, -0.95], [0.12, -0.9], [0.3, -0.5], [0.5, 0.05], [0.47, 0.42], [0.28, 0.68], [0, 0.76]]
      .map(([x, y]) => new THREE.Vector2(x, y)),
  ).getPoints(26)
  const g = new THREE.LatheGeometry(profile, 32)
  g.rotateX(Math.PI / 2)
  g.scale(0.82, 1.12, 1)
  return g
})()

const finGeo = (points: [number, number][], thickness: number) => {
  const s = new THREE.Shape()
  s.moveTo(...points[0])
  s.splineThru([...points.slice(1), points[0]].map(([x, y]) => new THREE.Vector2(x, y)))
  const g = new THREE.ExtrudeGeometry(s, {
    depth: thickness, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2, curveSegments: 10,
  })
  g.translate(0, 0, -thickness / 2)
  g.rotateY(-Math.PI / 2) // la x della sagoma diventa la z del pesce
  return g
}
const tailGeo = finGeo([[0.08, 0], [-0.3, 0.42], [-0.58, 0.55], [-0.42, 0], [-0.58, -0.55], [-0.3, -0.42]], 0.04)
const dorsalGeo = finGeo([[0.28, 0], [0.02, 0.36], [-0.4, 0.3], [-0.34, 0]], 0.04)
const sideGeo = finGeo([[0.12, 0.05], [-0.2, 0.2], [-0.42, 0.04], [-0.2, -0.14]], 0.03)
const eyeGeo = new THREE.SphereGeometry(0.17, 20, 14)
const pupilGeo = new THREE.SphereGeometry(0.105, 16, 12)
const glintGeo = new THREE.SphereGeometry(0.032, 8, 6)
const lipGeo = new THREE.TorusGeometry(0.1, 0.045, 10, 20)

const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.25 })
const black = new THREE.MeshStandardMaterial({ color: '#10142c', roughness: 0.15 })
const glint = new THREE.MeshBasicMaterial({ color: '#ffffff' })

interface Skin { body: THREE.BufferGeometry; skin: THREE.Material; fin: THREE.Material; lip: THREE.Material }
const skins = new Map<string, Skin>()

function skinFor(color: string): Skin {
  let s = skins.get(color)
  if (s) return s
  const base = new THREE.Color(color)
  const back = base.clone().offsetHSL(0, 0.02, -0.05)
  const under = base.clone().lerp(new THREE.Color('#fff8ea'), 0.8)
  const body = bodyGeo.clone()
  const p = body.attributes.position
  const colors = new Float32Array(p.count * 3)
  const c = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    c.copy(base)
    if (y < 0) c.lerp(under, THREE.MathUtils.smoothstep(-y, 0.05, 0.3))
    else c.lerp(back, THREE.MathUtils.smoothstep(y, 0.2, 0.55))
    c.toArray(colors, i * 3)
  }
  body.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  s = {
    body,
    skin: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, emissive: base, emissiveIntensity: 0.16 }),
    fin: new THREE.MeshStandardMaterial({ color: back, roughness: 0.45 }),
    lip: new THREE.MeshStandardMaterial({ color: base.clone().offsetHSL(0, 0, -0.16), roughness: 0.4 }),
  }
  skins.set(color, s)
  return s
}

export class FishModel {
  readonly root = new THREE.Group()
  #tail: THREE.Object3D
  #sides: THREE.Mesh[] = []
  #phase = Math.random() * 10

  /** `turn` lo mostra di tre quarti: di fronte un pesce è troppo sottile. */
  constructor(color: string, size: number, turn: number) {
    const s = skinFor(color)
    const g = new THREE.Group()
    g.scale.setScalar(size)
    g.rotation.y = turn
    this.root.add(g)
    mesh(s.body, s.skin, g)
    this.#tail = mesh(tailGeo, s.fin, g, [0, 0, -0.84])
    mesh(dorsalGeo, s.fin, g, [0, 0.46, 0])
    for (const x of [-1, 1]) {
      const fin = mesh(sideGeo, s.fin, g, [x * 0.38, -0.12, 0.08])
      this.#sides.push(fin)
      const eye = mesh(eyeGeo, white, g, [x * 0.27, 0.2, 0.46])
      mesh(pupilGeo, black, eye, [x * 0.045, 0.01, 0.09])
      mesh(glintGeo, glint, eye, [x * 0.03 + 0.03, 0.06, 0.175])
    }
    mesh(lipGeo, s.lip, g, [0, -0.08, 0.72]).scale.y = 0.75
  }

  update(time: number) {
    const w = Math.sin(time * 17 + this.#phase)
    this.#tail.rotation.y = w * 0.5
    this.#sides[0].rotation.y = -0.6 + w * 0.3
    this.#sides[1].rotation.y = 0.6 - w * 0.3
  }
}
