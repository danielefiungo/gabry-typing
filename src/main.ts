import '@fontsource/bagel-fat-one/latin-400.css'
import '@fontsource/nunito/latin-400.css'
import '@fontsource/nunito/latin-700.css'
import './style.css'
import { setAsleep, setMuted, sfx, wake } from './audio.ts'
import {
  BONUS_TEXT, COPY, DIFFICULTY_NAMES, MODE_INFO, clock, comebackText, describe, goalText, missedText, nameOf, stars, today,
} from './copy.ts'
import { climb, firstLevel, phaseAt } from './climb.ts'
import { DRILL_ACCURACY, DRILL_LENGTH, Drill, starsFor } from './drill.ts'
import {
  CATCHES_PER_LEVEL, Game, accuracy, exercise, hardestKeys, keysPerMinute, type Difficulty, type GameEvent, type Stats,
} from './game.ts'
import { icon, isIcon } from './icons.ts'
import { colorFor } from './keyboard.ts'
import { LESSONS, PHASES, SPEED_WORDS, STEPS } from './lessons.ts'
import { Music } from './music.ts'
import { isArrow, moveFocus } from './nav.ts'
import { learn, load, rank, save, saved, weakKeys, type Saved, type Score } from './save.ts'
import { FRIENDS, PENGUIN } from './scene/friends.ts'
import type { Who } from './scene/hero.ts'
import { Stage, type Mode } from './scene/stage.ts'
import { SpeedTest } from './speed.ts'
import { TypingText } from './typing-text.ts'
import { $, Keyboard, Labels, announce, el, hush, toast } from './ui.ts'

type Screen = 'menu' | 'play' | 'pause' | 'ending' | 'results' | 'diploma'

load()
const stage = new Stage($<HTMLCanvasElement>('scene'), saved.mode)
const labels = new Labels()
const keyboard = new Keyboard()
const text = new TypingText()
/** "Tastiera" usa il brano del pinguino, sempre al ritmo più tranquillo; "Velocità" quello del razzo. */
const songFor = (mode: Mode) => (mode === 'razzo' || mode === 'velocita' ? 'razzo' : 'pinguino')
const music = new Music(songFor(saved.mode))
const form = $<HTMLFormElement>('setup')
let screen: Screen = 'menu'
let game: Game | Drill | SpeedTest | null = null

const chosenMode = () => form.querySelector<HTMLInputElement>('[name=mode]:checked')
const lesson = () => LESSONS.find((l) => l.id === saved.lesson) ?? LESSONS[0]
const step = () => STEPS.find((s) => s.id === saved.step) ?? STEPS[0]
const copy = () => COPY[saved.mode === 'razzo' ? 'razzo' : 'pinguino']
/** Ogni combinazione di gioco, esercizio e difficoltà ha i propri record. */
const recordKey = (lessonId = saved.lesson) =>
  saved.mode === 'velocita'
    ? `velocita/${saved.minutes}`
    : `${saved.mode}/${lessonId}/${saved.difficulty}${saved.length === 'minuto' ? '/minuto' : ''}`
/** Nella scalata la difficoltà cresce da sola: esercizio e difficoltà scelti nel menu non contano. */
const climbing = () => saved.length === 'scalata'
const starCount = () => STEPS.reduce((sum, s) => sum + (saved.stars[s.id] ?? 0), 0)
const passedSteps = () => STEPS.flatMap((s, i) => (saved.stars[s.id] ? [i] : []))
const pathDone = () => passedSteps().length === STEPS.length

// --- Schermate ---

function show(next: Screen) {
  screen = next
  document.body.dataset.screen = next
  document.body.dataset.mode = saved.mode
  music.quiet = next === 'pause'
  if (next === 'menu') music.level = 1
  layout()
}

function layout() {
  stage.resize()
  const panel = screen === 'menu' ? $('menu') : screen === 'results' ? $('results') : null
  const wide = innerWidth > 900
  document.body.style.setProperty('--keys', `${keyboard.height}px`)
  // Su schermi stretti il riquadro del livello sta in alto, sopra i bersagli.
  const card = $('goal').getBoundingClientRect()
  labels.top = card.height && card.top < innerHeight / 3 ? card.bottom + 8 : 72
  stage.setInset(
    panel && wide ? panel.getBoundingClientRect().right : 0,
    screen === 'play' || screen === 'pause' ? keyboard.height : 0,
  )
}

/** Scena di riposo, dietro al menu e ai risultati. */
function rest(newest: number | null = null) {
  stage.act.friends?.(passedSteps(), newest)
  stage.reset('menu')
}

function openMenu() {
  game = null
  labels.clear()
  rest()
  renderMenu()
  show('menu')
  chosenMode()?.focus({ preventScroll: true })
}

function start() {
  ;(document.activeElement as HTMLElement | null)?.blur()
  labels.clear()
  document.body.dataset.mode = saved.mode // la tastiera cambia misura
  const weak = weakKeys(saved.weak)
  let hint = 'Indici su F e J, dove senti le tacche.'

  if (saved.mode === 'velocita') {
    game = new SpeedTest(SPEED_WORDS, saved.minutes)
    hint = 'Il tempo parte al primo tasto. Dopo ogni parola premi la barra spaziatrice.'
  } else if (saved.mode === 'tastiera') {
    const { keys, fresh } = step()
    game = new Drill(keys, fresh, weak)
    keyboard.show(new Set(keys))
    if (step() !== STEPS[0]) hint = `Tasti nuovi: ${describe(step())}.`
  } else if (climbing()) {
    game = new Game(climb, { weak, level: firstLevel(saved.phase) })
    keyboard.show(new Set(PHASES[saved.phase].items.join('')))
  } else {
    const { items } = lesson()
    game = new Game(exercise(items, saved.difficulty), { weak, seconds: saved.length === 'minuto' ? 60 : undefined })
    keyboard.show(new Set(items.join('')))
  }
  labels.inRow = game instanceof Drill
  stage.reset('play')
  if (game instanceof Drill) stage.act.rescue?.(STEPS.indexOf(step()))
  hush()
  renderHud()
  show('play')
  if (game instanceof SpeedTest) text.show(game)
  if (game instanceof Game && game.goal) announce(`Livello ${game.level}`, [`${levelName(game)}.`, goalText(game.goal)])
  toast(hint, 4500)
}

function pause() {
  if (screen !== 'play') return
  $('quit').textContent =
    game instanceof Drill ? 'Interrompi la tappa' : game instanceof SpeedTest ? 'Interrompi il test' : 'Termina la partita'
  show('pause')
  $('resume').focus()
}

function resume() {
  ;(document.activeElement as HTMLElement | null)?.blur()
  show('play')
}

// --- Risultati ---

/** Solo una tappa può finire senza essere superata. */
const passed = (g: Game | Drill | SpeedTest) => !(g instanceof Drill) || starsFor(accuracy(g.stats)) > 0

/** Quello che cambia da un gioco all'altro nella schermata dei risultati. */
interface Outcome {
  title: string
  text: string
  rows: [name: string, value: string | number][]
  /** Pulsante principale: cosa dice e cosa fa. */
  again: [label: string, action: () => void]
  stars?: number
  repeat?: () => void
  /** Amico appena salvato. */
  friend?: number
  /** Classifica da mostrare, con il posto appena conquistato (-1 se nessuno). */
  board?: { list: Score[]; place: number; unit: string }
}

function finish(lost: boolean) {
  if (!game) return
  const { stats } = game
  const out =
    game instanceof Drill ? drillOutcome(game) : game instanceof SpeedTest ? speedOutcome(game) : gameOutcome(game, lost)
  save()

  $('results-title').textContent = out.title
  $('results-text').textContent = out.text
  $('results-stars').hidden = !out.stars
  if (out.stars) {
    $('results-stars').textContent = stars(out.stars)
    $('results-stars').setAttribute('aria-label', `${out.stars} stelline su 3`)
  }
  $('results-stats').replaceChildren(...out.rows.map(([name, value]) => {
    const row = el('div')
    row.append(el('dt', '', name), el('dd', '', String(value)))
    return row
  }))
  renderHard(stats)
  $('results-top').replaceChildren(...(out.board ? board(out.board.list, out.board.unit, out.board.place) : []))
  $('again').textContent = out.again[0]
  $('again').onclick = out.again[1]
  $('repeat').hidden = !out.repeat
  $('repeat').onclick = out.repeat ?? null
  $('earned-diploma').hidden = !(out.stars && pathDone())

  labels.clear()
  game = null
  if (!lost) rest(out.friend ?? null)
  show('results')
  $('again').focus()
}

function renderHard(stats: Stats) {
  const hard = hardestKeys(stats)
  $('results-hard').replaceChildren(
    ...(hard.length ? [el('span', '', 'Tasti da ripassare:')] : []),
    ...hard.map((k) => {
      const cap = el('span', 'cap', k)
      cap.style.setProperty('--finger', colorFor(k))
      return cap
    }),
  )
}

function board(list: Score[], unit: string, place = -1): HTMLElement[] {
  if (!list.length) return []
  const rows = el('ol')
  list.forEach((s, i) => {
    const row = el('li', i === place ? 'fresh' : '')
    row.append(el('b', '', `${s.value} ${unit}`), el('span', '', s.date))
    rows.append(row)
  })
  return [el('h3', '', 'I tuoi migliori'), rows]
}

const timing = (stats: Stats): Outcome['rows'] => [
  ['tasti al minuto', keysPerMinute(stats)],
  ['precisione', `${accuracy(stats)}%`],
]

function gameOutcome(g: Game, lost: boolean): Outcome {
  const out: Outcome = {
    title: lost ? copy().overTitle : 'Partita finita',
    text: lost ? copy().overText : 'Hai chiuso la partita quando volevi tu.',
    rows: [['punti', g.score], [copy().caught, g.caught], ...timing(g.stats)],
    again: ['Gioca ancora', start],
  }
  if (g.left !== null) {
    if (!g.over) return out // le sfide lasciate a metà non vanno in classifica
    const list = (saved.top[recordKey()] ??= [])
    const place = rank(list, g.score, today())
    return {
      ...out,
      title: 'Tempo!',
      text: place === 0 ? 'È il tuo miglior minuto di sempre.' : place > 0 ? 'Sei in classifica!' : 'Riprova: la classifica ti aspetta.',
      board: { list, place, unit: 'punti' },
    }
  }
  if (climbing()) return climbOutcome(g, out)
  if (g.score > (saved.best[recordKey()] ?? 0)) {
    saved.best[recordKey()] = g.score
    out.text += ' Ed è un nuovo record!'
  }
  return out
}

function climbOutcome(g: Game, out: Outcome): Outcome {
  const before = saved.climb
  // Conta il livello più alto della partita, anche se poi si è caduti più in basso.
  saved.climb = Math.max(before, g.top)
  const opened = phaseAt(saved.climb)
  const text = [
    `Hai raggiunto il livello ${g.top}` + (before && g.top > before ? ': è il tuo nuovo record!' : '.'),
    before > g.top && `Il tuo record è il livello ${before}.`,
    opened > phaseAt(before || 1) && `Ora puoi partire anche da “${PHASES[opened].title}”.`,
  ].filter(Boolean).join(' ')
  return { ...out, text, rows: [['punti', g.score], ['livello', g.top], ...timing(g.stats)] }
}

function speedOutcome(t: SpeedTest): Outcome {
  const out: Outcome = {
    title: 'Test interrotto',
    text: 'Per entrare in classifica bisogna arrivare in fondo.',
    rows: [
      ['parole al minuto', t.wordsPerMinute], ['parole giuste', t.rightWords],
      ['errori', t.stats.misses], ['precisione', `${accuracy(t.stats)}%`],
    ],
    again: ['Riprova il test', start],
  }
  if (!t.over) return out
  const list = (saved.top[recordKey()] ??= [])
  const place = rank(list, t.wordsPerMinute, today())
  return {
    ...out,
    title: 'Tempo scaduto!',
    text: place === 0 ? 'È il tuo risultato migliore.' : place > 0 ? 'Sei in classifica!' : 'Vai con calma: prima si impara a non sbagliare, poi si corre.',
    board: { list, place, unit: 'parole al minuto' },
  }
}

function drillOutcome(d: Drill): Outcome {
  const current = step()
  const index = STEPS.indexOf(current)
  // Se quell'amico sta giocando, sul ghiaccio c'era il pinguino.
  const rescued = hero() === index ? null : index
  const earned = d.over ? starsFor(accuracy(d.stats)) : 0
  const rows: Outcome['rows'] = [['tasti', `${d.caught} di ${DRILL_LENGTH}`], ...timing(d.stats)]
  if (!d.over) {
    return { title: 'Tappa interrotta', text: 'Puoi riprenderla quando vuoi, dall’inizio.', rows, again: ['Ricomincia la tappa', start] }
  }
  if (!earned) {
    return {
      title: 'Ci sei quasi!',
      text: `${heroName(rescued)} ti aspetta ancora: per il salvataggio serve almeno l’${DRILL_ACCURACY}% di precisione. Vai pure piano, conta usare il dito giusto.`,
      rows,
      again: ['Riprova la tappa', start],
    }
  }

  const isNew = !saved.stars[current.id]
  saved.stars[current.id] = Math.max(earned, saved.stars[current.id] ?? 0)
  const next = STEPS[index + 1]
  if (next) saved.step = next.id
  return {
    title: next ? 'Tappa superata!' : 'Percorso finito!',
    text: `${heroName(hero())} ha salvato ${heroName(rescued)}${isNew ? ', che ora è tra i tuoi personaggi' : ''}! ` + (next ? `Ora aggiungiamo ${describe(next)}.` : 'Ora sai dove stanno tutte le lettere.'),
    rows,
    stars: earned,
    friend: isNew ? index : undefined,
    again: next ? [`Avanti: ${next.fresh.map(nameOf).join(' e ')}`, start] : ['Gioca a Pinguino', () => {
      saved.lesson = 'tutte'
      setMode('pinguino')
      save()
      start()
    }],
    repeat: () => {
      saved.step = current.id
      save()
      start()
    },
  }
}

// --- Attestato ---

function openDiploma() {
  $<HTMLInputElement>('diploma-name').value = saved.name
  $('diploma-stars').textContent = `${starCount()} stelline su ${STEPS.length * 3}`
  $('diploma-date').textContent = today()
  show('diploma')
  $('diploma-name').focus()
}
$('open-diploma').addEventListener('click', openDiploma)
$('earned-diploma').addEventListener('click', openDiploma)
$('diploma-name').addEventListener('input', () => {
  saved.name = $<HTMLInputElement>('diploma-name').value
  save()
})
$('print').addEventListener('click', () => print())
$('close-diploma').addEventListener('click', openMenu)

// --- Menu ---

/** Chi si può scegliere: il pinguino e gli amici già salvati. */
const cast = (): Who[] => [null, ...passedSteps()]
function hero(): Who {
  const at = STEPS.findIndex((s) => s.id === saved.hero)
  return at >= 0 && saved.stars[saved.hero] ? at : null
}
const identity = (who: Who) => (who === null ? PENGUIN : FRIENDS[who])
const heroName = (who: Who) => identity(who).name

function changeHero(by: number) {
  const list = cast()
  const who = list[(list.indexOf(hero()) + by + list.length) % list.length]
  saved.hero = who === null ? 'pinguino' : STEPS[who].id
  save()
  stage.setHero(who)
  rest()
  renderHero()
}
function renderHero() {
  const total = cast().length
  $('who').classList.toggle('alone', total === 1)
  const { name, species } = identity(hero())
  $('hero-name').textContent = name.split(' ')[0]
  $('hero-species').textContent = `Specie: ${species}`
  $('hero-info').textContent = total === 1
    ? 'Salva gli amici in Tastiera per giocare con loro'
    : `${total} personaggi su ${FRIENDS.length + 1}`
}
$('who-back').addEventListener('click', () => changeHero(-1))
$('who-next').addEventListener('click', () => changeHero(1))
$('hero').addEventListener('click', () => changeHero(1))

function setMode(mode: Mode) {
  if (mode === saved.mode) return
  saved.mode = mode
  document.body.dataset.mode = mode
  stage.setMode(mode)
  music.song = songFor(mode)
  rest()
}

function renderSteps() {
  for (const old of $('steps').querySelectorAll('label')) old.remove()
  for (const s of STEPS) {
    const label = el('label')
    const input = el('input')
    Object.assign(input, { type: 'radio', name: 'step', value: s.id, checked: s === step() })
    const pair = el('span')
    for (const key of s.fresh) {
      const cap = el('i', '', key.toUpperCase())
      cap.style.setProperty('--finger', colorFor(key))
      pair.append(cap)
    }
    const earned = saved.stars[s.id] ?? 0
    if (earned) label.dataset.stars = '★'.repeat(earned)
    input.setAttribute('aria-label', `${describe(s)}${earned ? `, superata, stelline: ${earned} su 3` : ''}`)
    label.append(input, pair)
    $(`row-${s.row}`).append(label)
  }
  describeStep()
  $('collected').textContent = starCount()
    ? `Stelline ${starCount()} su ${STEPS.length * 3}, amici salvati ${passedSteps().length} su ${STEPS.length}.`
    : 'In fondo a ogni tappa c’è un amico da salvare.'
  $('open-diploma').hidden = !pathDone()
}

function describeStep() {
  $('step-info').textContent = `${describe(step())}${step() === STEPS[0] ? '' : ', più i tasti già visti'}.`
}

function renderClimb() {
  const open = phaseAt(saved.climb || 1)
  $('climb-info').textContent = saved.climb
    ? `Il livello più alto che hai raggiunto è il ${saved.climb}.`
    : 'Si parte piano e diventa sempre più difficile. Fin dove arrivi?'
  $('phases').querySelectorAll('label').forEach((l) => l.remove())
  $('phases').append(...PHASES.map(({ title }, i) => {
    const label = el('label')
    const input = el('input')
    const locked = i > open
    Object.assign(input, { type: 'radio', name: 'phase', value: String(i), checked: i === saved.phase, disabled: locked })
    input.setAttribute('aria-label', `${title}, dal livello ${firstLevel(i)}${locked ? ', da sbloccare' : ''}`)
    const text = el('span')
    text.append(el('b', '', title), el('small', '', `dal livello ${firstLevel(i)}`))
    if (locked) text.append(icon('lucchetto'))
    label.append(input, text)
    return label
  }))
}

function renderMenu() {
  document.body.dataset.length = saved.length
  renderClimb()
  $('mode-info').textContent = MODE_INFO[saved.mode]
  renderHero()
  renderSteps()
  for (const [box, single] of [['letters', true], ['words', false]] as const) {
    const root = $(box)
    root.querySelectorAll('label').forEach((l) => l.remove())
    for (const l of LESSONS.filter((x) => (x.items[0].length === 1) === single)) {
      const label = el('label')
      const input = el('input')
      Object.assign(input, { type: 'radio', name: 'lesson', value: l.id })
      const text = el('span')
      const key = recordKey(l.id)
      const best = saved.length === 'minuto' ? saved.top[key]?.[0]?.value : saved.best[key]
      const title = el('b', '', l.title)
      if (best) title.append(el('em', '', `★ ${best}`))
      const sample = el('small')
      sample.setAttribute('aria-hidden', 'true')
      sample.append(...[...l.sample].map((c) => {
        const cap = el('i', '', c)
        cap.style.setProperty('--finger', colorFor(c))
        return cap
      }))
      text.append(title, sample)
      input.setAttribute('aria-label', `${l.title}${best ? `, record ${best} punti` : ''}`)
      label.append(input, text)
      root.append(label)
    }
  }
  const list = saved.mode === 'velocita' ? (saved.top[recordKey()] ?? []) : []
  $('speed-top').replaceChildren(...board(list, 'parole al minuto'))
  for (const name of ['mode', 'lesson', 'difficulty', 'length', 'minutes'] as const) {
    const input = form.querySelector<HTMLInputElement>(`[name=${name}][value="${saved[name]}"]`)
    if (input) input.checked = true
  }
}

for (const input of form.querySelectorAll<HTMLInputElement>('input[type=radio]')) {
  if (isIcon(input.value)) input.nextElementSibling!.prepend(icon(input.value))
}

form.addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement
  const data = new FormData(form)
  setMode(data.get('mode') as Mode)
  saved.step = String(data.get('step'))
  saved.lesson = String(data.get('lesson'))
  saved.difficulty = data.get('difficulty') as Difficulty
  saved.length = data.get('length') as Saved['length']
  saved.minutes = Number(data.get('minutes'))
  saved.phase = Number(data.get('phase'))
  save()
  if (input.name === 'step') describeStep()
  else if (input.name !== 'lesson' && input.name !== 'phase') {
    renderMenu()
    form.querySelector<HTMLInputElement>(`[name=${input.name}]:checked`)?.focus()
  }
})
form.addEventListener('submit', (e) => {
  e.preventDefault()
  start()
})

// --- Partita ---

/** Che cosa si scrive in questo livello. */
const levelName = (g: Game) =>
  climbing() ? PHASES[phaseAt(g.level)].title : `${lesson().title}, ${DIFFICULTY_NAMES[saved.difficulty].toLowerCase()}`

function renderHud() {
  if (!game) return
  $('goal').hidden = !(game instanceof Game)
  if (game instanceof Drill) {
    $('score').textContent = `${game.caught} di ${DRILL_LENGTH}`
    $('combo').textContent = game.combo >= 3 ? `${game.combo} di fila` : ''
    $('level').textContent = `Tappa ${STEPS.indexOf(step()) + 1}`
  } else {
    $('level').textContent = ''
    if (game instanceof Game) {
      music.level = game.level
      renderLevel(game)
    }
  }
  renderClocks()
}

/** Scalata: i tasti che servono a questo livello. */
function showPhaseKeys(level: number) {
  keyboard.show(new Set(PHASES[phaseAt(level)].items.join('')))
  layout() // la riga dei numeri compare solo quando serve
}

function renderLevel(g: Game) {
  const { caught } = g.wave
  put('goal-level', `Livello ${g.level}`)
  put('goal-name', levelName(g))
  put('goal-left', `${copy().toGo(CATCHES_PER_LEVEL - caught)} al livello ${g.level + 1}`)
  put('goal-comeback', g.comeback === null ? '' : comebackText(g.comeback))
  if ($('goal-comeback').hidden !== (g.comeback === null)) {
    $('goal-comeback').hidden = g.comeback === null
    layout() // su schermi stretti il riquadro sta sopra i bersagli e cambia altezza
  }
  if ($('goal-pips').dataset.caught !== String(caught)) {
    $('goal-pips').dataset.caught = String(caught)
    $('goal-pips').replaceChildren(...Array.from({ length: CATCHES_PER_LEVEL }, (_, i) => el('i', i < caught ? 'on' : '')))
  }
}

/** Precisione e velocità del livello in corso, accanto a quelle che servono per passarlo. */
function renderNeeds(g: Game) {
  $('goal-needs').hidden = !g.goal
  if (!g.goal) return
  const need = (id: string, now: number, least: number, unit: string, known: boolean) => {
    const row = $(id)
    const [value, small] = [row.querySelector('b')!, row.querySelector('small')!]
    const shown = known ? `${now}${unit}` : '–'
    if (value.textContent !== shown) value.textContent = shown
    if (small.textContent !== `serve ${least}${unit}`) small.textContent = `serve ${least}${unit}`
    row.classList.toggle('ok', known && now >= least)
    row.classList.toggle('low', known && now < least)
  }
  const { hits, misses } = g.wave
  need('need-accuracy', accuracy(g.wave), g.goal.accuracy, '%', hits + misses > 0)
  // Con un tasto o due la media salta troppo.
  need('need-speed', keysPerMinute(g.wave), g.goal.speed, '', hits > 2)
}

/** I numeri che cambiano da soli con il passare del tempo. */
function renderClocks() {
  let power = ''
  if (game instanceof SpeedTest) {
    put('score', clock(game.left))
    // Nei primi secondi la media salta troppo per dire qualcosa.
    put('combo', game.stats.seconds > 4 ? `${game.wordsPerMinute} parole al minuto` : '')
  } else if (game instanceof Game) {
    renderNeeds(game)
    const streak = game.combo >= 3 ? `${game.combo} di fila` : ''
    // Nella sfida di un minuto in grande c'è il tempo, e i punti stanno accanto.
    put('score', game.left === null ? String(game.score) : clock(game.left))
    put('combo', game.left === null ? streak : [`${game.score} punti`, streak].filter(Boolean).join(', '))
    power = [
      game.slow > 0 && `Tempo lento ${Math.ceil(game.slow)}`,
      game.double > 0 && `Punti doppi ${Math.ceil(game.double)}`,
    ].filter(Boolean).join('   ')
  }
  put('power', power)
}
function put(id: string, value: string) {
  if ($(id).textContent !== value) $(id).textContent = value
}

function react(events: GameEvent[]) {
  if (!game || events.length === 0) return
  for (const e of events) {
    switch (e.type) {
      case 'spawn':
        hush()
        stage.act.spawn(e.flyer)
        break
      case 'hit':
        stage.act.hit(e.flyer)
        // Nelle tappe le note salgono finché non si sbaglia.
        sfx.letter(game instanceof Drill ? (game.combo - 1) % 8 : e.flyer.typed - 1)
        learn(saved.weak, e.char, true)
        break
      case 'miss':
        sfx.wrong()
        if (e.flyer) labels.wrong(e.flyer)
        if (e.expected) learn(saved.weak, e.expected, false)
        break
      case 'stroke':
        sfx.key()
        if (e.char !== ' ') learn(saved.weak, e.char, true)
        break
      case 'catch':
        stage.act.catch(e.flyer)
        break
      case 'land':
        stage.act.land(e.flyer)
        stage.shake()
        sfx.crack()
        if (game instanceof Game && game.left !== null) {
          // Nella sfida a tempo il danno si ripara da solo.
          setTimeout(() => screen === 'play' && stage.act.regrow(), 4000)
        } else if (e.lives > 0) toast(copy().lost(e.lives))
        break
      case 'level':
        sfx.level()
        if (e.lifeRegained) stage.act.regrow()
        if (game instanceof Game && game.goal) {
          let news = 'Ora si va più veloci.'
          if (climbing() && phaseAt(e.level) !== phaseAt(e.level - 1)) {
            news = PHASES[phaseAt(e.level)].news
            showPhaseKeys(e.level)
          }
          if (e.recovered) news = `Rimonta riuscita! ${news}`
          announce(`Livello ${e.level}`, [e.lifeRegained ? `${news} ${copy().level}` : news, goalText(game.goal)])
        } else toast(`Livello ${e.level}! Ora si va più veloci.`)
        break
      case 'retry':
        sfx.retry()
        announce(`Ancora livello ${e.level}`, missedText(e.accuracy, e.speed, e.goal), true)
        break
      case 'fall':
        $('toast').classList.remove('on') // "ne resta uno solo" non vale più
        stage.act.fall?.(e.lives)
        sfx.fall()
        if (saved.mode === 'pinguino') sfx.splash(0.85) // quando tocca l'acqua
        showPhaseKeys(e.level)
        if (game instanceof Game && game.goal) {
          announce(`Giù al livello ${e.level}`, [
            copy().fall(e.lives), `${comebackText(e.from)} prima di finire di nuovo le vite.`, goalText(game.goal),
          ], true)
        }
        break
      case 'bonus':
        sfx.bonus()
        if (e.bonus === 'vita') stage.act.regrow()
        toast(e.bonus === 'vita' ? copy().life : BONUS_TEXT[e.bonus], 2600)
        break
      case 'goal':
        labels.clear()
        // A tempo scaduto pinguino e razzo salutano; altrove c'è una festa, se la tappa è superata.
        if (game instanceof Game) stage.reset('menu')
        else {
          stage.act.finale(passed(game))
          stage.setShot('end')
        }
        if (passed(game)) sfx.level()
        show('ending')
        setTimeout(() => screen === 'ending' && finish(false), game instanceof Drill ? 3200 : 2200)
        break
      case 'over':
        labels.clear()
        stage.act.finale()
        stage.setShot('end')
        sfx.splash()
        show('ending')
        setTimeout(() => screen === 'ending' && finish(true), 2300)
        break
    }
  }
  renderHud()
}

function type(char: string) {
  if (screen !== 'play' || !game) return
  keyboard.press(char)
  react(game.type(char))
  if (game instanceof SpeedTest) text.update()
}

stage.onFinish = () => (saved.mode === 'razzo' ? sfx.boom() : sfx.gulp())
keyboard.onKey = type

// Di solito il browser tiene muto l'audio fino al primo gesto. Si prova comunque subito;
// se non è permesso, il pulsante dice "Avvia musica" e il primo clic o tasto la fa partire.
const audio = wake()
music.start(audio)
audio.addEventListener('statechange', renderToggles)
/** L'audio era ancora bloccato quando è iniziato l'ultimo clic o tasto? */
let wasBlocked = true
for (const gesture of ['pointerdown', 'keydown'] as const) {
  addEventListener(gesture, () => {
    wasBlocked = audio.state !== 'running'
    wake()
  }, { capture: true })
}
// Safari e gli schermi touch sbloccano l'audio solo a gesto concluso.
for (const gesture of ['pointerup', 'click'] as const) addEventListener(gesture, wake, { capture: true })

/** Fuori dalla partita: frecce per scegliere, Invio per andare avanti anche se nessun pulsante è attivo. */
function steer(e: KeyboardEvent, at: 'menu' | 'pause' | 'results' | 'diploma') {
  const active = document.activeElement
  const main = at === 'menu' ? chosenMode() : $<HTMLButtonElement>({ pause: 'resume', results: 'again', diploma: 'print' }[at])
  if (isArrow(e.key)) {
    const sideways = e.key === 'ArrowLeft' || e.key === 'ArrowRight'
    if (active === $('diploma-name') && sideways) return
    e.preventDefault()
    const panel = $({ menu: 'setup', pause: 'paused', results: 'results', diploma: 'diploma' }[at])
    // Sul personaggio, le frecce di lato passano subito a quello dopo.
    if (active === $('hero') && sideways) return changeHero(e.key === 'ArrowLeft' ? -1 : 1)
    moveFocus(e.key, at === 'diploma' ? [panel] : [$('hud'), panel, $('who')], main)
  } else if (e.key === 'Enter') {
    // Tenendo premuto Invio non si saltano le schermate.
    if (e.repeat) return e.preventDefault()
    if ((active instanceof HTMLButtonElement && active !== $('hero')) || active instanceof HTMLAnchorElement) return
    e.preventDefault()
    if (at === 'menu') start()
    else if (active === $('diploma-name')) main?.focus()
    else main?.click()
  }
}

addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (screen === 'play') pause()
    else if (screen === 'pause') resume()
    else if (screen === 'results' || screen === 'diploma') openMenu()
    return
  }
  if (screen !== 'play' && screen !== 'ending' && !e.ctrlKey && !e.metaKey && !e.altKey) return steer(e, screen)
  if (screen !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === 'Backspace') {
    e.preventDefault()
    game?.release()
    if (game instanceof SpeedTest) text.update()
  } else if (e.key.length === 1) {
    e.preventDefault()
    if (!e.repeat && (e.key !== ' ' || game instanceof SpeedTest)) type(e.key)
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
  setAsleep(document.hidden)
})
addEventListener('resize', () => {
  layout()
  stale = true
  text.scroll()
})
addEventListener('pointermove', (e) => {
  stage.act.pointer((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
})

// --- Pulsanti ---

function renderToggles() {
  $('toggle-sound').setAttribute('aria-pressed', String(!saved.muted))
  const waiting = saved.music && audio.state !== 'running'
  $('toggle-music').textContent = waiting ? 'Avvia musica' : 'Musica'
  $('toggle-music').classList.toggle('waiting', waiting)
  if (waiting) $('toggle-music').removeAttribute('aria-pressed')
  else $('toggle-music').setAttribute('aria-pressed', String(saved.music))
  $('toggle-keys').setAttribute('aria-pressed', String(saved.keys))
  document.body.classList.toggle('no-keys', !saved.keys)
  setMuted(saved.muted)
  music.enabled = saved.music
}
const onTool = (id: string, action: () => void) =>
  $(id).addEventListener('click', () => {
    if (screen === 'play') $(id).blur() // così Invio e Spazio non lo ripremono mentre si scrive
    action()
    save()
    renderToggles()
    layout()
  })
onTool('toggle-sound', () => (saved.muted = !saved.muted))
onTool('toggle-music', () => {
  // Se la musica era solo in attesa, questo clic la avvia: non deve spegnerla.
  if (!(saved.music && wasBlocked)) saved.music = !saved.music
})
onTool('toggle-keys', () => (saved.keys = !saved.keys))
$('pause').addEventListener('click', pause)
$('resume').addEventListener('click', resume)
$('quit').addEventListener('click', () => finish(false))
$('back').addEventListener('click', openMenu)

// --- Via ---

let last = performance.now()
/** Millisecondi minimi fra due disegni. Gli schermi a 120 Hz scendono a 60, quelli fino a 100 Hz restano come sono;
 * in pausa bastano 30 fotogrammi al secondo. */
const pace = () => (screen === 'pause' ? 30 : 10)
/** Il canvas è stato svuotato: il prossimo fotogramma non si può saltare. */
let stale = false
function frame(now: number) {
  requestAnimationFrame(frame)
  if (!stale && now - last < pace()) return
  stale = false
  const dt = Math.min((now - last) / 1000, 0.05)
  last = now
  if (screen === 'play' && game) {
    react(game.update(dt))
    renderClocks()
    if (game instanceof SpeedTest) stage.act.pace?.(game.flow)
  }
  const playing = (screen === 'play' || screen === 'pause') && game
  stage.update(dt, playing ? playing.urgent : null)
  if (playing) {
    labels.update(playing.flyers, playing.target, stage)
    keyboard.next(playing.nextKey)
    keyboard.update(dt)
  }
}

stage.setHero(hero())
renderToggles()
openMenu()
requestAnimationFrame(frame)
void document.fonts.ready.then(layout)

// Comodo per provare il gioco dalla console durante lo sviluppo.
if (import.meta.env.DEV) Object.assign(window, { gabry: { get game() { return game }, stage, type } })
