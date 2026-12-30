import type * as THREE from 'three'
import type { Flyer } from '../game.ts'
import type { Who } from './hero.ts'

export type Shot = 'menu' | 'play' | 'end'
export type View = { from: [number, number, number]; to: [number, number, number] }

/** Un gioco messo in scena: riceve gli eventi della partita e li trasforma in movimento. */
export interface Act {
  readonly scene: THREE.Scene
  readonly shots: Record<Shot, View>
  /** Il bersaglio è stato colpito o mangiato davvero, a fine animazione. */
  onFinish: () => void
  reset(shot: Shot): void
  spawn(flyer: Flyer): void
  hit(flyer: Flyer): void
  catch(flyer: Flyer): void
  land(flyer: Flyer): void
  regrow(): void
  /** Solo nella scalata: finite le vite si cade, poi si torna in gioco con `lives` vite. */
  fall?(lives: number): void
  /** `won`: nel percorso, se la tappa è superata. */
  finale(won?: boolean): void
  pointer(x: number, y: number): void
  /** Cambia chi gioca; nel razzo c'è sempre l'astronauta. */
  hero?(who: Who): void
  /** Solo nel test di velocità: lo slancio di chi scrive, da 0 a 1. */
  pace?(value: number): void
  /** Solo nel percorso: gli amici già sbloccati, e quello appena arrivato. */
  friends?(ids: number[], newest: number | null): void
  /** Solo nel percorso: l'amico che aspetta in fondo alla tappa. Va chiamato dopo `reset`. */
  rescue?(id: number): void
  positionOf(id: number): THREE.Vector3 | null
  update(dt: number, time: number, urgent: Flyer | null): void
}
