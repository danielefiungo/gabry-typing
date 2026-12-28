import * as THREE from 'three'
import { Particles } from './particles.ts'
import { hash, mesh, roughen } from './util.ts'

/** Mare, cielo al tramonto, iceberg, neve e spruzzi. */

const HORIZON = new THREE.Color('#ffbf95')
const SUN = new THREE.Vector3(-0.42, 0.075, -1).normalize()

export function seaHeight(x: number, z: number, t: number) {
  return Math.sin(x * 0.42 + t * 0.9) * 0.13 + Math.sin(z * 0.55 - t * 1.1) * 0.12 + Math.sin((x + z) * 0.9 + t * 1.6) * 0.05
}

/** La stessa onda di `seaHeight`, calcolata dalla scheda grafica: le due formule vanno cambiate insieme. */
const WAVE = `transformed.y += sin(position.x * 0.42 + uTime * 0.9) * 0.13 + sin(position.z * 0.55 - uTime * 1.1) * 0.12
  + sin((position.x + position.z) * 0.9 + uTime * 1.6) * 0.05;`

export const SEA_LEVEL = -0.42

export class World {
  #waveTime = { value: 0 }
  #bergs: THREE.Mesh[] = []
  #snow: THREE.Points
  readonly particles: Particles

  constructor(scene: THREE.Scene) {
    scene.fog = new THREE.Fog(HORIZON, 34, 120)

    // Luci: il sole basso dietro fa il controluce, una luce morbida davanti illumina i musi.
    scene.add(new THREE.HemisphereLight('#cfdcff', '#5f7fae', 1.7))
    const key = new THREE.DirectionalLight('#fff1dc', 2.3)
    key.position.set(6, 13, 11)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -7, near: 1, far: 40 })
    key.shadow.bias = -0.0006
    key.shadow.normalBias = 0.03
    scene.add(key)
    const rim = new THREE.DirectionalLight('#ff9a63', 3)
    rim.position.copy(SUN).multiplyScalar(40).setY(7)
    scene.add(rim)

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(300, 32, 24),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          a: { value: HORIZON },
          b: { value: new THREE.Color('#f58f8d') },
          c: { value: new THREE.Color('#9a79c4') },
          d: { value: new THREE.Color('#3a4fa6') },
          sun: { value: SUN },
        },
        vertexShader: `varying vec3 vDir;
          void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec3 vDir;
          uniform vec3 a, b, c, d, sun;
          void main() {
            vec3 dir = normalize(vDir);
            float h = max(dir.y, 0.0);
            vec3 col = mix(a, b, smoothstep(0.0, 0.12, h));
            col = mix(col, c, smoothstep(0.09, 0.3, h));
            col = mix(col, d, smoothstep(0.24, 0.7, h));
            float s = dot(dir, sun);
            col += vec3(1.0, 0.55, 0.25) * pow(max(s, 0.0), 60.0) * 0.45;
            col = mix(col, vec3(1.0, 0.93, 0.76), smoothstep(0.9982, 0.9986, s));
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    )
    sky.renderOrder = -1
    scene.add(sky)

    const seaGeo = new THREE.PlaneGeometry(220, 150, 100, 80)
    seaGeo.rotateX(-Math.PI / 2)
    seaGeo.translate(0, 0, -52)
    const water = new THREE.MeshStandardMaterial({ color: '#2f74ae', roughness: 0.34, metalness: 0.08, flatShading: true })
    water.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.#waveTime
      shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${WAVE}`)
    }
    const sea = new THREE.Mesh(seaGeo, water)
    sea.position.y = SEA_LEVEL
    sea.receiveShadow = true
    sea.frustumCulled = false
    scene.add(sea)

    const ice = new THREE.MeshStandardMaterial({ color: '#e4f0ff', roughness: 0.6, flatShading: true, emissive: '#5b8fd0', emissiveIntensity: 0.16 })
    // x, z, larghezza, altezza
    const layout = [
      [-34, -52, 11, 10], [-21, -66, 9, 6], [27, -58, 12, 13], [40, -50, 8, 6], [15, -76, 9, 7],
      [-52, -60, 12, 9], [57, -72, 15, 12], [-15, -31, 2.6, 1.7], [18, -27, 3, 2.2], [-24, -22, 2.4, 1.6],
    ]
    layout.forEach(([x, z, w, h], i) => {
      const geo = roughen(new THREE.IcosahedronGeometry(1, 1), 0.55, i * 7 + 2)
      const berg = mesh(geo, ice, scene, [x, SEA_LEVEL, z])
      berg.scale.set(w * 0.6, h, w * 0.5)
      berg.rotation.y = hash(i) * 6
      berg.castShadow = false
      this.#bergs.push(berg)
    })

    const flakes = new Float32Array(260 * 3)
    for (let i = 0; i < 260; i++) {
      flakes.set([(hash(i) - 0.5) * 44, hash(i + 400) * 16, 9 - hash(i + 900) * 40], i * 3)
    }
    const snowGeo = new THREE.BufferGeometry()
    snowGeo.setAttribute('position', new THREE.BufferAttribute(flakes, 3))
    this.#snow = new THREE.Points(snowGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 0.09, transparent: true, opacity: 0.75 }))
    this.#snow.frustumCulled = false
    scene.add(this.#snow)

    this.particles = new Particles(scene, 13)
  }

  splash(at: THREE.Vector3, power = 5) {
    this.particles.burst(at.clone().setY(SEA_LEVEL), '#dff1ff', 22, power, power * 0.032)
  }

  update(dt: number, time: number) {
    this.#waveTime.value = time

    this.#bergs.forEach((b, i) => {
      b.position.y = SEA_LEVEL + Math.sin(time * 0.5 + i) * 0.1
      b.rotation.z = Math.sin(time * 0.35 + i * 2) * 0.015
    })

    const s = this.#snow.geometry.attributes.position
    for (let i = 0; i < s.count; i++) {
      let y = s.getY(i) - dt * (0.5 + hash(i) * 0.5)
      if (y < -0.5) y += 16.5
      s.setY(i, y)
      s.setX(i, s.getX(i) + Math.sin(time * 0.8 + i) * dt * 0.25)
    }
    s.needsUpdate = true

    this.particles.update(dt)
  }
}
