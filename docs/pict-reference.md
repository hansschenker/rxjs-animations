# Reading Rhombus Pict through TypeScript

The [official Pict manual](https://docs.racket-lang.org/rhombus-pict/index.html) is the reference for the language. The mappings below describe our experiment. The TypeScript names are local to this project. RxJS supplies the player.

| Start in the manual | Ask this question | Find it here | What we leave out |
| --- | --- | --- | --- |
| [Objects](https://docs.racket-lang.org/rhombus-pict/pict.html) | What does a picture know? | `Picture`, `Frame`, `at({ epoch, n })` | Baselines, ink bounds, general drawing contexts |
| [Constructors](https://docs.racket-lang.org/rhombus-pict/shape.html) | What is a primitive? | `shape` and `still`, used by `fish` and `urchin` | Rich text and bitmap management |
| [Combiners](https://docs.racket-lang.org/rhombus-pict/combine.html) | How do parts share space? | `beside`, `stack`, `overlay` | Alignment options, tables and explicit pinning |
| [Animation](https://docs.racket-lang.org/rhombus-pict/animated-pict.html) | When does each part move? | `extents.length` counts epochs, `extents[i]` is milliseconds | Other time-box padding and sustain choices |
| [Animators](https://docs.racket-lang.org/rhombus-pict/animate.html) | Can a static layout work over time? | `animate`, `snapshot` and `lift` (our counterpart to `animate_map`) | A snapshot here freezes a frame and drops its original dependency graph |
| [Combiners](https://docs.racket-lang.org/rhombus-pict/combine.html) | How do we concatenate epochs? | Pict `switch` corresponds to our `sequence` | Splicing and arbitrary overlap |
| [Identity](https://docs.racket-lang.org/rhombus-pict/identity.html) | What can be located, and what can be replaced? | `keyed` groups for locating, object references for replacing | Persistent Pict identities and laundering |
| [Rebuilds](https://docs.racket-lang.org/rhombus-pict/rebuild.html) | Can changing a child change its parent? | `rebuildable`, `replace`, a memo table per traversal | Config transforms and identity preservation across successive edits |
| [Finders](https://docs.racket-lang.org/rhombus-pict/find.html) | Where is this fish now? | `find(frame, key)` gives a visible group’s pose | Nested paths, corners and baselines |
| [Animators](https://docs.racket-lang.org/rhombus-pict/animate.html) | How do we move between two arrangements? | `magicMove` matches unique keys on two endpoint frames | General matching of shared nested children |
| [Code as picts](https://docs.racket-lang.org/rhombus-pict/rhombus.html) | Can code become part of a drawing? | `reductions()` composes pieces of text with pictures | Rhombus syntax facilities and the talk’s custom evaluation macro |

## Two details worth trying

**Change the speed without changing a picture.** In the Reversal experiment choose 0.5×. The two-second epoch takes four seconds of wall time. Its midpoint still has the same angle. This is a playback policy.

**Change the picture without changing the player.** In [the aquarium](../src/aquarium.ts) replace the growing urchin with `spin(fish(), 2000)`. At quarter progress the fish’s width and height exchange places. The adaptive tank will be taller than it is wide. This is a layout rule.

Pict now documents `magic_move` among its animators. The [paper demonstration](https://github.com/oflatt/pict-demo/blob/bb7c15631f0e71a3001b8ce44354669fb09f90d5/magic_move.rhm) deliberately defines it again using lower-level operations. We followed that teaching choice. A useful test of any DSL is whether its users can add a missing operation without changing the player.

[Read the analysis](pict-and-rxjs.md) · [Study the implementation](../src/picture.ts) · [Return to the lab](../README.md)
