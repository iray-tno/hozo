# Kumihimo Three.js example

The cord on the landing site's `/three/` page: *kumihimo* (組紐), silk braided into
a round cord of eight strands. Two strands at a time cross over the middle, and
the cord turns as it grows. Every so often silk of other colours comes in along
the strands, and another pattern begins under the first. This private example
package owns the scene, not a public library API.

```ts
const study = createKumihimoScene()
study.fit(width, height) // the size of the view, whenever it changes
study.play(seconds) // once a frame: one pattern after another, by itself
```

- `study.go(pattern)` braids on in the silk of a pattern, `dots`, `swirl` or
  `stripes`, until it can be seen on the cord. `study.advance(seconds)` carries
  only that and returns whether anything is still moving.
- `study.show(pattern)` is a cord of that pattern at once with nothing moving, for
  a visitor who asked for less motion. Without one, it is the pattern on its way.
- `study.lookThrough(on)` draws the silk out to threads, so that the way each
  strand takes through the cord can be seen, or makes it full again.
- `study.cord` is the one object a press can land on.
- `study.dispose()` releases geometries, materials, textures and the shadow map.
- `configureKumihimoRenderer(renderer)` sets the colour space, tone mapping and
  shadows.

## Where the braid comes from

The moves are those of [a printed pattern][pattern] for a braiding disc with 32
numbered slots: 5 to 19 and 21 to 3, then 29 to 11 and 13 to 27, and so on by the
same rule. So are the colours of the dots and the swirl, as far as which strands
share one; the stripes are this example's own.

Nothing in it says what shape the strands then have. That was worked out once, on
a computer: eight strands laid out by those moves and pulled tight, without
passing through each other. Each ends up as hardly more than one turn of a coil in
every four steps, linked with its two neighbours and with nothing else, and the
cord advances 70 degrees and about an eighth of its thickness a step. In the
photographs of the pattern it is 65 to 69 degrees. `src/braid.ts` has the coil as
a formula, with the numbers that keep the strands furthest apart.

So the tests can ask about the braid itself and do not compare it with a picture:
that the moves are the printed ones and never put two strands in one slot, how
often each two strands go round each other, and that at no moment one passes
through another.

## How it is drawn

A strand is a line of points, and a small texture holds all eight lines. That is
all that changes in a frame. The vertex shader makes the tubes around them, and
the fragment shader the threads and their shine; both are a patch to
`MeshStandardMaterial`. The scene never touches the DOM.

The landing page draws it with `@hozo/three/webgl`. Nothing here has been run on
React Native. This is a GPU example and not one for Hozo's portable projection
renderer.

```sh
pnpm --filter @hozo/example-three-kumihimo test
pnpm --filter @hozo/landing dev
```

[pattern]: https://www.amuuse.jp/recipe/AMU-814.pdf
