import {
  animationFrames, defer, distinctUntilChanged, map, of, shareReplay,
  startWith, switchMap, takeWhile, type Observable
} from 'rxjs'

export type Cue = { epoch: number; n: number }
export type Command = {
  cue: Cue
  extents: readonly number[]  // Playback milliseconds, one per epoch.
  speed: number
  mode: 'stop' | 'step' | 'play'
}
export type Tick = Cue & { running: boolean }

// Sample from the original cue on every observation. A late browser frame
// can cross several epochs. It cannot move the endpoint or accumulate drift.
export const atElapsed = ({ cue, extents, speed, mode }: Command, ms: number): Tick => {
  if (mode === 'stop') return { epoch: cue.epoch, n: cue.n, running: false }
  const last = mode === 'step' ? cue.epoch : extents.length - 1
  let offset = cue.n * extents[cue.epoch]! + ms * speed
  for (let epoch = cue.epoch; epoch <= last; epoch++) {
    const extent = extents[epoch]!
    // At a boundary, play enters the next epoch. A still takes no time.
    if (offset < extent) return { epoch, n: offset / extent, running: true }
    offset -= extent
  }
  return { epoch: last, n: 1, running: false }
}

const browserElapsed = () => animationFrames().pipe(map(({ elapsed }) => elapsed))

// An injected clock reports elapsed milliseconds since its own connection.
// Each command cancels the previous connection, including a seek or pause.
export const player = (
  commands$: Observable<Command>,
  elapsed: () => Observable<number> = browserElapsed
): Observable<Tick> => commands$.pipe(
  switchMap(command => {
    const first = atElapsed(command, 0)
    if (!first.running) return of(first)
    return defer(elapsed).pipe(
      map(ms => atElapsed(command, ms)),
      startWith(first),
      distinctUntilChanged((a, b) => a.epoch === b.epoch && a.n === b.n && a.running === b.running),
      takeWhile(tick => tick.running, true)
    )
  }),
  shareReplay({ bufferSize: 1, refCount: true })
)
