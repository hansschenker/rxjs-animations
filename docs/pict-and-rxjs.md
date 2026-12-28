# Can we write Pict in RxJS?

**Hans Schenker and ChatGPT (OpenAI), AI co-author** · Research and prototype · RxJS 7.8.2

Yes, we can express the central examples as an embedded language in TypeScript and play them with RxJS. The example that decides the design is a tank that becomes too small.

Follow the [interactive lesson on Pict and RxJS as functional DSLs](https://netxpert.ch/rxjs-deep-dive-course-gpt/pict-and-rxjs/) to compare two turning fish. In the [worksheet](https://netxpert.ch/rxjs-deep-dive-course-gpt/pict-and-rxjs/#worksheet), predict what will happen in each of the five experiments, then play the animation to check your answer.

## 1 · Intuition — why a sea urchin matters

In [Oliver Flatt’s talk at 8:50](https://www.youtube.com/watch?v=TyJv8ewUVvM&t=530s), a function measures a fish and builds a tank. Later someone replaces the fish with a sea urchin. The replacement works. The spines stick out.

What did we lose? We kept the width we measured. We lost the instruction that the width **depends on the occupant**. At [9:34](https://www.youtube.com/watch?v=TyJv8ewUVvM&t=574s) Flatt makes that dependency available to Pict so it can run the calculation again.

Try this with our own measurements. Allow 20 units of water on every side.

| Occupant | Size | Measured once | Rebuilt from the occupant |
| --- | ---: | ---: | ---: |
| Fish | 144 × 72 | 184 × 112 | 184 × 112 |
| Sea urchin | 196 × 196 | 184 × 112 | 236 × 236 |

The second version can even accept a moving picture. As the animal grows, the tank changes on the same frame. The player knows nothing about animals, margins or glass.

> A picture describes what to draw at a given moment. Its dependencies explain what to rebuild after a change. RxJS decides which moments reach the screen.

## 2 · Where the examples come from

The three sets of source code answer different questions.

| Material | What to inspect |
| --- | --- |
| [ICFP 2026 presentation](https://www.youtube.com/watch?v=TyJv8ewUVvM) and [actual slide code](https://github.com/oflatt/talks/tree/4c7441885c94abf3e7cd77895ed3637405bed786/2026-icfp-pict) | The speaker uses the DSL to explain the DSL. See [time and reversal](https://github.com/oflatt/talks/blob/4c7441885c94abf3e7cd77895ed3637405bed786/2026-icfp-pict/talk/explain_animated.rhm) and [replacement](https://github.com/oflatt/talks/blob/4c7441885c94abf3e7cd77895ed3637405bed786/2026-icfp-pict/talk/explain_replace.rhm). |
| [ICFP paper](https://doi.org/10.1145/3828692) and [paper artifact](https://github.com/oflatt/pict-demo/tree/bb7c15631f0e71a3001b8ce44354669fb09f90d5) | The authors explain the design and supply ten examples. Their [Magic Move](https://github.com/oflatt/pict-demo/blob/bb7c15631f0e71a3001b8ce44354669fb09f90d5/magic_move.rhm) walks shared picture identities. |
| [Code Metal talk](https://github.com/oflatt/codemetaltalk2026/tree/ad9903e09cce2f588d1f9606d3688909c9afbb50) | A separate e-graphs presentation uses Pict. Its [Magic Move helper](https://github.com/oflatt/codemetaltalk2026/blob/ad9903e09cce2f588d1f9606d3688909c9afbb50/slidehelpers/magicmove.rhm) matches explicit keys and recalculates connecting lines as nodes move. This is useful for animating RxJS diagrams. |

**Paper reference.** Oliver Flatt, Robert Bruce Findler and Matthew Flatt (2026). [*Animated Pictures for Slide Presentations: From the Shallows to the Depths of a Domain-Specific Language (Functional Pearl)*](https://doi.org/10.1145/3828692). Proceedings of the ACM on Programming Languages 10, ICFP, Article 294, pp. 1–30. The section numbers below refer to this paper. The talk timings follow the YouTube transcript and chapter markers.

See also the [official Pict manual mapped to TypeScript](pict-reference.md).

## 3 · Specification — two embedded languages cooperate

Pict is itself a domain-specific language embedded in Rhombus. An ordinary function can add a new operation such as `tank` or `wiggle`. Pict retains enough structure to inspect and change an existing composition. The authors call this a point between **shallow** and **deep** embedding (§§4.3, 5.3). At [12:39](https://www.youtube.com/watch?v=TyJv8ewUVvM&t=759s) Flatt explains why each node can carry its own interpretation.

In our design we use RxJS as a language for reactive computation and build a second vocabulary for pictures. Both live in TypeScript. No parser is needed to call the functions.

| Question | Owned by | Our choices |
| --- | --- | --- |
| What is drawn together? | Picture functions | `overlay`, `beside`, `stack`, `rotate`, `scale` |
| How is time organized? | Picture functions | `animate`, `sequence`, `reverse`, `playThenReverse`, `snapshot` |
| What survives an edit? | Picture structure | `rebuildable`, `replace`, shared references |
| Which visible objects correspond? | Transition function | `keyed`, `find`, `magicMove` |
| When should a frame arrive? | RxJS | commands, `switchMap`, `animationFrames`, `map`, inclusive `takeWhile` |
| Who watches and when does work stop? | RxJS | `shareReplay({ bufferSize: 1, refCount: true })`, subscriptions and teardown |
| How does the picture become visible? | View | Write the sampled SVG into the stage once per tick |

### The functional connection — the result can become the next input

A fish is a picture. Two fish beside one another also form a picture. We can put that entire school into a tank because the tank accepts a picture. No special case for a school is required.

In RxJS a number sequence is an Observable. Mapping each number gives another Observable. We can pass the result to a filter or use the whole workflow as a Branch. The operators do not need to know how the source was built.

| Functional idea | Pict-inspired expression | RxJS 7.8.2 expression |
| --- | --- | --- |
| Transform one description | `rotate(p, 90)` | `source$.pipe(map(f))` |
| Combine descriptions | `beside(10, a, b)` | `merge(a$, b$)` |
| Define an operation with an ordinary function | `p => sequence(p, reverse(p))` | `source$ => source$.pipe(map(double), filter(positive))` |
| Reuse part of a description | `stack(10, fish, fish)` | `merge(source$, source$)` |
| Interpret a description | Sample a picture at a cue, then draw it | Subscribe to receive notifications, then write to a sink |

These are parallels in **how we compose**, not equations between operations. Reusing a fish draws it twice. Merging the same on-demand source with itself can start two independent executions. Sharing is a separate policy. A sampled picture can be evaluated at an earlier cue in any order. An arbitrary live Observable cannot rewind events it never recorded.

A small law is more revealing than a longer vocabulary. For deterministic pictures in our model, reversing twice preserves the extents and every sampled frame, up to numerical rounding. For an RxJS sequence, mapping a pure one-argument identity function preserves its values and terminal notifications. Neither property promises that the resulting object has the same JavaScript reference as its input.

Both styles let us isolate business rules in pure functions. TypeScript also permits effects, and RxJS can express effects and state. We choose to keep the drawing description pure, take time from the player, and put DOM writes at the edge.

### A space box and a time box

A bounding box describes the space occupied by a picture for layout. The width and height can themselves change over time. A **time box** describes the sequence of presentation steps, called epochs. Pict’s duration counts epochs. Each epoch has an extent in seconds. We store the extents in milliseconds, matching the browser clock (§4.2).

At [5:01](https://www.youtube.com/watch?v=TyJv8ewUVvM&t=301s) the problem is reversal. A bare function of progress can tell us the angle at halfway. It cannot tell us if the trip took one second or two. Keep that information with the picture and a generic reversal becomes possible.

| Epoch | Progress | 2-second spin followed by its reverse |
| ---: | ---: | ---: |
| 0 | 0.25 | 90° |
| 0 | 1 | 360° |
| 1 | 0.25 | 270° |
| 1 | 1 | 0° |

A presenter may wait ten minutes between the two steps. The next movement still takes two seconds. In the lab **Step** plays one epoch, and **Play** advances automatically. Elapsed wall time between presses has no role in the picture.

Static shapes have one extent of zero. For side-by-side animation we align epoch zero, centre shorter motions in the longer epoch and hold the last frame of a shorter sequence. These choices follow the common case of §4.2.3. The prototype accepts only in-range cues. It omits Pict’s negative shifts, ghost padding and alternative alignment and sustain policies.

### How to replace a picture after composing it

Saving a function of time alone loses the recipe. Saving an Observable alone has a similar limitation. RxJS has no public operation that finds a particular fish inside an arbitrary projection and substitutes a new picture.

Our picture stores a sampling function, a list of extents, the declared inputs, and a function that knows how to rebuild the node. These inputs can form a directed acyclic graph because we can reuse a picture. Replacement follows **object identity**. The traversal uses a memo table, rebuilds changed ancestors once and returns unrelated objects unchanged. It leaves the original available for comparison. A function that silently captures a measurement in a closure can still be stale.

The paper distinguishes *findable children at this moment* from *replaceable dependencies across time* (§4.3, Fig. 2). We deliberately keep two simpler views. The dependency graph supports replacement. The sampled frame contains visible groups, each optionally carrying a key. Our Magic Move uses the keys, inspired by the Code Metal helper. It interpolates centre, scale and angle, fades unmatched groups and rejects ambiguous keys. In the lab a user-defined function, `swim`, bends the paths between those endpoints. A dashed connector looks up both leaders in each new frame. The talk at [10:48](https://www.youtube.com/watch?v=TyJv8ewUVvM&t=648s) and the paper (§3.6) show why it matters that users can author this operation themselves.

### Why one shared clock can still produce a wrong picture

Suppose the fish position equals the tick and a label reports ten times that number. The source emits 1 and then 2. Predict the next pair after `[1, 10]`.

| Construction | Pairs observed by the renderer |
| --- | --- |
| Split the same synchronous source into two projections and use `combineLatest` | `[1, 10]`, **`[2, 10]`**, `[2, 20]` |
| Compute both fields in one `map` | `[1, 10]`, `[2, 20]` |

The mixed pair is a real notification. Whether a browser paints it depends on the renderer. Sharing prevents duplicate producers, but it does not make two downstream deliveries atomic. `combineLatest` is useful for independent inputs when each change should be observed. For one drawing, we sample the whole picture at one cue. See the [executable counterexample](../test/picture.test.mjs).

### How playback ends

The player starts on connection. Each play command opens an on-demand Branch whose clock reports elapsed milliseconds. A seek, pause, replay or change of experiment supersedes the old Branch. We use `switchMap` for this policy. It is distinct from Pict’s `switch`, which orders epochs and which we name `sequence`. Reversal samples the picture in reverse order without collecting a history of frames.

A late clock tick can overshoot the deadline. Clamp to the final cue, emit it once and close that clock. Cancelling early never invents a final frame. The UI and renderer share the latest tick. When the last viewer disconnects the active clock is released. The player’s command input stays available after a completed step, so a presenter can resume later.

## 4 · Verification and limits

| Reference example | Prototype | Boundary |
| --- | --- | --- |
| [Static and moving pictures, 3:12](https://www.youtube.com/watch?v=TyJv8ewUVvM&t=192s) | SVG primitives, composition and changing bounds | A small vector surface. No rich text engine or slide export. |
| [Composition, 5:01](https://www.youtube.com/watch?v=TyJv8ewUVvM&t=301s) | Forward and reverse, staggered extents, step and seek | A subset of time-box policies. |
| [Replacement, 8:16](https://www.youtube.com/watch?v=TyJv8ewUVvM&t=496s) | Fixed and adaptive tanks, shared subpictures, animated replacement | Dependencies must be explicit. Arbitrary closures remain opaque. |
| [Magic Move, 10:48](https://www.youtube.com/watch?v=TyJv8ewUVvM&t=648s) | Match fish by key between layouts | Flat keyed groups. The line follows the leaders. General affine finders and graph routing remain open. |
| [Self-similarity, 11:26](https://www.youtube.com/watch?v=TyJv8ewUVvM&t=686s) | Recursively reuse one fish motif | Bounded depth for the browser. |
| [Evaluation steps, 11:43](https://www.youtube.com/watch?v=TyJv8ewUVvM&t=703s) | A small explicit expression with a replacement schedule | No Rhombus macros, general TypeScript parser or automatic evaluation of arbitrary source code. |

Our code is an independent experiment. It does not establish visual parity with every slide, run the Rhombus artifact, or benchmark large scenes. The functional core assumes trusted SVG supplied by the programmer. It is not an HTML sanitizer.

## 5 · What this gives our RxJS teaching work

For a future operator lesson, give each value a stable key and record a trace with virtual time. A single trace could drive two views. A timeline would show when values arrive. A second view would show the active Branch, waiting values and cancellation. A learner could pause just before a new source value and predict which Branch survives. Both views would inspect the same recorded facts.

This is also a design lesson for the RxJS Construction Engine. Keep the workflow description and the dependencies that justify it. Compile that description into executable RxJS. If a policy changes from queue to only latest, rebuild the affected description and check the resulting trace. A trace of observed outputs alone cannot tell us every decision that produced it. This is a proposed application, separate from the five implemented picture experiments.

### Implementation references

- [Rhombus Pict overview](https://docs.racket-lang.org/rhombus-pict/index.html) and [animated pictures](https://docs.racket-lang.org/rhombus-pict/animated-pict.html)
- RxJS 7.8.2 source for [animationFrames](https://github.com/ReactiveX/rxjs/blob/7.8.2/src/internal/observable/dom/animationFrames.ts), [switchMap](https://github.com/ReactiveX/rxjs/blob/7.8.2/src/internal/operators/switchMap.ts), [takeWhile](https://github.com/ReactiveX/rxjs/blob/7.8.2/src/internal/operators/takeWhile.ts) and [shareReplay](https://github.com/ReactiveX/rxjs/blob/7.8.2/src/internal/operators/shareReplay.ts)
- [Picture algebra](../src/picture.ts) · [Aquarium](../src/aquarium.ts) · [Player](../src/player.ts) · [Tests](../test) · [Repository home](../README.md)
