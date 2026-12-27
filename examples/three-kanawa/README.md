# Kanawa-tsugi Three.js example

The joint on the landing site's `/three/` page: *kanawa-tsugi* (金輪継ぎ), which
makes one beam out of two timbers. Every timber here is the same solid, with the
same cut at both ends. The next one arrives, rolls over, is laid on the last and
slid home, and three blows drive the key in. Then the wood around the joint turns
to glass for a moment and shows how the two hold each other. This private example
package owns the scene, not a public library API.

```ts
const study = createKanawaScene()
study.fit(width, height) // the size of the view, whenever it changes
study.play(seconds) // once a frame: one timber after another, by itself
```

- `study.go(step)` runs on to a step: `cut`, `lay`, `slide` or `lock`.
  `study.advance(seconds)` carries only that and returns whether anything is still
  moving.
- `study.show(step)` is the step at once with nothing moving, for a visitor who
  asked for less motion. Without one, it is the step that is on its way.
- `study.lookInside(on)` turns the wood around the joint to glass, or back.
- `study.timbers` is the one object a press can land on.
- `study.dispose()` releases geometries, materials, textures and the shadow map.
- `configureKanawaRenderer(renderer)` sets the colour space, tone mapping and
  shadows.

The joint is a handful of numbers in `src/joint.ts`, in widths of the timber, and
there is no model file. They come from [a drawing][drawing] of a tested joint,
300 mm long in a timber 120 mm wide, with stubs of 15 mm and a hole of 30 mm for
the key; its slope is one in ten. The T of the stubs and the order of the steps
follow [JAANUS][jaanus], the dictionary of Japanese architecture. How wide the
stem of the T is, and that the key is tapered, are this example's own choice.

The tests do not compare the joint with a picture of itself. They fill the beam
with points and check that each is in one timber, and only one, or in the hole;
that nothing passes through anything on the way in; and that the timbers can still
slide apart without the key, and with it cannot move or turn at all.

The grain is worked out from where a point would be in the tree, so it runs on
over the edges and into every cut, and no two timbers have the same. That, the
light between the timbers and the glass are a patch to `MeshStandardMaterial`'s
shader. The scene never touches the DOM.

The landing page draws it with `@hozo/three/webgl`. Nothing here has been run on
React Native. This is a GPU example and not one for Hozo's portable projection
renderer.

```sh
pnpm --filter @hozo/example-three-kanawa test
pnpm --filter @hozo/landing dev
```

[drawing]: https://tenkaizulab.com/column/kanawa-tsugi/
[jaanus]: https://projects.mcah.columbia.edu/jaanus/node/3413
