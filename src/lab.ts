import { fromEvent, map, merge, Subject, Subscription } from 'rxjs'
import { player, atElapsed, type Command, type Tick } from './player.js'
import { experiments } from './experiments.js'
import { start, svgOf, type Cue } from './picture.js'

const element = <T extends Element>(id: string) => document.querySelector<T>('#' + id)!
const tabs = element<HTMLElement>('tabs')
const play = element<HTMLButtonElement>('play')
const step = element<HTMLButtonElement>('step')
const reset = element<HTMLButtonElement>('reset')
const speed = element<HTMLSelectElement>('speed')
const seek = element<HTMLInputElement>('scrub')
const stage = element<SVGGElement>('drawing')
const video = element<HTMLAnchorElement>('video')
const two = (n: number) => String(n).padStart(2, '0')
const timecode = (s: number) => Math.floor(s/60) + ':' + two(s % 60)
const fragments = ['#replacement', '#reversal', '#magic-move', '#recursion', '#evaluation']
const fromLocation = () => Math.max(0, fragments.indexOf(window.location.hash))
const nav = experiments.map(({title},i) => {
  const button = document.createElement('button')
  button.innerHTML = `<span>${two(i + 1)}</span>${title}`
  tabs.append(button)
  return button
})

const commands$ = new Subject<Command>()
const ticks$ = player(commands$)
const lifetime = new Subscription()
let lesson = experiments[0]
let current: Tick = { ...start, running: false }
let mode: Command['mode'] = 'stop'
const sum = (xs: readonly number[]) => xs.reduce((a,b) => a+b, 0)
const issue = (action: Command['mode'], cue: Cue) => {
  mode = action
  commands$.next({ mode, cue, speed: Number(speed.value), extents: lesson.scene.extents })
}
const finished = () => current.n === 1 && current.epoch === lesson.stages.length-1
const resume = (): Cue => finished() ? start :
  current.n === 1 ? { epoch: current.epoch+1, n: 0 } : current

function select(i: number) {
  lesson = experiments[i]
  document.title = lesson.title + ' · RxJS Animation Lab'
  nav.forEach((b,j) => b.setAttribute('aria-pressed', String(i === j)))
  element('count').textContent = 'Experiment ' + two(i + 1) + ' / ' + two(nav.length)
  element('question').textContent = lesson.question
  element('explain').textContent = lesson.explanation
  element('desc').textContent = lesson.question + ' ' + lesson.explanation
  element('code').textContent = lesson.code
  video.href = 'https://www.youtube.com/watch?v=TyJv8ewUVvM&t=' + lesson.seconds + 's'
  video.textContent = 'Watch the talk at ' + timecode(lesson.seconds) + ' ↗'
  issue('stop', lesson.initial ?? start)
}

// One subscription renders the complete picture. A second observes the same tick for controls.
lifetime.add(ticks$.pipe(map(cue => lesson.scene.at(cue))).subscribe(frame => {
  stage.innerHTML = svgOf(frame)
}))
lifetime.add(ticks$.subscribe(tick => {
  current = tick
  const { epoch, n, running } = tick
  const { extents } = lesson.scene
  const ms = sum(extents.slice(0, epoch)) + n * extents[epoch]
  const total = sum(extents)
  seek.value = String(Math.round(ms / total * 10000))
  element('cue').textContent = `Epoch ${epoch+1}/${extents.length} · ${lesson.stages[epoch]}`
  element('elapsed').textContent = `${(ms/1000).toFixed(2)} / ${(total/1000).toFixed(2)} s`
  play.textContent = running ? 'Ⅱ  Pause' : finished() ? '↻  Replay' : '▶  Play'
}))
const events$ = merge(
  ...nav.map((button,i) => fromEvent(button, 'click').pipe(map(() => () => {
    select(i)
    if (window.location.hash !== fragments[i]) window.location.hash = fragments[i]
  }))),
  fromEvent(window, 'hashchange').pipe(map(() => () => {
    const i = fromLocation()
    if (experiments[i] !== lesson) select(i)
  })),
  fromEvent(play,'click').pipe(map(() => () =>
    current.running ? issue('stop',current) : issue('play',resume()))),
  fromEvent(step,'click').pipe(map(() => () => issue('step',resume()))),
  fromEvent(reset,'click').pipe(map(() => () => issue('stop',start))),
  fromEvent(speed,'change').pipe(map(() => () => {
    if (current.running) issue(mode,current)
  })),
  fromEvent(seek,'input').pipe(map(() => () => {
    const extents = lesson.scene.extents
    const ms = sum(extents) * Number(seek.value) / 10000
    issue('stop', atElapsed({cue:start, extents, speed:1, mode:'play'}, ms))
  }))
)
lifetime.add(events$.subscribe(run => run()))
lifetime.add(fromEvent<PageTransitionEvent>(window,'pagehide').subscribe(e => {
  if (e.persisted) issue('stop',current)
  else lifetime.unsubscribe()
}))
select(fromLocation())
