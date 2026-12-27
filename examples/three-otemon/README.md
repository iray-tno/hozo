# Otemon splice Three.js example

The pillar on the landing site's `/three/` page. It stands at the main gate of Osaka
Castle, and its rotten foot was once cut away and replaced. Two faces of the new foot
end in a dovetail and two in a peak, so from outside there is no way that it could have
gone in. The scene walks around the pillar, takes an X-ray, and then lets the foot out
the way it went in. This private example package owns the scene, not a public library
API.

```ts
const study = createOtemonScene()
study.fit(width, height) // the size of the view, whenever it changes
study.play(seconds) // once a frame: around the pillar and into it, by itself
```

- `study.go(step)` goes straight to a step: `dovetail`, `peak` or `apart`, whichever
  way round is shorter. `study.advance(seconds)` carries only that and returns whether
  anything is still moving.
- `study.show(step)` is the step at once with nothing moving, for a visitor who asked
  for less motion. Without one, it is the step that is on its way.
- `study.xray(on)` puts the plate behind the joint and leaves it there, or takes it
  away.
- `study.post` is the one object a press can land on. It is not drawn, and takes in the
  gap between the two timbers when they are apart.
- `study.dispose()` releases geometries, materials, textures and the shadow map.
- `configureOtemonRenderer(renderer)` sets the colour space, tone mapping and shadows.

## The joint

[Tanaka Kensetsu][tanaka], whose predecessor did the repair, shows photographs of the
pillar and a drawing of the inside. The shape in `src/joint.ts` follows that drawing,
and its proportions are read off the photographs. The gate is from 1628, says the
[Japan Tourism Agency][mlit], and the repair from 1923, says [Core77][core77]. [Fine
Woodworking][fww] calls the joint the only known example of its time. How the foot had
gone in was a riddle until an X-ray in 1983.

The answer is a slant. Every face that could hold the foot runs along the same line, up
and to the back. The tests try 600 directions and find that the foot goes out along that
line and no other way. They also find what keeps it in once it stands on the ground: it
cannot come forward unless the pillar goes up.

This example's own choices are the length of the foot, the paving, and that the pillar
is what goes up. The sources only say that the foot was slid in from obliquely below. A
small notch at the back of the tongue is in the drawing and has been left out here.

## The X-ray

It is worked out from the joint in the scene, and is not a picture of the one from 1983.
The plate stands behind the pillar, and the wood in front of it is not drawn. Instead
the plate's shader follows each ray from the camera and adds up how much wood it goes
through, and how much of that is the dark wood that ends a year. For the foot that is
exact: `FOOT_PARTS` is the foot as three solids without a hollow, and a ray goes into
each of them once at most. On top of that come the faces of the joint, brighter where a
ray runs along them, because the gap between two timbers lets more through.

The grain is worked out from where a point would be in the tree, so the wood and its
X-ray have the same years. That, the light between the timbers and the weathering of the
old pillar are patches to `MeshStandardMaterial`'s shader. The scene never touches the
DOM.

The landing page draws it with `@hozo/three/webgl`. Nothing here has been run on React
Native. This is a GPU example and not one for Hozo's portable projection renderer.

```sh
pnpm --filter @hozo/example-three-otemon test
pnpm --filter @hozo/landing dev
```

[tanaka]: https://www.yokattanaka.net/craftsmanship/
[mlit]: https://www.mlit.go.jp/tagengo-db/R1-01759.html
[core77]: https://www.core77.com/posts/136894/Crazy-Japanese-Technique-for-Splicing-the-Bottom-of-a-Rotted-Column
[fww]: https://www.finewoodworking.com/2021/09/29/5-spectacular-japanese-joints
