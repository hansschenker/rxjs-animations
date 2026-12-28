import test from 'node:test'
import assert from 'node:assert/strict'
import { tankExperiment, fish, spin, tank } from '../build/aquarium.js'
import { experiments, reductions, reefLevels, schools } from '../build/experiments.js'
import { end, replace, start, svgOf, find, magicMove } from '../build/picture.js'

const size = (p, cue = start) => [p.at(cue).w, p.at(cue).h].map(Math.round)

test('the sea urchin overflows only the tank measured once', () => {
  const { fixed, adaptive, left, right, original, newAnimal } = tankExperiment()
  assert.deepEqual(size(original), [144,72])
  assert.deepEqual(size(newAnimal), [196,196])
  for (const p of [fixed, adaptive, left, right]) assert.deepEqual(size(p), [184,112])
  assert.deepEqual(size(left, end(left)), [184,112])
  assert.deepEqual(size(right, end(right)), [236,236])
  assert.deepEqual(size(replace(adaptive, original, newAnimal)), [236,236])
  assert.deepEqual(adaptive.extents, [0])
  assert.deepEqual(right.extents, [2400])
})

test('a spinning child changes the parent bounds at the same cue', () => {
  const p = tank(spin(fish(), 2000))
  assert.deepEqual(size(p, { epoch: 0, n: .25 }), [112,184])
  assert.deepEqual(size(p, end(p)), [184,112])
})

test('the two leaders keep their keys through both rearrangements', () => {
  const { schools: a, leaders: b, arc: c } = schools()
  for (const [left,right] of [[a,b],[b,c]]) {
    const move = magicMove(left, right, 1000)
    for (const key of ['A','D']) {
      const x = f => find(f, key).x
      const expected = (x(left.at(start)) + x(right.at(start))) / 2
      assert.ok(Math.abs(x(move.at({epoch: 0, n: .5})) - expected) < 1e-9)
    }
  }
})

test('four recursive substitutions grow one shared motif to 81 visible fish', () => {
  const levels = reefLevels()
  const parts = p => p.at(start).parts.length
  assert.deepEqual(levels.map(p => parts(p)/parts(levels[0])), [1,3,9,27,81])
})

test('each reduction focuses an existing subexpression and preserves the next input', () => {
  const steps = reductions()
  const includes = (p, q) => p === q || p.deps.some(d => includes(d, q))
  for (const [i, step] of steps.entries()) {
    assert.ok(includes(step.before, step.target))
    if (i) assert.equal(steps[i-1].after, step.before)
  }
  const result = steps.at(-1).after.at(start)
  assert.equal(result.parts.length, 2)
  assert.equal(result.parts[0].angle, 90)
  assert.doesNotMatch(svgOf(result), /<text/)
})

test('all five experiments support deterministic, out-of-order sampling', () => {
  assert.equal(experiments.length, 5)
  for (const { scene, stages } of experiments) {
    assert.equal(stages.length, scene.extents.length)
    for (let epoch = 0; epoch < stages.length; epoch++) {
      const sample = n => svgOf(scene.at({epoch, n}))
      const mid = sample(.5)
      for (const n of [1, 0, .25, .75]) assert.doesNotMatch(sample(n), /NaN|undefined|Infinity/)
      assert.equal(sample(.5), mid)
      assert.notEqual(sample(.25), sample(.75))
    }
  }
})
