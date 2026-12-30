import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CATCHES_PER_LEVEL, DIFFICULTIES, Game, SWEEP_POINTS, LANES, MAX_LIVES, accuracy, exercise, hardestKeys, keysPerMinute, type Course,
} from '../src/game.ts'
import { LEVELS_PER_PHASE, climb, firstLevel, phaseAt } from '../src/climb.ts'
import { AHEAD, DRILL_LENGTH, Drill, starsFor } from '../src/drill.ts'
import { LESSONS, PHASES, SPEED_WORDS, STEPS } from '../src/lessons.ts'
import { learn, rank, weakKeys, type Score } from '../src/save.ts'
import { SpeedTest } from '../src/speed.ts'
import { SHEETS, frequency } from '../src/music.ts'
import { fingerFor, rowsFor } from '../src/keyboard.ts'

/** Fa scorrere il tempo finché in volo ci sono almeno `n` pesci. */
function until(game: Game, n: number) {
  for (let i = 0; i < 400 && game.flyers.length < n; i++) game.update(0.05)
  assert.equal(game.flyers.length, n)
}

test('una parola intera cattura il pesce e dà punti', () => {
  const g = new Game(exercise(['mare'], 'medio'))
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
  const g = new Game(exercise(['sole'], 'medio'))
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
  const g = new Game(exercise(items, 'difficile'))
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
  const g = new Game(exercise(['a', 's', 'd', 'f'], 'difficile'))
  const seen: string[] = []
  for (let i = 0; i < 4000 && !g.over; i++) seen.push(...g.update(0.05).map((e) => e.type))
  assert.equal(seen.filter((t) => t === 'land').length, MAX_LIVES)
  assert.equal(seen.at(-1), 'over')
  assert.deepEqual(g.type('a'), [])
  assert.deepEqual(g.update(1), [])
})

test('ogni otto pesci si sale di livello e ricresce un pezzo di ghiaccio', () => {
  const g = new Game(exercise(['a', 's', 'd', 'f'], 'medio'))
  g.lives = 3
  g.nextBonus = 99
  const levels = []
  while (g.caught < 8) {
    g.update(0.05)
    if (g.nextKey) levels.push(...g.type(g.nextKey).filter((e) => e.type === 'level'))
  }
  assert.deepEqual(levels, [{ type: 'level', level: 2, lifeRegained: true, recovered: false }])
  assert.equal(g.lives, 4)
})

test('Backspace libera la parola iniziata', () => {
  const g = new Game(exercise(['luna'], 'medio'))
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
      const g = new Game(exercise(['mare'], d))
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

test('il percorso parte da F e J e aggiunge due tasti per volta, stesso dito delle due mani', () => {
  assert.deepEqual(STEPS.slice(0, 3).map((s) => s.fresh.join('')), ['fj', 'dk', 'sl'])
  STEPS.forEach((s, i) => {
    const [left, right] = s.fresh
    assert.equal(fingerFor(left).replace('-sx', ''), fingerFor(right).replace('-dx', ''), s.id)
    assert.equal(new Set(s.keys).size, (i + 1) * 2)
    if (i) assert.deepEqual(s.keys.slice(0, i * 2), STEPS[i - 1].keys)
  })
  for (const c of 'abcdefghijklmnopqrstuvwxyz') assert.ok(STEPS.at(-1)!.keys.includes(c), `manca ${c}`)
})

test('una tappa apre con i tasti nuovi, li ripete spesso e mai tre volte di fila', () => {
  for (const s of STEPS) {
    let fresh = 0
    for (let round = 0; round < 200; round++) {
      const { keys } = new Drill(s.keys, s.fresh)
      assert.equal(keys.length, DRILL_LENGTH)
      assert.deepEqual(keys.slice(0, 2), s.fresh)
      keys.forEach((k, i) => assert.ok(k !== keys[i + 1] || k !== keys[i + 2], keys.join('')))
      fresh += keys.filter((k) => s.fresh.includes(k)).length
    }
    assert.ok(fresh / (200 * DRILL_LENGTH) > 0.45, s.id)
  }
})

test('una tappa aspetta: non scade, non toglie vite e avanza solo con il tasto giusto', () => {
  const d = new Drill(STEPS[1].keys, STEPS[1].fresh)
  assert.equal(d.update(0.016).filter((e) => e.type === 'spawn').length, AHEAD)
  for (let i = 0; i < 6000; i++) assert.deepEqual(d.update(0.05), [])
  assert.equal(d.stats.seconds, 0)

  assert.deepEqual(d.type('p').map((e) => e.type), ['miss'])
  assert.equal(d.nextKey, 'd')
  const seen: string[] = []
  while (d.nextKey) {
    seen.push(...d.type(d.nextKey.toUpperCase()).map((e) => e.type))
    d.update(0.5)
  }
  assert.equal(seen.at(-1), 'goal')
  assert.equal(d.caught, DRILL_LENGTH)
  assert.equal(accuracy(d.stats), 95)
  assert.deepEqual(hardestKeys(d.stats), ['d'])
})

/** Una partita in cui il primo bersaglio in arrivo porta il regalo voluto. */
function gifted(bonus: 'vita' | 'lento' | 'doppio' | 'onda', items = ['a', 's', 'd', 'f']) {
  const g = new Game(exercise(items, 'medio'))
  g.nextBonus = 99
  g.level = 5
  until(g, 3)
  g.flyers[0].bonus = bonus
  return g
}
const names = (events: { type: string }[]) => events.map((e) => e.type)

test('i bonus: vita, tempo lento, punti doppi e via tutti', () => {
  const life = gifted('vita')
  life.lives = 3
  assert.ok(names(life.type(life.nextKey!)).includes('bonus'))
  assert.equal(life.lives, 4)

  const slow = gifted('lento')
  slow.type(slow.nextKey!)
  const [f] = slow.flyers
  const before = f.t
  slow.update(0.1)
  assert.ok(f.t - before < (0.1 / f.flight) * 0.5)

  const double = gifted('doppio')
  double.type(double.nextKey!)
  const score = double.score
  double.type(double.nextKey!)
  assert.equal(double.score - score, 20)
  for (let i = 0; i < 101; i++) double.update(0.1)
  assert.equal(double.double, 0)

  const sweep = gifted('onda')
  const events = names(sweep.type(sweep.nextKey!))
  assert.equal(events.filter((t) => t === 'catch').length, 3)
  assert.equal(sweep.flyers.length, 0)
  assert.equal(sweep.score, 30 + SWEEP_POINTS)
})

test('i regali arrivano ogni tanto, e la vita solo a chi ne ha persa una', () => {
  for (const lives of [MAX_LIVES, 2]) {
    const g = new Game(exercise(['a', 's', 'd', 'f', 'g'], 'medio'))
    let spawns = 0
    const gifts: string[] = []
    while (spawns < 600) {
      g.lives = lives
      for (const e of g.update(0.05)) if (e.type === 'spawn') { spawns++; if (e.flyer.bonus) gifts.push(e.flyer.bonus) }
      if (g.nextKey) g.type(g.nextKey)
    }
    assert.ok(gifts.length > 35 && gifts.length < 80, `${gifts.length} regali`)
    assert.equal(gifts.includes('vita'), lives < MAX_LIVES)
  }
})

test('la sfida di un minuto finisce a tempo scaduto e non toglie vite', () => {
  const g = new Game(exercise(['a', 's', 'd', 'f'], 'difficile'), { seconds: 60 })
  const seen: string[] = []
  let time = 0
  while (!g.over) { seen.push(...names(g.update(0.05))); time += 0.05 }
  assert.ok(Math.abs(time - 60) < 0.2)
  assert.ok(seen.filter((t) => t === 'land').length > MAX_LIVES)
  assert.equal(seen.at(-1), 'goal')
  assert.equal(g.lives, MAX_LIVES)
})

test('i tasti sbagliati spesso tornano di più, finché non si imparano', () => {
  const weak: Record<string, number> = {}
  learn(weak, 'p', false)
  assert.deepEqual(weakKeys(weak), [])
  learn(weak, 'p', false)
  assert.deepEqual(weakKeys(weak), ['p'])

  const items = LESSONS.find((l) => l.id === 'tutte')!.items
  const count = (keys: string[]) => {
    const g = new Game(exercise(items, 'medio'), { weak: keys })
    let seen = 0
    for (let n = 0; n < 1500;) {
      for (const e of g.update(0.05)) if (e.type === 'spawn') { n++; if (e.flyer.text === 'p') seen++ }
      if (g.nextKey) g.type(g.nextKey)
    }
    return seen
  }
  assert.ok(count(['p']) > count([]) * 3)

  for (let i = 0; i < 6; i++) learn(weak, 'p', true)
  assert.deepEqual(weak, {})
})

test('stelline e classifica', () => {
  assert.deepEqual([100, 95, 91, 80, 79].map(starsFor), [3, 3, 2, 1, 0])
  const top: Score[] = []
  assert.equal(rank(top, 0, 'oggi'), -1)
  assert.deepEqual([30, 50, 40, 50, 10].map((v) => rank(top, v, 'oggi')), [0, 0, 1, 1, 4])
  assert.equal(rank(top, 5, 'oggi'), -1)
  assert.equal(rank(top, 60, 'oggi'), 0)
  assert.deepEqual(top.map((s) => s.value), [60, 50, 50, 40, 30])
})

test('test di velocità: il tempo parte al primo tasto, conta le parole giuste e gli errori', () => {
  const s = new SpeedTest(['mare', 'sole'], 1)
  assert.deepEqual(s.update(5), [])
  assert.equal(s.left, 60)
  assert.deepEqual(s.type(' '), [])

  for (const c of s.words[0].toUpperCase()) s.type(c)
  assert.deepEqual(names(s.type(' ')), ['stroke'])
  assert.equal(s.rightWords, 1)

  s.type('x')
  s.type(' ')
  assert.deepEqual([s.rightWords, s.stats.misses, s.at], [1, 2, 2])
  s.release() // torna alla parola sbagliata
  s.release()
  assert.deepEqual([s.at, s.typed[1]], [1, ''])
  for (const c of s.words[1] + ' ') s.type(c)
  assert.equal(s.rightWords, 2)
  s.release() // una parola giusta non si riapre
  assert.equal(s.at, 2)

  s.update(30)
  assert.equal(s.wordsPerMinute, 4) // 10 battute in mezzo minuto
  assert.deepEqual(names(s.update(30)), ['goal'])
  assert.deepEqual(s.type('a'), [])
  assert.equal(s.wordsPerMinute, 2)
})

test('le parole del test si scrivono tutte, senza maiuscole né doppioni', () => {
  assert.equal(new Set(SPEED_WORDS).size, SPEED_WORDS.length, SPEED_WORDS.filter((w, i) => SPEED_WORDS.indexOf(w) !== i).join(' '))
  for (const c of new Set(SPEED_WORDS.join(''))) assert.notEqual(fingerFor(c), 'pollice', c)
})

/** Gioca la scalata per dieci minuti a ritmo costante e senza errori; dice a che livello arriva. */
function climbAt(keysPerMinute: number, phase = 0) {
  const g = new Game(climb, { level: firstLevel(phase) })
  let ready = 0
  for (let time = 0; time < 600 && !g.over; time += 0.05) {
    g.update(0.05)
    ready = Math.min(ready + (0.05 * keysPerMinute) / 60, 1)
    if (ready < 1 || !g.nextKey) continue
    g.type(g.nextKey)
    ready = 0
  }
  return g.top
}

test('la scalata non si ferma mai: ogni livello chiede di scrivere più in fretta di quello prima', () => {
  for (const text of ['f', 'mare', 'straordinariamente']) {
    for (let level = 1; level < 80; level++) {
      assert.ok(climb.gap(level + 1, text) < climb.gap(level, text))
      assert.ok(climb.flight(level + 1, text) < climb.flight(level, text))
      assert.ok(climb.crowd(level + 1) >= climb.crowd(level))
    }
  }
  assert.ok(climb.crowd(99) <= LANES.length)

  // Battute al minuto richieste in media: passando a una fase nuova non c'è un salto.
  const asked = (level: number) => {
    const items = climb.items(level)
    const sum = (f: (w: string) => number) => items.reduce((n, w) => n + f(w), 0)
    return (sum((w) => w.length) / sum((w) => climb.gap(level, w))) * 60
  }
  for (let level = 1; level < 40; level++) assert.ok(asked(level + 1) / asked(level) < 1.5, `livello ${level + 1}`)
})

test('chi scrive più in fretta arriva più in alto, ma c’è un limite per tutti', () => {
  const reached = [30, 80, 160, 320, 640].map((speed) => climbAt(speed))
  for (let i = 1; i < reached.length; i++) assert.ok(reached[i] > reached[i - 1], reached.join(' '))
  assert.ok(reached[0] >= 4, `troppo dura per chi comincia: ${reached[0]}`)
  assert.ok(reached.at(-1)! < 80, `troppo facile: ${reached.at(-1)}`)
})

test('le fasi della scalata durano tre livelli e si può partire da ognuna', () => {
  assert.deepEqual([1, 3, 4, 21, 22, 90].map(phaseAt), [0, 0, 1, 6, 7, 7])
  for (const c of STEPS.at(-1)!.keys) assert.ok(PHASES[2].items.includes(c), `in “Tutti i tasti” manca ${c}`)
  PHASES.forEach(({ title, items }, i) => {
    assert.equal(phaseAt(firstLevel(i)), i)
    assert.equal(firstLevel(i), i * LEVELS_PER_PHASE + 1)
    assert.equal(new Set(items).size, items.length, `${title}: doppioni`)
    for (const c of new Set(items.join(''))) assert.notEqual(fingerFor(c), 'pollice', `${title}: ${c}`)
    // Servono abbastanza iniziali diverse per riempire il cielo.
    assert.ok(new Set(items.map((w) => w[0])).size > LANES.length, title)
    const g = new Game(climb, { level: firstLevel(i) })
    until(g, 1)
    assert.ok(items.includes(g.flyers[0].text))
  })
})

/** Gioca un livello intero a `speed` tasti al minuto, con `misses` errori; dà l'evento con cui finisce. */
function playLevel(g: Game, speed: number, misses = 0) {
  let ready = 0
  for (let i = 0; i < 20000 && !g.over; i++) {
    g.update(0.02)
    if (!g.nextKey) continue
    ready += (0.02 * speed) / 60
    if (ready < 1) continue
    ready -= 1
    while (misses > 0) { g.type('#'); misses-- }
    const end = g.type(g.nextKey).find((e) => e.type === 'level' || e.type === 'retry')
    if (end) return end
  }
  assert.fail('il livello non finisce')
}

test('si passa di livello solo con la precisione e la velocità richieste', () => {
  // Bersagli lentissimi, uno per volta: contano solo errori e ritmo di chi scrive.
  const calm: Course = {
    items: () => ['mare', 'sole', 'luna'], crowd: () => 1, flight: () => 1000, gap: () => 0.1,
    goal: () => ({ accuracy: 80, speed: 60 }),
  }
  const fresh = () => { const g = new Game(calm); g.nextBonus = 99; g.lives = 3; return g }

  const good = fresh()
  assert.equal(playLevel(good, 90, 8).type, 'level') // 32 giusti su 40: 80%
  assert.deepEqual([good.level, good.lives, good.wave.caught], [2, 4, 0])

  const slow = fresh()
  const late = playLevel(slow, 45)
  assert.ok(late.type === 'retry' && late.speed < 60 && late.accuracy === 100)

  const sloppy = fresh()
  const wrong = playLevel(sloppy, 90, 9) // 32 su 41: 78%
  assert.ok(wrong.type === 'retry' && wrong.accuracy === 78 && wrong.speed >= 60)
  assert.deepEqual([sloppy.level, sloppy.lives], [1, 3], 'non passare non costa vite')
  assert.equal(playLevel(sloppy, 90).type, 'level', 'al secondo tentativo si riparte da zero')
})

test('ogni livello è un’ondata: finisce a cielo vuoto e quello dopo aspetta l’annuncio', () => {
  const g = new Game(climb, { level: 22 })
  g.nextBonus = 99
  assert.deepEqual(g.update(1), [])
  let spawned = 0
  let quiet = 0
  while (g.level === 22) {
    spawned += g.update(0.02).filter((e) => e.type === 'spawn').length
    if (g.nextKey) g.type(g.nextKey)
  }
  assert.equal(spawned, CATCHES_PER_LEVEL)
  assert.equal(g.flyers.length, 0)
  assert.deepEqual(g.type('a'), [], 'i tasti battuti durante l’annuncio non sono errori')
  while (!g.flyers.length) { g.update(0.02); quiet += 0.02 }
  assert.ok(quiet > 2 && quiet < 4, `${quiet}`)
})

test('nella sfida di un minuto i livelli non hanno richieste né pause', () => {
  const g = new Game(exercise(['a', 's', 'd', 'f', 'g'], 'medio'), { seconds: 60 })
  g.nextBonus = 99
  assert.equal(g.goal, null)
  assert.equal(playLevel(g, 10, 8).type, 'level')
  assert.equal(g.rest, 0)
})

test('le richieste salgono con i livelli e restano alla portata di chi tiene il ritmo', () => {
  const courses = [climb, ...(['facilissimo', 'facile', 'medio', 'difficile'] as const).flatMap((d) => LESSONS.map((l) => exercise(l.items, d)))]
  for (const c of courses) {
    for (let level = 1; level < 40; level++) {
      const [now, next] = [c.goal(level), c.goal(level + 1)]
      assert.ok(next.speed >= now.speed && next.accuracy >= now.accuracy, `livello ${level}`)
      assert.ok(now.speed >= 10 && now.speed % 5 === 0 && now.accuracy >= 80 && now.accuracy <= 90)
    }
  }
})

/** Lascia passare i bersagli finché le vite finiscono; dà l'evento con cui va a finire. */
function giveUp(g: Game) {
  for (let i = 0; i < 20000; i++) {
    const end = g.update(0.05).find((e) => e.type === 'fall' || e.type === 'over')
    if (end) return end
  }
  assert.fail('le vite non finiscono')
}

test('nella scalata, finite le vite, si cade di due livelli e si riparte con tre vite', () => {
  const g = new Game(climb, { level: 10 })
  until(g, 2)
  g.type(g.nextKey!)
  assert.deepEqual(giveUp(g), { type: 'fall', from: 10, level: 8, lives: 3 })
  assert.deepEqual([g.over, g.level, g.top, g.comeback, g.lives], [false, 8, 10, 10, 3])
  assert.deepEqual([g.flyers.length, g.target, g.wave.caught, g.wave.hits], [0, null, 0, 0], 'il livello comincia da capo')
  assert.deepEqual(g.type('a'), [], 'i tasti battuti durante la caduta non sono errori')
  until(g, 1)
  assert.ok(climb.items(8).includes(g.flyers[0].text))
})

test('la rimonta riesce solo superando il livello della caduta, e allora si può cadere di nuovo', () => {
  const g = new Game(climb, { level: 4 })
  g.nextBonus = 999
  giveUp(g)
  const passed = [2, 3, 4].map(() => playLevel(g, 60))
  assert.deepEqual(passed.map((e) => e.type === 'level' && [e.level, e.recovered]), [[3, false], [4, false], [5, true]])
  assert.deepEqual([g.comeback, g.top], [null, 5])
  assert.deepEqual(giveUp(g), { type: 'fall', from: 5, level: 3, lives: 3 })
})

test('chi finisce le vite durante la rimonta chiude la partita, anche se era già tornato su', () => {
  const g = new Game(climb, { level: 4 })
  g.nextBonus = 999
  giveUp(g)
  playLevel(g, 60)
  playLevel(g, 60)
  assert.deepEqual([g.level, g.comeback], [4, 4])
  assert.equal(giveUp(g).type, 'over')
  assert.deepEqual([g.over, g.top], [true, 4])
})

test('non si scende sotto il primo livello, e da lì non si cade', () => {
  assert.deepEqual(giveUp(new Game(climb, { level: 2 })), { type: 'fall', from: 2, level: 1, lives: 3 })
  assert.equal(giveUp(new Game(climb)).type, 'over')
})
