import test from 'node:test'
import assert from 'node:assert/strict'
import { Subject, combineLatest, map, materialize, of, throwError, concat } from 'rxjs'
import {
  animate, beside, end, find, keyed, magicMove, playThenReverse, replace, reverse, scale,
  sequence, shape, snapshot, stack, start
} from '../build/picture.js'

const box = () => shape('box', 10, 10, '<rect width="10" height="10"/>')
const grow = ms => animate(ms, n => ({ w: 10 + 8 * n, h: 10, parts: [] }))
const at = (p, epoch, n) => p.at({ epoch, n })

test('reverse reverses both the epoch order and local progress', () => {
  const p = playThenReverse(sequence(grow(1000), grow(2000)))
  assert.deepEqual(p.extents, [1000, 2000, 2000, 1000])
  assert.deepEqual(at(p, 1, 0.25), at(p, 2, 0.75))
  assert.equal(at(p, 2, 0.75).w, 12)
  assert.deepEqual(p.at(start), p.at(end(p)))
  const still = snapshot(p, { epoch: 2, n: 0.75 })
  assert.deepEqual(still.extents, [0])
  assert.equal(still.at(start).w, 12)
})

test('parallel layout centres the faster motion, then holds its final frame', () => {
  const p = beside(0, grow(1000), sequence(grow(2000), box()))
  assert.deepEqual(p.extents, [2000, 0])
  assert.deepEqual([0.125, 0.375, 0.875].map(n => at(p, 0, n).w), [21, 25, 35])
  assert.equal(at(p, 1, 0).w, 28)
})

test('invalid extents and out-of-range cues are rejected', () => {
  assert.throws(() => grow(-1), RangeError)
  assert.throws(() => at(box(), 1, 0), RangeError)
  assert.throws(() => at(box(), 0, 1.1), RangeError)
})

test('replacement rebuilds a shared dependency once and leaves its lookalike untouched', () => {
  const target = box(), twin = box()
  const row = beside(4, target, twin)
  const original = stack(0, row, row)
  const updated = replace(original, target, grow(500))
  assert.equal(updated.deps[0], updated.deps[1])
  assert.equal(updated.deps[0].deps[1], twin)
  assert.deepEqual(updated.extents, [500])
  assert.equal(updated.at(end(updated)).w, 32)
  assert.equal(original.at(end(original)).w, 24)
  assert.equal(replace(original, box(), twin), original)
})

test('Magic Move matches by key, interpolates position and scale, and fades unmatched groups', () => {
  const fish = keyed('fish', box())
  const a = beside(10, fish, keyed('out', box()))
  const b = beside(30, keyed('in', box()), scale(fish, 2))
  const motion = magicMove(a, b, 750)
  assert.deepEqual(motion.at(start), a.at(end(a)))
  assert.deepEqual(motion.at(end(motion)), b.at(start))
  const frame = at(motion, 0, 0.25)
  assert.equal(find(frame, 'fish').x, -2.5) // -10 to +20
  assert.equal(find(frame, 'fish').scale, 1.25)
  assert.equal(find(frame, 'out').opacity, 0.75)
  assert.equal(find(frame, 'in').opacity, 0.25)
})

test('Magic Move rejects ambiguous or missing keys before playback', () => {
  const fish = keyed('fish', box())
  assert.throws(() => magicMove(fish, beside(0, fish, fish), 500), /unique key/)
  assert.throws(() => magicMove(box(), fish, 500), /unique key/)
})

test('one shared source can still deliver a mixed frame through combineLatest', () => {
  const clock = new Subject()
  const split = [], together = []
  combineLatest([clock.pipe(map(t => t)), clock.pipe(map(t => 10 * t))])
    .subscribe(pair => split.push(pair))
  clock.pipe(map(t => [t, 10 * t])).subscribe(pair => together.push(pair))
  clock.next(1)
  clock.next(2)
  clock.complete()
  assert.deepEqual(split, [[1, 10], [2, 10], [2, 20]])
  assert.deepEqual(together, [[1, 10], [2, 20]])
})

test('double reversal preserves all sampled values of a multi-epoch motion', () => {
  const p = sequence(grow(550), box(), grow(100))
  const q = reverse(reverse(p))
  assert.deepEqual(q.extents, p.extents)
  for (let epoch = 0; epoch < 3; epoch++) {
    for (let i = 0; i <= 64; i++) assert.deepEqual(at(q,epoch,i/64), at(p,epoch,i/64))
  }
})

test('map(identity) preserves these next and terminal notifications', () => {
  const values = of(1,2,3)
  for (const p of [values, concat(values,throwError(() => 'end'))]) {
    const seen = source => {
      const trace = []
      source.pipe(materialize()).subscribe(n => trace.push(n))
      return trace
    }
    assert.deepEqual(seen(p.pipe(map(x => x))), seen(p))
  }
})
