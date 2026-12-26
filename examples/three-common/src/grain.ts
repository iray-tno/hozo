/** GLSL for a smooth random value anywhere, out of the texture that `createNoiseTexture` makes. */
export const LATTICE = `uniform sampler2D noise;
float lattice(vec3 p) {
  vec3 cell = floor(p);
  vec3 part = p - cell;
  part = part * part * (3.0 - 2.0 * part);
  vec2 uv = cell.xy + vec2(37.0, 17.0) * cell.z + part.xy;
  vec2 layers = texture2D(noise, (uv + 0.5) / 64.0).rg;
  return mix(layers.x, layers.y, part.z);
}`

/**
 * GLSL for the colour of wood that has its length along `x`, worked out from where a
 * point is in the tree: it runs on over the edges and into whatever has been cut.
 * `RINGS` is how many years there are to a unit, and `late` says how much of a point
 * is the dark wood that ends a year. Needs `LATTICE`.
 */
export const GRAIN = `vec3 grain(vec3 p, out float late) {
  vec2 heart = p.yz - vec2(-1.9, 0.7);
  heart += (vec2(lattice(vec3(p.x * 0.3, p.yz)), lattice(vec3(p.x * 0.3 + 9.0, p.zy))) - 0.5) * 0.34;
  float age = length(heart) * RINGS;
  float ring = fract(age);
  float blur = fwidth(age);
  late = smoothstep(0.35, 0.93, ring) * (1.0 - smoothstep(0.96 - blur, 1.0, ring));
  late *= 1.0 - smoothstep(0.3, 0.9, blur);
  float width = 0.75 + 0.5 * lattice(vec3(floor(age) * 0.7, 3.0, 1.0));
  float fibre = lattice(vec3(p.x * 2.2, p.yz * 70.0));
  fibre = mix(fibre, 0.5, smoothstep(0.4, 1.2, fwidth(p.y * 70.0) + fwidth(p.z * 70.0)));
  float cloud = lattice(vec3(p.x * 0.7 + 4.0, p.yz * 1.7));
  vec3 tint = mix(vec3(1.0), vec3(0.80, 0.60, 0.42), late * width * 0.62);
  return tint * (0.93 + 0.14 * fibre) * (0.9 + 0.2 * cloud);
}`
