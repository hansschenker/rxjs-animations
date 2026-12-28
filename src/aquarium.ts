import {
  animate, lift, mix, overlay, rebuildable, replace, resize, shape, smooth, start, turn,
  type Frame, type Picture
} from './picture.js'

export const coral = '#ff865f', mint = '#51d9b6', gold = '#ffd568', blue = '#6cc7ff'
export function fish(color = coral): Picture {
  // The tail, body and face remain independently replaceable.
  const tail = shape('tail', 144, 64,
    `<path fill="${color}" d="M-72 -31 Q-42 -18 -28 0 Q-42 18 -72 31 L-62 0Z"/>`)
  const body = shape('body', 144, 72,
    `<ellipse cx="15" rx="57" ry="36" fill="${color}"/>
     <path d="M-8 -33Q-29 0 -8 33M10 -35Q-10 0 10 35" fill="none" stroke="#062e42" stroke-opacity=".23" stroke-width="9"/>
     <path d="M-22 -17Q-4 -35 25 -29" fill="none" stroke="white" stroke-opacity=".36" stroke-width="4" stroke-linecap="round"/>
     <path d="M10 3Q-2 3 -15 20 Q8 25 16 10Z" fill="#103b4b" opacity=".34"/>`)
  const face = shape('face', 144, 72,
    `<circle cx="46" cy="-8" r="10" fill="#fffaf0"/><circle cx="49" cy="-8" r="5.8" fill="#102e41"/>
     <path d="M49 12 Q56 18 61 11" stroke="#102e41" stroke-linecap="round" stroke-width="3" fill="none"/>`)
  return overlay(tail, body, face)
}

export function urchin(): Picture {
  const spikes = Array.from({ length: 32 }, (_, i) =>
    `<path fill="${i % 2 ? '#fcaa68' : '#ff8463'}" transform="rotate(${i * 11.25})"
      d="M-8 -40 L-1 ${i % 2 ? -82 : -96} Q0 ${i % 2 ? -86 : -100} 1 ${i % 2 ? -82 : -96} L8 -40Z"/>`).join('')
  const specks = Array.from({ length: 18 }, (_, i) =>
    `<circle transform="rotate(${20*i})" cy="-45" r="3" fill="#ffbc83"/>`).join('')
  const eye = (x: number) => `<circle cx="${x}" cy="-6" r="10" fill="#fffaec"/>
     <circle cx="${x+2}" cy="-7" r="5.5" fill="#0d3449"/>`
  return shape('urchin', 196, 196, `${spikes}<circle r="55" fill="#fa715b"/>${specks}
      ${eye(-16)}${eye(16)}<path d="M-9 14 Q0 25 9 14" stroke-width="4" fill="none"
      stroke-linecap="round" stroke="#10364a"/>`)
}

function glass(w: number, h: number): Frame {
  const x = -w / 2, y = -h / 2
  return shape('glass', w, h,
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="15" fill="#59d6de" fill-opacity=".15" stroke="#99f0e2" stroke-width="2.4"/>
    <path d="M${x+2} ${y+20} q${w/4} -7 ${w/2} 0 t${w/2-4} 0 V${h/2-14} q0 12 -12 12 H${x+14} q-12 0 -12 -12Z" fill="#47dad4" fill-opacity=".15"/>
    <path d="M${x+11} ${y+38}v-18q0 -9 9 -9h13" stroke="white" stroke-opacity=".68" stroke-width="4" stroke-linecap="round" fill="none"/>`).at(start)
}
export const PAD = 20
const surround = (f: Frame, box = f): Frame => {
  const water = glass(box.w + 2 * PAD, box.h + 2 * PAD)
  return { ...water, parts: [...water.parts, ...f.parts] }
}
// Both have a dependency on the occupant. Only the second remeasures it.
export function tankOnce(p: Picture): Picture {
  const captured = p.at(start)
  return lift('tankOnce', [p], ([f]) => surround(f, captured))
}
export const tank = (p: Picture) => lift('tank', [p], ([f]) => surround(f))

export function spin(p: Picture, ms: number): Picture {
  return rebuildable('spin', [p], ([q]) =>
    animate(ms, n => turn(q.at(start), 360 * n)))
}

export function blend(a: Frame, b: Frame, n: number): Frame {
  if (n === 0) return a
  if (n === 1) return b
  return {
    w: mix(a.w, b.w, n), h: mix(a.h, b.h, n),
    parts: [...a.parts.map(p => ({ ...p, opacity: p.opacity * (1 - n) })),
      ...b.parts.map(p => ({ ...p, opacity: p.opacity * n }))]
  }
}

export function tankExperiment() {
  const original = fish()
  const fixed = tankOnce(original), adaptive = tank(original)
  const newAnimal = urchin()
  const transition = rebuildable('change occupant', [original, newAnimal], ([a, b]) =>
    animate(2400, n => {
      const u = smooth(Math.min(1, n * 3))
      const k = .42 + .58 * smooth(Math.min(1, Math.max(0, (n - .22) / .68)))
      return blend(a.at(start), resize(b.at(start), k), u)
    }))
  return {
    original, newAnimal, fixed, adaptive,
    left: replace(fixed, original, transition),
    right: replace(adaptive, original, transition)
  }
}
