import test from 'node:test'
import assert from 'node:assert/strict'
import { Subject, finalize, of } from 'rxjs'
import { atElapsed, player } from '../build/player.js'

const play = {
  cue: { epoch: 0, n: 0.25 },
  extents: [2000, 500, 1000], speed: 2, mode: 'play'
}
const tick = (epoch, n, running = true) => ({ epoch, n, running })

test('a cue plus elapsed time determines the frame, even after a skipped epoch', () => {
  assert.deepEqual(atElapsed(play, 0), tick(0, 0.25))
  assert.deepEqual(atElapsed(play, 250), tick(0, 0.5))
  assert.deepEqual(atElapsed(play, 750), tick(1, 0))
  assert.deepEqual(atElapsed(play, 1250), tick(2, 0.5))
  assert.deepEqual(atElapsed(play, 1500), tick(2, 1, false))
})

test('one press finishes its epoch exactly once and waits for another command', () => {
  const commands = new Subject()
  const ticks = []
  const subscription = player(commands, () => of(0, 250, 900, 1500)).subscribe(t => ticks.push(t))
  commands.next({ ...play, mode: 'step' })
  assert.deepEqual(ticks, [tick(0, 0.25), tick(0, 0.5), tick(0, 1, false)])
  assert.equal(subscription.closed, false)
  commands.next({ ...play, cue: { epoch: 2, n: 0.5 } })
  assert.deepEqual(ticks.slice(3), [tick(2, 0.5), tick(2, 1, false)])
  subscription.unsubscribe()
})

test('overshoot produces a single final frame and closes the clock immediately', () => {
  const frames = new Subject()
  const ticks = []
  let closed = false
  const subscription = player(of(play), () => frames.pipe(finalize(() => { closed = true })))
    .subscribe(t => ticks.push(t))
  assert.deepEqual(ticks, [tick(0, 0.25)])
  frames.next(2400)
  assert.ok(closed && subscription.closed)
  frames.next(2600)
  assert.deepEqual(ticks, [tick(0, 0.25), tick(2, 1, false)])
})

test('seek and pause disconnect the old clock and never fabricate its destination', () => {
  const commands = new Subject()
  const clocks = []
  const closed = []
  const ticks = []
  const subscription = player(commands, () => {
    const clock = new Subject()
    clocks.push(clock)
    return clock.pipe(finalize(() => closed.push(clock)))
  }).subscribe(t => ticks.push(t))
  commands.next(play)
  clocks[0].next(250)
  commands.next({ ...play, cue: { epoch: 1, n: 0 } })
  assert.deepEqual(closed, [clocks[0]])
  clocks[0].next(5000)
  clocks[1].next(125)
  commands.next({ ...play, mode: 'stop', cue: { epoch: 1, n: 0.5 } })
  clocks[1].next(5000)
  assert.equal(clocks.length, 2)
  assert.deepEqual(closed, clocks)
  assert.deepEqual(ticks, [
    tick(0, 0.25), tick(0, 0.5), tick(1, 0), tick(1, 0.5), tick(1, 0.5, false)
  ])
  subscription.unsubscribe()
})

test('two viewers share one clock and the last viewer disconnects it', () => {
  const frames = new Subject()
  let started = 0
  let stopped = 0
  const ticks$ = player(of(play), () => {
    started++
    return frames.pipe(finalize(() => stopped++))
  })
  assert.equal(started, 0)
  const a = ticks$.subscribe()
  frames.next(250)
  const late = []
  const b = ticks$.subscribe(t => late.push(t))
  assert.equal(started, 1)
  assert.deepEqual(late, [tick(0, 0.5)])
  a.unsubscribe()
  assert.equal(stopped, 0)
  b.unsubscribe()
  assert.equal(stopped, 1)
})

test('static epochs never divide by zero and stop does not connect a clock', () => {
  const still = { ...play, extents: [0, 0], cue: { epoch: 0, n: 0 } }
  const ticks = []
  let clocks = 0
  player(of(still, { ...still, mode: 'step' }, { ...still, mode: 'stop' }),
    () => { clocks++; return of(0) }).subscribe(t => ticks.push(t))
  assert.equal(clocks, 0)
  assert.deepEqual(ticks, [tick(1, 1, false), tick(0, 1, false), tick(0, 0, false)])
})
