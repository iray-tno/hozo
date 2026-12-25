# Kumiko Three.js example

The lattice panel on the landing site's `/three/` page: thin strips of wood held
together without nails, and light behind the paper. The light crosses the panel,
and the three leaves in every triangle it reaches turn from one traditional
pattern into the next: *asanoha* (hemp leaf), *goma* (sesame), *kikko*
(tortoiseshell). This private example package owns the scene, not a public
library API.

```ts
const study = createKumikoScene()
study.fit(width, height) // the size of the view, whenever it changes
study.play(seconds) // once a frame: the panel sways and changes by itself
```

- `study.send(pattern, from?)` sends a pattern over the panel, from a point in the
  scene. `study.advance(seconds)` carries only that, without the sway or the next
  pattern, and returns whether anything is still moving.
- `study.show(pattern)` is the panel with that pattern in place and nothing
  moving, for a visitor who asked for less motion. Without one, it is the pattern
  that is on its way.
- `study.paper` is the one object a press can land on.
- `study.dispose()` releases geometries, materials and textures.
- `configureKumikoRenderer(renderer)` sets the colour space and tone mapping.

The scene never touches the DOM: its wood grain, paper and glow are `DataTexture`s
with the same pixels on every host. The strips, the leaves and the frame are
instanced, so 450 leaves are one draw call and the whole panel is six. There is
no shadow map. The light is one small texture that the paper shows and the wood
reads, so a leaf is lit by the paper beside it.

The landing page draws it with `@hozo/three/webgl`. Nothing here has been run on
React Native. The wood's light is a patch to `MeshStandardMaterial`'s shader, so
this is a GPU example and not one for Hozo's portable projection renderer.

```sh
pnpm --filter @hozo/example-three-kumiko test
pnpm --filter @hozo/landing dev
```
