# Kawai-tsugite Three.js example

The ring of timbers on the landing site's `/three/` page. All eight are the same
solid, with the same joint at both ends: *Kawai-tsugite* (河合継手), which Professor
Kawai devised in the 1970s or 80s. It joins two timbers straight on or around a
corner. The ring is a frame, then a chair, then a line around a cube, and it changes
from one to the next without ever coming apart. This private example package owns the
scene, not a public library API.

```ts
const study = createKawaiScene()
study.fit(width, height) // the size of the view, whenever it changes
study.play(seconds) // once a frame: one shape after another, by itself
```

- `study.go(shape)` changes the ring into a `frame`, a `chair` or a `cube`,
  whichever way round is shorter. `study.advance(seconds)` carries only that and
  returns whether anything is still moving.
- `study.show(shape)` is the shape at once with nothing moving, for a visitor who
  asked for less motion. Without one, it is the shape that is on its way.
- `study.keepOpen(on)` leaves the joints open from then on, or lets them close.
- `study.ring` is the one object a press can land on. It is not drawn, and takes in
  the middle of the ring.
- `study.dispose()` releases geometries, materials, textures and the shadow map.
- `configureKawaiRenderer(renderer)` sets the colour space, tone mapping and
  shadows.

## The joint

A joint fills a cube, and each timber has half of it. The diagonal of the cube is the
axis: around it are six wedges, and every other one belongs to the other timber. A
third of a turn puts the wedges back where they were, while the timber they belong to
goes off in another direction. The shape in `src/joint.ts` follows [the construction
in gihyo.jp][gihyo], which also says what the joint is not: it is not strong, and not
for a building that has to carry weight. The thin hole along the axis, where the wedges
would have no thickness left, is there as well.

## The ring

Putting this joint at both ends of a timber, on the same side, is this example's own
choice. The three shapes follow from it: the tests put eight such timbers together in
all 6561 ways, and every one that closes, with its eight joints in eight places, is one
of the three. They also find that no timber can be put into a ring last, and that no
two halves can be pushed together. The scene opens all the joints at once.

What a joint can do is slide along its diagonal and, once it is out, turn about it.
`src/ways.ts` has the way from each shape to the next, as four moments in between. A
random search found one that no timber blocks, and then it was changed little by little
until the timbers went about it more calmly. Between those moments `closed()` in
`src/ring.ts` works out the nearest ring that closes. The tests follow every joint and
every pair of timbers the whole way round, and check that no joint does anything else
and that no timber meets another.

The ring turns over as it changes, and nothing outside it does the turning, to within
ten degrees. It comes from what the timbers do, the way a falling cat turns.

The grain is worked out from where a point would be in the tree. That, the light in
the joints and what the floor shows of it are patches to `MeshStandardMaterial`'s
shader. The scene never touches the DOM.

The landing page draws it with `@hozo/three/webgl`. Nothing here has been run on
React Native. This is a GPU example and not one for Hozo's portable projection
renderer.

```sh
pnpm --filter @hozo/example-three-kawai test
pnpm --filter @hozo/landing dev
```

[gihyo]: https://gihyo.jp/article/2024/09/3dp-jungle-08
