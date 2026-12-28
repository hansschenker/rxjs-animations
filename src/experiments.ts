import {
  animate, beside, end, find, keyed, lift, magicMove, overlay, playThenReverse,
  replace, resize, rotate, scale, sequence, shape, shift, smooth, stack, start, svgOf, timeline, rebuildable,
  type Cue, type Frame, type Picture
} from './picture.js'
import { blend, blue, coral, fish, gold, mint, spin, tank, tankExperiment } from './aquarium.js'

export type Experiment = {
  title: string; question: string; explanation: string; code: string
  stages: string[]; seconds: number; scene: Picture; initial?: Cue
}
const text = (s: string, x: number, y: number, size = 20, fill = '#c8eeeb', font = 'sans-serif') =>
  `<text text-anchor="middle" x="${x}" y="${y}" font-size="${size}" font-weight="500" font-family="${font}" fill="${fill}">${s}</text>`
const stamp = (f: Frame, x: number, y: number) =>
  `<g transform="translate(${x} ${y})">${svgOf(f)}</g>`
const stage = (svg: string) => shape('stage', 820, 420, svg).at(start)
const dimensions = (f: Frame) => Math.round(f.w) + ' × ' + Math.round(f.h)

function rebuildDemo(): Experiment {
  const { left, right } = tankExperiment()
  const compare = lift('compare', [left, right], ([a,b]) => stage(
    text('Measured once', -190, -151, 23) + text('Rebuilt from the occupant', 190, -151, 23) +
    stamp(a, -190, 0) + stamp(b, 190, 0) +
    text(dimensions(a), -190, 164, 21, '#ffd29b', 'monospace') +
    text(dimensions(b), 190, 164, 21, '#89f4d1', 'monospace')))
  return {
    title: 'Replacement', question: 'Will the urchin fit?',
    explanation: 'Both tanks start with the same fish. The left one keeps its first measurements. The right one measures the new occupant on every frame. Watch the spines as the urchin grows.',
    code: 'const fixed = tankOnce(fish)\nconst live  = tank(fish)\n\nreplace(fixed, fish, change)\nreplace(live, fish, change)',
    stages: ['Grow the urchin'], seconds: 530, scene: compare, initial: end(compare)
  }
}

function reverseDemo(): Experiment {
  const a = playThenReverse(spin(fish(coral), 2000))
  const b = playThenReverse(spin(fish(mint), 1000))
  const row = beside(118, tank(a), tank(b))
  const scene = lift('reverse demo', [row], ([f]) => stage(
    text('2 seconds', -158, -145, 23) + text('1 second', 158, -145, 23) + stamp(f, 0, 0) +
    text('The shorter spin waits half a second at each end.', 0, 155, 20)))
  return {
    title: 'Reversal', question: 'Which fish turns first?',
    explanation: 'The longer spin sets the pace. The green fish shares the middle second. Press Step once to play forward, wait as long as you like, then press it again to reverse both fish.',
    code: 'const a = spin(red, 2000)\nconst b = spin(green, 1000)\n\nbeside(118,\n  tank(playThenReverse(a)),\n  tank(playThenReverse(b))\n)',
    stages: ['Forward', 'Reverse'], seconds: 378, scene
  }
}

export function schools() {
  const swimmer = (key: string, color: string, k: number) => scale(keyed(key, fish(color)), k)
  const a = swimmer('A', coral, 1.05), b = swimmer('B', gold, .55), c = swimmer('C', '#fb97a7', .63)
  const d = swimmer('D', mint, .95), e = swimmer('E', blue, .58), f = swimmer('F', '#bba6ff', .46)
  const schools = beside(35, a, stack(28,b,c), d, stack(28,e,f))
  const leaders = beside(19, a, d, b, c, e, f)
  const arc = stack(48, beside(125,a,d), beside(70,b,c,e,f))
  return { schools, leaders, arc }
}
// A custom path is a user function over the keyed result. The leaders and
// followers take different routes to avoid hiding each other as they cross.
function swim(move: Picture, offsets: Record<string, number>): Picture {
  return rebuildable('swim', [move], ([p]) => timeline('swim', p.extents, cue => {
    const f = p.at(cue)
    const bend = 4 * cue.n * (1 - cue.n)
    return { ...f, parts: f.parts.map(part => ({
      ...part, y: part.y + (offsets[part.key!] ?? 0) * bend
    })) }
  }))
}
function moveDemo(): Experiment {
  const { schools: first, leaders, arc } = schools()
  const move = sequence(
    swim(magicMove(first, leaders, 2300), {D:-98, B:8, C:63, E:-27, F:28}),
    swim(magicMove(leaders, arc, 2100), {D:-54, B:34, C:21, E:12, F:6})
  )
  const scene = lift('follow', [move], ([f]) => {
    const a = find(f, 'A')!, d = find(f, 'D')!
    const pos = (p: typeof a) => `${p.x},${p.y}`
    const line = `<path d="M${pos(a)} Q0 -171 ${pos(d)}" fill="none" stroke="#a0ded5"
      stroke-dasharray="5 9" stroke-width="2"/>`
    return stage(line + stamp(f, 0, 0) +
      text('Follow the two leaders', 0, -154, 23) +
      text('A  ·  orange', -122, 160, 20, '#ffae92') + text('D  ·  green', 122, 160, 20, '#70efcc'))
  })
  return {
    title: 'Magic Move', question: 'Where did each fish go?',
    explanation: 'Describe three layouts. Each fish keeps its key as it moves. The dashed line finds the two leaders in the current frame and follows them, even when the school changes shape.',
    code: 'const move = magicMove(\n  schools, row, 2300\n)\n\nswim(move, offsets)\nfind(frame, "D")',
    stages: ['Leaders first', 'Two rows'], seconds: 648, scene
  }
}

export function reefLevels(): Picture[] {
  const motif = fish(gold)
  const tri = (p: Picture) => stack(12, p, beside(16, p, p))
  const levels = [motif]
  // Every repeated occurrence points to the same immutable motif.
  for (let i = 0; i < 4; ++i) levels.push(replace(levels[i], motif, tri(motif)))
  return levels
}
function reefDemo(): Experiment {
  const levels = reefLevels()
  const fit = (f: Frame) => resize(f, Math.min(650/f.w, 279/f.h, 2.1))
  const frames = levels.map(p => fit(p.at(start)))
  const steps = frames.slice(1).map((f,i) => animate(1400, n => {
    const u = smooth(Math.min(1, n * 1.25))
    return stage(text('One shape, three copies', 0, -167, 23) +
      stamp(blend(frames[i], f, u), 0, 0) +
      text('3' + ['⁰','¹','²','³','⁴'][i + Number(u >= .5)] + '  =  ' + 3**(i + Number(u >= .5)) + ' fish', 0, 172, 22, '#ffd568'))
  }))
  return {
    title: 'Recursion', question: 'How many fish after four steps?',
    explanation: 'Replace each occurrence of the original fish with a group of three. The group reuses the same fish. One replacement rule can reach every copy at the next step.',
    code: 'const tri = p => stack(12,\n  p, beside(16, p, p)\n)\n\nreef = replace(reef, fish,\n  tri(fish)\n)',
    stages: ['3 fish', '9 fish', '27 fish', '81 fish'], seconds: 686, scene: sequence(...steps)
  }
}

// An explicit, four-operation expression. A step describes a subexpression
// that is still present, plus the value that can replace it.
const word = (s: string) => shape(s, s.length * 14, 42, text(s, 0, 8, 23, '#d8f4f4', 'monospace'))
const call = (name: string, ...args: Picture[]) =>
  beside(5, word(name + '('), ...args.flatMap((a,i) => i ? [word(','), a] : [a]), word(')'))

export function reductions() {
  const e = word('ellipse()'), t = word('triangle()')
  const body = shape('body', 112, 62, `<ellipse rx="56" ry="31" fill="${coral}"/>`)
  const tail = shape('tail', 62, 42, `<path d="M0 -21 L31 21 H-31Z" fill="${coral}"/>`)
  const turned = rotate(tail, 90)
  const combine = (body: Picture, tail: Picture) => lift('join', [body,tail], ([b,t]) => ({
    w: b.w + t.w - 8, h: Math.max(b.h,t.h),
    parts: [...shift(t, -(b.w-8)/2, 0), ...shift(b, (t.w-8)/2, 0)]
  }))
  const initial = call('join', e, call('rotate', t, word('90°')))
  const once = replace(initial, e, body)
  const twice = replace(once, t, tail)
  const rotation = twice.deps.find(d => d.name === 'beside')! // nested rotate call
  const thrice = replace(twice, rotation, turned)
  const final = combine(body, turned)
  return [
    { before: initial, target: e, after: once, label: 'Draw the body' },
    { before: once, target: t, after: twice, label: 'Draw the tail' },
    { before: twice, target: rotation, after: thrice, label: 'Rotate the tail' },
    { before: thrice, target: thrice, after: final, label: 'Join the shapes' }
  ]
}
function evaluationDemo(): Experiment {
  const steps = reductions()
  const scenes = steps.map(({before, target, after, label}, i) => {
    const f = target.at(start)
    return animate(1700, n => {
      const wiggle = 5 * Math.sin(4 * Math.PI * Math.min(1, n / .42))
      const lit = shape('focus', f.w, f.h,
        `<rect x="${-f.w/2-3}" y="${-f.h/2-4}" width="${f.w+6}" height="${f.h+8}" rx="8"
          fill="#ffdc80" opacity=".18"/>`)
      const focused = replace(before, target, overlay(lit, rotate(target, wiggle)))
      const u = smooth(Math.min(1, Math.max(0, (n - .42) / .45)))
      const result = blend(focused.at(start), after.at(start), u)
      return stage(text(label, 0, -147, 24) + stamp(result, 0, 0) +
        text(`Reduction ${i+1} of 4`, 0, 146, 21, '#ffd38a'))
    })
  })
  return {
    title: 'Evaluation', question: 'Can we draw a calculation?',
    explanation: 'Each press highlights one expression and replaces it with its picture. The four steps are written down explicitly. This small evaluator can only explain the operations shown here.',
    code: 'join(\n  ellipse(),\n  rotate(triangle(), 90°)\n)\n\n// One step at a time\nreplace(expr, target, value)',
    stages: ['Body', 'Tail', 'Rotate', 'Join'], seconds: 703, scene: sequence(...scenes)
  }
}
export const experiments = [rebuildDemo(), reverseDemo(), moveDemo(), reefDemo(), evaluationDemo()]
