// A picture describes what can be sampled. This module never owns a clock or DOM node.
export type Cue = Readonly<{ epoch: number; n: number }>
export type Part = Readonly<{
  svg: string; key?: string; x: number; y: number; scale: number; angle: number; opacity: number
}>
export type Frame = Readonly<{ w: number; h: number; parts: readonly Part[] }>
type Recipe = (dependencies: readonly Picture[]) => Picture
export type Picture = Readonly<{
  name: string
  extents: readonly number[] // milliseconds per epoch
  at: (cue: Cue) => Frame
  deps: readonly Picture[]
  rebuild: Recipe
}>

export const start = { epoch: 0, n: 0 }
export const end = (p: Picture): Cue => ({ epoch: p.extents.length - 1, n: 1 })
export const clamp = (n: number) => Math.min(1, Math.max(0, n))
export const mix = (a: number, b: number, n: number) => a + n * (b - a)
export const smooth = (n: number) => n * n * (3 - 2 * n)

export function timeline(name: string, extents: readonly number[], sample: Picture['at']): Picture {
  if (!extents.length || extents.some(ms => ms < 0 || !Number.isFinite(ms))) {
    throw new RangeError('Expected at least one finite, nonnegative extent')
  }
  const at = (cue: Cue) => {
    if (!Number.isInteger(cue.epoch) || cue.epoch < 0 || cue.epoch >= extents.length ||
        !Number.isFinite(cue.n) || cue.n < 0 || cue.n > 1) throw new RangeError('Invalid cue')
    return sample(cue)
  }
  const p: Picture = { name, extents: [...extents], at, deps: [], rebuild: () => p }
  return p
}
export const still = (name: string, frame: Frame) => timeline(name, [0], () => frame)
// SVG fragments are authored by the program. Do not pass untrusted markup here.
export const shape = (name: string, w: number, h: number, svg: string): Picture =>
  still(name, { w, h, parts: [{ svg, x: 0, y: 0, scale: 1, angle: 0, opacity: 1 }] })
export const animate = (ms: number, f: (n: number) => Frame) =>
  timeline('animate', [ms], ({ n }) => f(n))
export const snapshot = (p: Picture, cue: Cue) => still('snapshot', p.at(cue))

// Preserve BOTH the ordinary host-language function and its explicit inputs.
export function rebuildable(name: string, deps: readonly Picture[], recipe: Recipe): Picture {
  const inputs = [...deps]
  const { extents, at } = recipe(inputs)
  return { name, extents, at, deps: inputs, rebuild: next => rebuildable(name, next, recipe) }
}

export function replace(root: Picture, target: Picture, next: Picture): Picture {
  const memo = new Map<Picture, Picture>([[target, next]])
  const visit = (p: Picture): Picture => {
    const seen = memo.get(p)
    if (seen) return seen
    const deps = p.deps.map(visit)
    const result = deps.some((d, i) => d !== p.deps[i]) ? p.rebuild(deps) : p
    memo.set(p, result)
    return result
  }
  return visit(root)
}

// Lift a static layout across time. Centre shorter motions and hold the final
// sample of a shorter sequence. Every child sees the same parent cue.
export function lift(name: string, deps: readonly Picture[], layout: (frames: Frame[]) => Frame) {
  if (!deps.length) throw new RangeError('A layout needs a picture')
  return rebuildable(name, deps, ps => {
    const count = Math.max(...ps.map(p => p.extents.length))
    const extents = Array.from({ length: count }, (_, i) => Math.max(...ps.map(p => p.extents[i] ?? 0)))
    return timeline(name, extents, ({ epoch, n }) => layout(ps.map(p => {
      if (epoch >= p.extents.length) return p.at(end(p))
      const whole = extents[epoch], own = p.extents[epoch]
      const local = own === 0 ? 1 : clamp((whole * n - (whole - own) / 2) / own)
      return p.at({ epoch, n: local })
    })))
  })
}

export const shift = (f: Frame, x: number, y: number): Part[] =>
  f.parts.map(part => ({ ...part, x: part.x + x, y: part.y + y }))

function layoutRow(frames: Frame[], gap: number, axis: 'w' | 'h'): Frame {
  const span = frames.reduce((sum, f) => sum + f[axis], 0) + (frames.length - 1) * gap
  const breadth = Math.max(...frames.map(f => axis === 'w' ? f.h : f.w))
  let offset = -span / 2
  const parts = frames.flatMap(f => {
    const c = offset + f[axis] / 2
    offset += f[axis] + gap
    return axis === 'w' ? shift(f, c, 0) : shift(f, 0, c)
  })
  return axis === 'w' ? { w: span, h: breadth, parts } : { w: breadth, h: span, parts }
}
export const beside = (gap: number, ...ps: Picture[]) =>
  lift('beside', ps, frames => layoutRow(frames, gap, 'w'))
export const stack = (gap: number, ...ps: Picture[]) =>
  lift('stack', ps, frames => layoutRow(frames, gap, 'h'))
export const overlay = (...ps: Picture[]) => lift('overlay', ps, frames => ({
  w: Math.max(...frames.map(f => f.w)), h: Math.max(...frames.map(f => f.h)),
  parts: frames.flatMap(f => f.parts)
}))

export function turn(f: Frame, degrees: number): Frame {
  const a = degrees * Math.PI / 180, c = Math.cos(a), s = Math.sin(a)
  return {
    w: Math.abs(c) * f.w + Math.abs(s) * f.h, h: Math.abs(s) * f.w + Math.abs(c) * f.h,
    parts: f.parts.map(p => ({
      ...p, x: c * p.x - s * p.y, y: s * p.x + c * p.y, angle: p.angle + degrees
    }))
  }
}
export const rotate = (p: Picture, degrees: number) => lift('rotate', [p], ([f]) => turn(f, degrees))
export const resize = (f: Frame, k: number): Frame => ({
  w: f.w * k, h: f.h * k,
  parts: f.parts.map(p => ({ ...p, x: p.x * k, y: p.y * k, scale: p.scale * k }))
})
export const scale = (p: Picture, k: number) => lift('scale', [p], ([f]) => resize(f, k))

export const sequence = (...ps: Picture[]) => rebuildable('sequence', ps, list =>
  timeline('sequence', list.flatMap(p => p.extents), ({ epoch, n }) => {
    for (const p of list) {
      if (epoch < p.extents.length) return p.at({ epoch, n })
      epoch -= p.extents.length
    }
    throw new RangeError('Invalid epoch')
  }))
export const reverse = (p: Picture) => rebuildable('reverse', [p], ([q]) =>
  timeline('reverse', [...q.extents].reverse(), ({ epoch, n }) =>
    q.at({ epoch: q.extents.length - 1 - epoch, n: 1 - n })))
export const playThenReverse = (p: Picture) => sequence(p, reverse(p))

export const svgOf = (f: Frame): string => f.parts.map(p =>
  `<g opacity="${p.opacity}" transform="translate(${p.x} ${p.y}) rotate(${p.angle}) scale(${p.scale})">${p.svg}</g>`
).join('')

// Keys identify visible groups across layouts. Replacement uses object identity instead.
export const keyed = (key: string, p: Picture) => lift('keyed', [p], ([f]) => ({
  w: f.w, h: f.h,
  parts: [{ key, svg: svgOf(f), x: 0, y: 0, angle: 0, scale: 1, opacity: 1 }]
}))
function index(f: Frame) {
  const dict = new Map<string, Part>()
  for (const p of f.parts) {
    if (!p.key || dict.has(p.key)) throw new Error('Magic Move needs a unique key per group')
    dict.set(p.key, p)
  }
  return dict
}
export const find = (f: Frame, key: string) => index(f).get(key)

export function magicMove(from: Picture, to: Picture, ms: number): Picture {
  return rebuildable('magicMove', [from, to], ([before, after]) => {
    const a = before.at(end(before)), b = after.at(start)
    const left = index(a), right = index(b)
    const keys = [...new Set([...left.keys(), ...right.keys()])]
    return animate(ms, n => {
      if (n === 0) return a
      if (n === 1) return b
      const parts = keys.flatMap(key => {
        const p = left.get(key), q = right.get(key)
        if (!p && q) return [{ ...q, opacity: q.opacity * n }]
        if (!q && p) return [{ ...p, opacity: p.opacity * (1 - n) }]
        if (!p || !q) throw new Error('Missing key')
        const pose = { key, x: mix(p.x, q.x, n), y: mix(p.y, q.y, n),
          scale: mix(p.scale, q.scale, n), angle: mix(p.angle, q.angle, n),
          opacity: mix(p.opacity, q.opacity, n) }
        const svg = p.svg === q.svg ? p.svg :
          `<g opacity="${1 - n}">${p.svg}</g><g opacity="${n}">${q.svg}</g>`
        return [{ ...pose, svg }]
      })
      return { w: mix(a.w, b.w, n), h: mix(a.h, b.h, n), parts }
    })
  })
}
