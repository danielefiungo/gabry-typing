import * as THREE from 'three'
import type { Bonus } from '../game.ts'

/** La bolla luminosa attorno a chi porta un regalo, dello stesso colore del simbolo sull'etichetta. */

export const GIFT_COLORS: Record<Bonus, string> = {
  vita: '#ff5c7a', lento: '#6fd3ff', doppio: '#ffd23f', onda: '#c58bff',
}

const shell = new THREE.SphereGeometry(1, 28, 20)
const hoop = new THREE.TorusGeometry(1.04, 0.022, 8, 56)

export function giftBubble(bonus: Bonus, radius: number) {
  const color = GIFT_COLORS[bonus]
  const root = new THREE.Group()
  root.scale.setScalar(radius)
  root.add(new THREE.Mesh(shell, new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: 0.6, transparent: true, opacity: 0.17, roughness: 0.1, depthWrite: false,
  })))
  const ring = new THREE.MeshBasicMaterial({ color: '#fff6cf' })
  for (const tilt of [0.5, -0.7]) {
    const h = new THREE.Mesh(hoop, ring)
    h.rotation.set(Math.PI / 2 + tilt, tilt, 0)
    // La bolla vive poco: gira da sola a ogni disegno, senza doverla aggiornare.
    h.onBeforeRender = () => { h.rotation.z += 0.03 }
    root.add(h)
  }
  return root
}
