import '@fontsource/bagel-fat-one/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-400.css'
import '@fontsource/atkinson-hyperlegible/latin-700.css'
import './style.css'
import { setAsleep, setMuted, sfx, wake } from './audio.ts'
import { Game, accuracy, hardestKeys, keysPerMinute, type Difficulty, type GameEvent } from './game.ts'
import { colorFor } from './keyboard.ts'
import { LESSONS } from './lessons.ts'
import { Music } from './music.ts'
import { Stage, type Mode } from './scene/stage.ts'
import { $, Keyboard, Labels, el, toast } from './ui.ts'

type Screen = 'menu' | 'play' | 'pause' | 'ending' | 'results'

const COPY = {
  pinguino: {
    lost: (n: number) => (n === 1 ? 'Resta un solo pezzo di ghiaccio!' : `Si è staccato un pezzo di ghiaccio: ne restano ${n}.`),
    level: 'Un pezzo di ghiaccio è tornato a galla.',
    overTitle: 'Splash!',
    overText: 'Il ghiaccio è finito e il pinguino si è tuffato. L’acqua è fantastica.',
    caught: 'pesci presi',
  },
  razzo: {
    lost: (n: number) => (n === 1 ? 'Resta un solo scudo!' : `Uno scudo è saltato: ne restano ${n}.`),
    level: 'Uno scudo si è riacceso.',
    overTitle: 'Si rientra!',
    overText: 'Gli scudi sono finiti e il razzo torna alla base. L’astronauta sta benone.',
    caught: 'meteoriti colpiti',
  },
} satisfies Record<Mode, unknown>

const DIFFICULTY_NAMES: Record<Difficulty, string> = {
  facilissimo: 'Facilissimo', facile: 'Facile', medio: 'Medio', difficile: 'Difficile',
}

// --- Preferenze e record, salvati nel browser ---

interface Saved { mode: Mode; lesson: string; difficulty: Difficulty; muted: boolean; music: boolean; keys: boolean; best: Record<string, number> }
const STORE = 'gabrytyping'
const saved: Saved = { mode: 'pinguino', lesson: 'casa', difficulty: 'facile', muted: false, music: true, keys: true, best: {} }
try {
  // Prima la difficoltà si chiamava "pace": i record già fatti restano validi.
  const text = (localStorage.getItem(STORE) ?? '{}')
    .replaceAll('"pace":', '"difficulty":')
    .replace(/\bcalmo\b/g, 'facile')
    .replace(/\bnormale\b/g, 'medio')
    .replace(/\bveloce\b/g, 'difficile')
  Object.assign(saved, JSON.parse(text))
} catch { /* dati illeggibili: si riparte dai valori iniziali */ }
function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify(saved))
  } catch { /* navigazione privata: si gioca lo stesso */ }
}

const stage = new Stage($<HTMLCanvasElement>('scene'), saved.mode)
const labels = new Labels()
const keyboard = new Keyboard()
const music = new Music(saved.mode)
const form = $<HTMLFormElement>('setup')
let screen: Screen = 'menu'
let game: Game | null = null

const lesson = () => LESSONS.find((l) => l.id === saved.lesson) ?? LESSONS[0]

// --- Schermate ---

function show(next: Screen) {
  screen = next
  document.body.dataset.screen = next
  music.quiet = next === 'pause'
  if (next === 'menu') music.level = 1
  layout()
}

function layout() {
  stage.resize()
  const panel = screen === 'menu' ? $('menu') : screen === 'results' ? $('results') : null
  const wide = innerWidth > 900
  document.body.style.setProperty('--keys', `${keyboard.height}px`)
  stage.setInset(
    panel && wide ? panel.getBoundingClientRect().right : 0,
    screen === 'play' || screen === 'pause' ? keyboard.height : 0,
  )
}

function openMenu() {
  game = null
  labels.clear()
  stage.reset('menu')
  renderMenu()
  show('menu')
}

function start() {
  ;(document.activeElement as HTMLElement | null)?.blur()
  const { items } = lesson()
  game = new Game(items, saved.difficulty)
  labels.clear()
  keyboard.show(new Set(items.join('')))
  stage.reset('play')
  renderHud()
  show('play')
  toast('Indici su F e J, dove senti le tacche.', 4500)
}

function pause() {
  if (screen !== 'play') return
  show('pause')
  $('resume').focus()
}

function resume() {
  ;(document.activeElement as HTMLElement | null)?.blur()
  show('play')
}

function finish(lost: boolean) {
  if (!game) return
  const g = game
  const copy = COPY[saved.mode]
  const key = `${saved.mode}/${saved.lesson}/${saved.difficulty}`
  const record = g.score > (saved.best[key] ?? 0)
  if (record) {
    saved.best[key] = g.score
    save()
  }
  $('results-title').textContent = lost ? copy.overTitle : 'Partita finita'
  $('results-text').textContent =
    (lost ? copy.overText : 'Hai chiuso la partita quando volevi tu.') + (record ? ' Ed è un nuovo record!' : '')
  $('results-stats').replaceChildren(
    ...[
      ['punti', g.score],
      [copy.caught, g.caught],
      ['tasti al minuto', keysPerMinute(g.stats)],
      ['precisione', `${accuracy(g.stats)}%`],
    ].map(([name, value]) => {
      const row = el('div')
      row.append(el('dt', '', String(name)), el('dd', '', String(value)))
      return row
    }),
  )
  const hard = hardestKeys(g.stats)
  $('results-hard').replaceChildren(
    ...(hard.length ? [el('span', '', 'Tasti da ripassare:')] : []),
    ...hard.map((k) => {
      const cap = el('span', 'cap', k)
      cap.style.setProperty('--finger', colorFor(k))
      return cap
    }),
  )
  labels.clear()
  game = null
  if (!lost) stage.reset('menu')
  show('results')
  $('again').focus()
}

// --- Menu ---

function renderMenu() {
  for (const [box, single] of [['letters', true], ['words', false]] as const) {
    const root = $(box)
    root.querySelectorAll('label').forEach((l) => l.remove())
    for (const l of LESSONS.filter((x) => (x.items[0].length === 1) === single)) {
      const label = el('label')
      const input = el('input')
      Object.assign(input, { type: 'radio', name: 'lesson', value: l.id })
      const text = el('span')
      const best = saved.best[`${saved.mode}/${l.id}/${saved.difficulty}`]
      text.append(el('b', '', l.title), el('small', '', best ? `Record: ${best} punti` : l.hint))
      label.append(input, text)
      root.append(label)
    }
  }
  for (const name of ['mode', 'lesson', 'difficulty'] as const) {
    const input = form.querySelector<HTMLInputElement>(`[name=${name}][value=${saved[name]}]`)
    if (input) input.checked = true
  }
}

form.addEventListener('change', (e) => {
  const input = e.target as HTMLInputElement
  const data = new FormData(form)
  const mode = data.get('mode') as Mode
  if (mode !== saved.mode) {
    stage.setMode(mode)
    music.song = mode
    stage.reset('menu')
  }
  saved.mode = mode
  saved.lesson = String(data.get('lesson'))
  saved.difficulty = data.get('difficulty') as Difficulty
  save()
  if (input.name !== 'lesson') {
    renderMenu()
    form.querySelector<HTMLInputElement>(`[name=${input.name}]:checked`)?.focus()
  }
})
form.addEventListener('submit', (e) => {
  e.preventDefault()
  start()
})

// --- Partita ---

function renderHud() {
  if (!game) return
  $('score').textContent = String(game.score)
  $('combo').textContent = game.combo >= 3 ? `${game.combo} di fila` : ''
  $('level').replaceChildren(el('span', '', `${DIFFICULTY_NAMES[saved.difficulty]}, `), `livello ${game.level}`)
  music.level = game.level
}

function react(events: GameEvent[]) {
  if (!game || events.length === 0) return
  const copy = COPY[saved.mode]
  for (const e of events) {
    switch (e.type) {
      case 'spawn':
        stage.act.spawn(e.flyer)
        break
      case 'hit':
        stage.act.hit(e.flyer)
        sfx.letter(e.flyer.typed - 1)
        break
      case 'miss':
        sfx.wrong()
        if (e.flyer) labels.wrong(e.flyer)
        break
      case 'catch':
        stage.act.catch(e.flyer)
        break
      case 'land':
        stage.act.land(e.flyer)
        stage.shake()
        sfx.crack()
        if (e.lives > 0) toast(copy.lost(e.lives))
        break
      case 'level':
        sfx.level()
        if (e.lifeRegained) stage.act.regrow()
        toast(`Livello ${e.level}! ${e.lifeRegained ? copy.level : 'Ora si va più veloci.'}`)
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

addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (screen === 'play') pause()
    else if (screen === 'pause') resume()
    return
  }
  if (screen === 'menu' && e.key === 'Enter' && document.activeElement === document.body) return start()
  if (screen !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === 'Backspace') {
    e.preventDefault()
    game?.release()
  } else if (e.key.length === 1) {
    e.preventDefault()
    if (!e.repeat && e.key !== ' ') type(e.key)
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
  setAsleep(document.hidden)
})
addEventListener('resize', layout)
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
    $(id).blur() // così Invio e Spazio non lo ripremono mentre si scrive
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
$('again').addEventListener('click', start)
$('back').addEventListener('click', openMenu)

// --- Via ---

let last = performance.now()
function frame(now: number) {
  const dt = Math.min((now - last) / 1000, 0.05)
  last = now
  if (screen === 'play' && game) react(game.update(dt))
  const playing = (screen === 'play' || screen === 'pause') && game
  stage.update(dt, playing ? playing.urgent : null)
  if (playing) {
    labels.update(playing.flyers, playing.target, stage)
    keyboard.next(playing.nextKey)
    keyboard.update(dt)
  }
  requestAnimationFrame(frame)
}

renderToggles()
openMenu()
requestAnimationFrame(frame)
void document.fonts.ready.then(layout)

// Comodo per provare il gioco dalla console durante lo sviluppo.
if (import.meta.env.DEV) Object.assign(window, { gabry: { get game() { return game }, stage, type } })
