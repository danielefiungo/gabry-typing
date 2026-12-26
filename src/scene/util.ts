import * as THREE from 'three'

export const clamp = THREE.MathUtils.clamp
export const lerp = THREE.MathUtils.lerp

/** Avvicinamento morbido, indipendente dai fotogrammi al secondo. */
export const ease = (from: number, to: number, rate: number, dt: number) =>
  lerp(from, to, 1 - Math.exp(-rate * dt))

/** Numero "casuale" ma sempre uguale per lo stesso seme. */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}

/** Sposta i vertici a caso, tenendo uniti quelli che coincidono. */
export function roughen(geo: THREE.BufferGeometry, amount: number, seed = 1) {
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const key = Math.round(p.getX(i) * 50) + Math.round(p.getY(i) * 50) * 311 + Math.round(p.getZ(i) * 50) * 733
    p.setXYZ(
      i,
      p.getX(i) + (hash(key + seed) - 0.5) * amount,
      p.getY(i) + (hash(key + seed + 11) - 0.5) * amount,
      p.getZ(i) + (hash(key + seed + 23) - 0.5) * amount,
    )
  }
  geo.computeVertexNormals()
  return geo
}

export function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

export function mesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material | THREE.Material[],
  parent: THREE.Object3D,
  pos: [number, number, number] = [0, 0, 0],
) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(...pos)
  m.castShadow = true
  m.receiveShadow = true
  parent.add(m)
  return m
}
