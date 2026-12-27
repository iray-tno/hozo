# What the Three.js studies share

The scenes on the landing site's `/three/` page each live in a package of their own,
under `examples/three-*`. This private package has what more than one of them needs,
and draws nothing by itself.

- `solid(faces, bevel)` makes a mesh of a closed solid from its flat faces, and
  throws when they leave a gap. The faces stay flat, so that two solids that fit
  still touch all over; only the shading turns over an edge, as if it had been eased
  with a plane.
- `GRAIN` and `LATTICE` are GLSL for wood all the way through. The colour is worked
  out from where a point is in the tree, so it runs on into whatever is cut.
- `createNoiseTexture()` and `createSoftTexture()` are the two images behind that and
  behind the haze. They are made in code, the same every time, and need no DOM.
- `@hozo/example-three-common/testing` tells the tests of a joint whether a point is
  in a solid, and whether two solids are in each other.

```sh
pnpm --filter @hozo/example-three-common test
```
