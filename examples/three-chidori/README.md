# Chidori-goshi Three.js example

The lattice on the landing site's `/three/` page: *chidori-goshi* (千鳥格子), solid
wooden bars that go over and under each other like the threads of a cloth. The bars
across are moved out of line, some to the front and the others to the back, the next
upright bar slides in between them, and they close on it. One pattern follows the
other. This private example package owns the scene, not a public library API.

```ts
const study = createChidoriScene()
study.fit(width, height) // the size of the view, whenever it changes
study.play(seconds) // once a frame: one pattern after another, by itself
```

- `study.go(pattern)` weaves on, in a hurry, until a full one of `plain`, `hozo` or
  `houndstooth` can be seen. `study.advance(seconds)` carries only that and returns
  whether anything is still moving.
- `study.show(pattern)` is a lattice of that pattern at once with nothing moving, for
  a visitor who asked for less motion. Without one, it is the pattern on its way.
- `study.cutOpen(on)` saws the lattice through along the bar in the middle and looks
  into it from above, or makes it whole again. It is woven on all the same.
- `study.lattice` is the one object a press can land on.
- `study.dispose()` releases geometries, materials, textures and the shadow map.
- `configureChidoriRenderer(renderer)` sets the colour space, tone mapping and
  shadows.

## How wood can be woven

Where two bars cross, both are notched, each on the side of the other one. Were the
notches half as deep as the bars, they would fill the crossing, and nothing could be
moved: the bars could only be laid on top of each other. These are two thirds deep.
What is left of both bars then takes up two thirds of the crossing, and a third of
nothing stays between them, hidden in the finished lattice.

By that third a bar across can be moved out of line, to the front or to the back.
Those that the next upright bar goes in front of are pushed back by it, the others
are pulled out, and between them there is room for the bar at its full depth. That is
the shed of a loom, and as on a loom any pattern will do as long as every bar has
others on both sides of it. `src/weave.ts` has the patterns, and `src/loom.ts` the
motion.

That was worked out here and is no description of how a carpenter does it. The tests
hold it to the wood: they put the bars together from the pieces that are drawn and
look in every pattern, and at every change from one to the next, whether one bar is
ever in another. None is, and with notches of half the depth they would be.

## How it is drawn

A bar is a row of pieces, from one notch to the next. There are five kinds of them,
each an `InstancedMesh`, and the CPU places all 1361 of them again in every frame, so
that the tests can read what a visitor sees. The grain is worked out in the fragment
shader from where a point is in its bar. The same shader leaves away what is above
the saw. Where it then looks at the far side of a bar from within, it shows the wood
at the cut instead, which is why no piece may have a face inside a bar. The scene
never touches the DOM.

The landing page draws it with `@hozo/three/webgl`. Nothing here has been run on
React Native. This is a GPU example and not one for Hozo's portable projection
renderer.

```sh
pnpm --filter @hozo/example-three-chidori test
pnpm --filter @hozo/landing dev
```
