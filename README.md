# RxJS Animations

**A functional language for animated pictures with TypeScript and RxJS 7.8.2**

*Hans Schenker and [ChatGPT (OpenAI)](https://chatgpt.com/), AI co-author*

Can we express the ideas behind Rhombus Pict in RxJS? **Yes.** Think of a fish, a school of fish and a school inside a tank. Each result is still a picture. The same functional idea runs through RxJS. After we transform or combine Observable sequences, we have another Observable sequence we can use in the next computation.

**[Pict and RxJS as functional DSLs · Interactive lesson](https://netxpert.ch/rxjs-deep-dive-course-gpt/pict-and-rxjs/)** · [Open the worksheet with all five experiments](https://netxpert.ch/rxjs-deep-dive-course-gpt/pict-and-rxjs/#worksheet)

[Open the RxJS Animation Lab](https://netxpert.ch/rxjs-animations/) · [Read the analysis](docs/pict-and-rxjs.md) · [Compare Pict and TypeScript](docs/pict-reference.md) · [Study the source](src) · [Inspect the tests](test)

## Essential Statement

> Pict is a DSL for composing pictures.  
> RxJS is a DSL for composing reactive computations.  
> Together, they allow us to describe pictures whose composition evolves over time.

## Start with a prediction

Put a 144 × 72 fish in a tank with a margin of 20 on every side. Replace the fish with a 196 × 196 sea urchin. How large is the tank now?

If we remember the original measurement, the tank stays **184 × 112** and the spines stick out. If we remember the rule that the size depends on the occupant, the tank grows to **236 × 236**. That difference is the reason to keep the structure of a picture.

> A picture describes what to draw at a given moment. Its dependencies explain what to rebuild after a change. RxJS decides which moments reach the screen.

![The same urchin in the fixed and adaptive tanks](docs/tanks.svg)

## Run the lab

[Open all five experiments in your browser](https://netxpert.ch/rxjs-animations/). Select an experiment and copy the address to share that exact example.

For offline use, [download index.html](https://raw.githubusercontent.com/hansschenker/rxjs-animations/main/index.html) and open the saved file in a browser. The lab includes RxJS and all drawings. Playback works offline. The reference links use the internet.

The first view shows the result. Press **Replay** to see how it happened. **Step** runs one epoch and waits. Drag the slider to examine a frame, or choose a slower speed. Choose any of the five experiment names to change scenes.

To change the source, use Node.js 20 or later in the repository root.

```bash
npm install
npm test
npm run build
```

The test command checks the picture rules, the RxJS player, and the bundled controls with a simulated DOM and frame clock. It does not run a visual browser test.

The build bundles [the player controls](src/lab.ts), [experiments](src/experiments.ts), [styles](src/lab.css) and [HTML](src/lab.html) into `index.html`. The third-party license notices are included at the end of that file.

## Five experiments

| Experiment | Try this | Principle |
| --- | --- | --- |
| [01 · Replacement](https://netxpert.ch/rxjs-animations/#replacement) | Compare the two tanks while the urchin grows. | A dependent measurement can be recomputed. |
| [02 · Reversal](https://netxpert.ch/rxjs-animations/#reversal) | Step forward. Wait. Step again. | Time belongs to the description. The presenter decides when to advance. |
| [03 · Magic Move](https://netxpert.ch/rxjs-animations/#magic-move) | Follow the orange and green leaders through three layouts. | A stable key connects two appearances of the same fish. |
| [04 · Recursion](https://netxpert.ch/rxjs-animations/#recursion) | Predict how many fish appear after four replacements. | One picture can be reused inside its own next arrangement. |
| [05 · Evaluation](https://netxpert.ch/rxjs-animations/#evaluation) | Follow the highlighted expression as it becomes a picture. | A calculation can itself be a source of animation steps. |

## Read the program

The picture vocabulary can be extended using ordinary TypeScript functions. The following expression produces a description. It runs no animation clock.

```ts
import { fish, spin, tank } from './src/aquarium.js'
import { beside, playThenReverse } from './src/picture.js'

const red = spin(fish('#ff865f'), 2000)
const green = spin(fish('#51d9b6'), 1000)
const scene = beside(118, tank(playThenReverse(red)), tank(playThenReverse(green)))
```

Sample the entire scene from one cue. The renderer can draw an image directly at a chosen time. It can also connect to a sequence of cues using RxJS.

```ts
import { map, Subject } from 'rxjs'
import { player, type Command } from './src/player.js'
import { start, svgOf } from './src/picture.js'

const commands$ = new Subject<Command>()
const frames$ = player(commands$).pipe(map(cue => scene.at(cue)))
const view = frames$.subscribe(frame => {
  document.querySelector('#drawing')!.innerHTML = svgOf(frame)
})
commands$.next({ mode: 'play', cue: start, speed: 1, extents: scene.extents })
// Call view.unsubscribe() when the view is removed.
```

The example assumes a browser with an SVG group named `drawing` centred in its viewport. [The player](src/player.ts) uses a fresh elapsed clock for each playback Branch. A new command cancels the previous one. Two viewers of the same player share its ticks. When the last viewer leaves, the active clock stops. [The picture functions](src/picture.ts) have no dependency on RxJS or the DOM.

## Research and credits

- Oliver Flatt, [Animated Pictures for Slide Presentations, ICFP 2026](https://www.youtube.com/watch?v=TyJv8ewUVvM) and [the presentation source](https://github.com/oflatt/talks/tree/main/2026-icfp-pict).
- Oliver Flatt, Robert Bruce Findler and Matthew Flatt, [the functional pearl](https://doi.org/10.1145/3828692) and [the paper’s example programs](https://github.com/oflatt/pict-demo).
- [Pict: Functional Pictures](https://docs.racket-lang.org/rhombus-pict/index.html), the official Rhombus manual.
- [Code Metal e-graphs deck](https://github.com/oflatt/codemetaltalk2026), a separate application of Pict with a useful approach to keys and connectors.

Hans Schenker proposed the comparison with RxJS and the functional programming connection. **ChatGPT (OpenAI)** contributed the source analysis, independent TypeScript design, SVG experiments and verification tests. The Pict design and original presentation examples are the work of the authors credited above. This project explores selected ideas and does not claim full Pict compatibility.
