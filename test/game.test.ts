import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DIFFICULTIES, Game, LANES, MAX_LIVES, accuracy, hardestKeys, keysPerMinute } from '../src/game.ts'
import { LESSONS } from '../src/lessons.ts'
import { SHEETS, frequency } from '../src/music.ts'
import { fingerFor, rowsFor } from '../src/keyboard.ts'

/** Fa scorrere il tempo finché in volo ci sono almeno `n` pesci. */
function until(game: Game, n: number) {
  for (let i = 0; i < 400 && game.flyers.length < n; i++) game.update(0.05)
  assert.equal(game.flyers.length, n)
}

test('una parola intera cattura il pesce e dà punti', () => {
  const g = new Game(['mare'], 'medio')
  until(g, 1)
  g.type('m'); g.type('a'); g.type('r')
  assert.equal(g.nextKey, 'e')
  const events = g.type('E') // il blocco maiuscole non deve punire
  assert.deepEqual(events.map((e) => e.type), ['hit', 'catch'])
  assert.equal(g.score, 40)
  assert.equal(g.flyers.length, 0)
  assert.equal(g.target, null)
})

test('un errore azzera la serie ma non rompe il ghiaccio né la parola iniziata', () => {
  const g = new Game(['sole'], 'medio')
  until(g, 1)
  g.type('s')
  g.combo = 3
  assert.equal(g.type('x')[0].type, 'miss')
  assert.equal(g.combo, 0)
  assert.equal(g.lives, MAX_LIVES)
  assert.equal(g.target?.typed, 1)
  assert.deepEqual(hardestKeys(g.stats), ['o'])
})

test('due pesci in volo non iniziano mai con la stessa lettera', () => {
  const items = LESSONS.find((l) => l.id === 'corte')!.items
  const g = new Game(items, 'difficile')
  g.level = 9
  for (let i = 0; i < 4000 && !g.over; i++) {
    g.update(0.05)
    const initials = g.flyers.map((f) => f.text[0])
    assert.equal(new Set(initials).size, initials.length)
    const lanes = g.flyers.map((f) => f.lane)
    assert.equal(new Set(lanes).size, lanes.length)
  }
})

test('finito il ghiaccio la partita termina, e un tasto dopo non cambia nulla', () => {
  const g = new Game(['a', 's', 'd', 'f'], 'difficile')
  const seen: string[] = []
  for (let i = 0; i < 4000 && !g.over; i++) seen.push(...g.update(0.05).map((e) => e.type))
  assert.equal(seen.filter((t) => t === 'land').length, MAX_LIVES)
  assert.equal(seen.at(-1), 'over')
  assert.deepEqual(g.type('a'), [])
  assert.deepEqual(g.update(1), [])
})

test('ogni otto pesci si sale di livello e ricresce un pezzo di ghiaccio', () => {
  const g = new Game(['a', 's', 'd', 'f'], 'medio')
  g.lives = 3
  const levels = []
  while (g.caught < 8) {
    g.update(0.05)
    if (g.nextKey) levels.push(...g.type(g.nextKey).filter((e) => e.type === 'level'))
  }
  assert.deepEqual(levels, [{ type: 'level', level: 2, lifeRegained: true }])
  assert.equal(g.lives, 4)
})

test('Backspace libera la parola iniziata', () => {
  const g = new Game(['luna'], 'medio')
  until(g, 1)
  g.type('l')
  g.release()
  assert.equal(g.target, null)
  assert.equal(g.flyers[0].typed, 0)
})

test('precisione e velocità', () => {
  const s = { hits: 90, misses: 10, seconds: 60, trouble: new Map() }
  assert.equal(accuracy(s), 90)
  assert.equal(keysPerMinute(s), 90)
  assert.equal(accuracy({ ...s, hits: 0, misses: 0 }), 0)
})

test('ogni lettera di ogni esercizio esiste sulla tastiera mostrata e ha un dito', () => {
  for (const lesson of LESSONS) {
    const chars = new Set(lesson.items.join(''))
    const keys = new Set(rowsFor(chars).flat())
    for (const c of chars) {
      assert.ok(keys.has(c), `${lesson.id}: manca il tasto ${c}`)
      assert.notEqual(fingerFor(c), 'pollice', `${lesson.id}: ${c} senza dito`)
    }
    assert.equal(new Set(lesson.items).size, lesson.items.length, `${lesson.id}: doppioni`)
  }
})

test('ogni difficoltà è più veloce e affollata della precedente, a ogni livello', () => {
  const order = ['facilissimo', 'facile', 'medio', 'difficile'] as const
  for (const level of [1, 5, 10, 30]) {
    const seen = order.map((d) => {
      const g = new Game(['mare'], d)
      g.level = level
      until(g, 1)
      return { flight: g.flyers[0].flight, crowd: g.maxFlyers }
    })
    for (let i = 1; i < seen.length; i++) {
      assert.ok(seen[i - 1].flight > seen[i].flight, `${order[i]}, livello ${level}: velocità`)
      assert.ok(seen[i - 1].crowd < seen[i].crowd, `${order[i]}, livello ${level}: affollamento`)
    }
  }
  for (const d of order) assert.ok(DIFFICULTIES[d].crowd[1] <= LANES.length)
})

test('ogni battuta dei brani ha otto crome, tutte note valide', () => {
  assert.equal(Math.round(frequency('A4')), 440)
  assert.equal(Math.round(frequency('C5')), 523)
  for (const [song, { bars }] of Object.entries(SHEETS)) {
    bars.forEach(([, melody], i) => {
      const notes = melody.split(' ')
      assert.equal(notes.length, 8, `${song}, battuta ${i + 1}`)
      for (const n of notes) assert.match(n, /^(-|[A-G][2-6])$/)
    })
  }
})
