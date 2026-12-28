import * as THREE from 'three'

const COUNT = 260

export class Particles {
  #mesh: THREE.InstancedMesh
  #list = Array.from({ length: COUNT }, () => ({
    p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0, span: 1, size: 0,
  }))
  #cursor = 0
  #gravity: number

  constructor(scene: THREE.Scene, gravity: number, glow = false) {
    this.#gravity = gravity
    const mat = glow
      ? new THREE.MeshBasicMaterial()
      : new THREE.MeshStandardMaterial({ roughness: 0.3, flatShading: true })
    this.#mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), mat, COUNT)
    this.#mesh.frustumCulled = false
    this.#mesh.visible = false
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0)
    const c = new THREE.Color('#fff')
    for (let i = 0; i < COUNT; i++) {
      this.#mesh.setMatrixAt(i, hidden)
      this.#mesh.setColorAt(i, c)
    }
    scene.add(this.#mesh)
  }

  /** `up` = 1 spruzza verso l'alto, 0 esplode in tutte le direzioni. */
  burst(at: THREE.Vector3, color: string, count: number, power: number, size: number, up = 1) {
    const c = new THREE.Color(color)
    for (let i = 0; i < count; i++) {
      const slot = this.#cursor++ % COUNT
      const q = this.#list[slot]
      q.p.copy(at)
      if (up) {
        const a = Math.random() * Math.PI * 2
        const out = (0.3 + Math.random() * 0.7) * power * 0.6
        q.v.set(Math.cos(a) * out, (0.6 + Math.random() * 0.8) * power, Math.sin(a) * out)
      } else {
        q.v.randomDirection().multiplyScalar((0.4 + Math.random() * 0.6) * power)
      }
      q.span = q.life = 0.6 + Math.random() * 0.5
      q.size = size * (0.5 + Math.random() * 0.8)
      this.#mesh.setColorAt(slot, c)
    }
    this.#mesh.instanceColor!.needsUpdate = true
    this.#mesh.visible = true
  }

  update(dt: number) {
    // Senza particelle in volo non c'è niente da calcolare né da disegnare.
    if (!this.#mesh.visible) return
    this.#mesh.visible = this.#list.some((q) => q.life > 0)
    const m = new THREE.Matrix4()
    const rot = new THREE.Quaternion()
    const euler = new THREE.Euler()
    const scale = new THREE.Vector3()
    this.#list.forEach((q, i) => {
      if (q.life <= 0) return
      q.life = Math.max(0, q.life - dt)
      q.v.y -= this.#gravity * dt
      q.p.addScaledVector(q.v, dt)
      rot.setFromEuler(euler.set(q.life * 9, i, q.life * 6))
      m.compose(q.p, rot, scale.setScalar(q.size * Math.sqrt(q.life / q.span)))
      this.#mesh.setMatrixAt(i, m)
    })
    this.#mesh.instanceMatrix.needsUpdate = true
  }
}
