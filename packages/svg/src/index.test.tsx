import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  FeBlend,
  FeColorMatrix,
  FeComponentTransfer,
  FeComposite,
  FeConvolveMatrix,
  FeDiffuseLighting,
  FeDisplacementMap,
  FeDistantLight,
  FeDropShadow,
  FeFlood,
  FeFuncA,
  FeFuncB,
  FeFuncG,
  FeFuncR,
  FeGaussianBlur,
  FeImage,
  FeMerge,
  FeMergeNode,
  FeMorphology,
  FeOffset,
  FePointLight,
  FeSpecularLighting,
  FeSpotLight,
  FeTile,
  FeTurbulence,
  Filter,
  Svg,
} from './index.tsx'

test('composition exports preserve the namespace ABI and ordered SVG filter graph', () => {
  for (const [name, component] of Object.entries({
    FeBlend,
    FeComposite,
    FeDropShadow,
    FeFlood,
    FeMerge,
    FeMergeNode,
    FeOffset,
  })) {
    assert.equal(Svg[name as keyof typeof Svg], component)
  }
  const html = renderToStaticMarkup(
    <Svg viewBox="0 0 40 40">
      <Svg.Defs>
        <Svg.Filter id="shadow" x="-30%" y="-30%" width="160%" height="160%">
          <Svg.FeGaussianBlur in="SourceAlpha" stdDeviation="2" result="blur" />
          <Svg.FeOffset in="blur" dx={2} dy={3} result="offset" />
          <Svg.FeFlood floodColor="#2563eb" floodOpacity={0.5} result="paint" />
          <Svg.FeComposite in="paint" in2="offset" operator="in" result="shadow" />
          <Svg.FeMerge>
            <Svg.FeMergeNode in="shadow" />
            <Svg.FeMergeNode in="SourceGraphic" />
          </Svg.FeMerge>
        </Svg.Filter>
        <Svg.Filter id="blend">
          <Svg.FeBlend in="SourceGraphic" in2="SourceAlpha" mode="multiply" />
        </Svg.Filter>
        <Svg.Filter id="compact">
          <Svg.FeDropShadow dx={2} dy={3} stdDeviation="2" floodColor="black" floodOpacity={0.5} />
        </Svg.Filter>
      </Svg.Defs>
      <Svg.Rect width={40} height={40} filter="url(#shadow)" />
    </Svg>,
  )
  assert.match(html, /<feOffset in="blur" dx="2" dy="3" result="offset">/)
  assert.match(html, /<feFlood flood-color="#2563eb" flood-opacity="0.5" result="paint">/)
  assert.match(html, /<feComposite in="paint" in2="offset" operator="in" result="shadow">/)
  assert.match(
    html,
    /<feMerge><feMergeNode in="shadow"><\/feMergeNode><feMergeNode in="SourceGraphic"><\/feMergeNode><\/feMerge>/,
  )
  assert.match(html, /<feBlend in="SourceGraphic" in2="SourceAlpha" mode="multiply">/)
  assert.match(
    html,
    /<feDropShadow dx="2" dy="3" stdDeviation="2" flood-color="black" flood-opacity="0.5">/,
  )
  assert.match(html, /filter="url\(#shadow\)"/)
})

test('filter fallback keeps chaining, bounds and correctly cased browser attributes', () => {
  assert.equal(Svg.Filter, Filter)
  assert.equal(Svg.FeColorMatrix, FeColorMatrix)
  assert.equal(Svg.FeGaussianBlur, FeGaussianBlur)
  const html = renderToStaticMarkup(
    <Svg viewBox="0 0 40 40">
      <Svg.Defs>
        <Svg.Filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
          <Svg.FeColorMatrix in="SourceGraphic" type="saturate" values="0" result="gray" />
          <Svg.FeGaussianBlur in="gray" stdDeviation="2 3" edgeMode="none" />
        </Svg.Filter>
      </Svg.Defs>
      <Svg.Rect width={40} height={40} filter="url(#soft)" />
    </Svg>,
  )
  assert.match(html, /<filter id="soft" x="-20%" y="-20%" width="140%" height="140%">/)
  assert.match(html, /<feColorMatrix in="SourceGraphic" type="saturate" values="0" result="gray">/)
  assert.match(html, /<feGaussianBlur in="gray" stdDeviation="2 3" edgeMode="none">/)
  assert.match(html, /filter="url\(#soft\)"/)
})

test('the namespace renders correctly cased intrinsic SVG elements', () => {
  const html = renderToStaticMarkup(
    <Svg viewBox="0 0 10 10">
      <Svg.Defs>
        <Svg.LinearGradient id="paint" />
      </Svg.Defs>
      <Svg.Rect width={10} height={10} fill="url(#paint)" />
      <Svg.TextPath href="#curve">label</Svg.TextPath>
    </Svg>,
  )
  assert.match(html, /^<svg /)
  assert.match(html, /<linearGradient /)
  assert.match(html, /<textPath /)
  assert.doesNotMatch(html, /lineargradient|textpath/)
})

test('Svg.Link is a secure semantic anchor with router intent', () => {
  const html = renderToStaticMarkup(
    <Svg viewBox="0 0 10 10">
      <Svg.Link href="https://example.com/detail" external replace prefetch>
        <Svg.Rect width={10} height={10} />
      </Svg.Link>
    </Svg>,
  )
  assert.match(html, /<a /)
  assert.match(html, /href="https:\/\/example.com\/detail"/)
  assert.match(html, /target="_blank"/)
  assert.match(html, /rel="noreferrer noopener"/)
  assert.match(html, /data-hozo-navigation-replace=""/)
  assert.match(html, /data-hozo-navigation-prefetch=""/)
})

test('a named Svg is an image with that name without the compiler, as with it', () => {
  const named = renderToStaticMarkup(
    <Svg viewBox="0 0 8 8" accessibilityLabel="Complete">
      <Svg.Circle cx={4} cy={4} r={3} />
    </Svg>,
  )
  assert.match(named, /^<svg role="img" aria-label="Complete" viewBox="0 0 8 8">/)
  assert.doesNotMatch(named, /accessibilityLabel/i)

  // A word inside: `img` would hide it, so the drawing is a named group,
  // as the compiler decides. So is anything this cannot see into.
  const worded = renderToStaticMarkup(
    <Svg viewBox="0 0 8 8" accessibilityLabel="Seal">
      <Svg.G>
        <Svg.Text x={0} y={6}>
          組
        </Svg.Text>
      </Svg.G>
    </Svg>,
  )
  assert.match(worded, /^<svg role="group" aria-label="Seal"/)
  function Opaque() {
    return <circle r={1} />
  }
  assert.match(
    renderToStaticMarkup(
      <Svg accessibilityLabel="Unknown">
        <Opaque />
      </Svg>,
    ),
    /^<svg role="group"/,
  )

  // No name, no role: what the compiled output does too.
  const unnamed = renderToStaticMarkup(<Svg viewBox="0 0 8 8" />)
  assert.equal(unnamed, '<svg viewBox="0 0 8 8"></svg>')
})

test('all 16 extended W3C SVG filter elements preserve namespace ABI and camelCase tags on Web', () => {
  for (const [name, component] of Object.entries({
    FeComponentTransfer,
    FeConvolveMatrix,
    FeDiffuseLighting,
    FeDisplacementMap,
    FeDistantLight,
    FeFuncA,
    FeFuncB,
    FeFuncG,
    FeFuncR,
    FeImage,
    FeMorphology,
    FePointLight,
    FeSpecularLighting,
    FeSpotLight,
    FeTile,
    FeTurbulence,
  })) {
    assert.equal(Svg[name as keyof typeof Svg], component)
  }

  const html = renderToStaticMarkup(
    <Svg viewBox="0 0 100 100">
      <Svg.Defs>
        <Svg.Filter id="extended">
          <Svg.FeTurbulence
            type="fractalNoise"
            baseFrequency="0.05"
            numOctaves={2}
            seed={3}
            result="noise"
          />
          <Svg.FeDisplacementMap
            in="SourceGraphic"
            in2="noise"
            scale={8}
            xChannelSelector="R"
            yChannelSelector="G"
            result="warped"
          />
          <Svg.FeMorphology in="warped" operator="dilate" radius="2" result="thick" />
          <Svg.FeConvolveMatrix
            in="thick"
            order="3 3"
            kernelMatrix="0 -1 0 -1 5 -1 0 -1 0"
            result="sharp"
          />
          <Svg.FeComponentTransfer in="sharp" result="toned">
            <Svg.FeFuncR type="linear" slope={1.1} intercept={0} />
            <Svg.FeFuncG type="gamma" amplitude={1} exponent={0.9} offset={0} />
            <Svg.FeFuncB type="table" tableValues="0 0.5 1" />
            <Svg.FeFuncA type="identity" />
          </Svg.FeComponentTransfer>
          <Svg.FeDiffuseLighting in="toned" surfaceScale={2} diffuseConstant={1} result="lit">
            <Svg.FeDistantLight azimuth={45} elevation={60} />
          </Svg.FeDiffuseLighting>
          <Svg.FeSpecularLighting
            in="lit"
            surfaceScale={2}
            specularConstant={1}
            specularExponent={20}
            result="spec"
          >
            <Svg.FePointLight x={20} y={20} z={40} />
          </Svg.FeSpecularLighting>
          <Svg.FeDiffuseLighting in="spec" surfaceScale={1} diffuseConstant={1} result="spot">
            <Svg.FeSpotLight
              x={10}
              y={10}
              z={40}
              pointsAtX={50}
              pointsAtY={50}
              pointsAtZ={0}
              limitingConeAngle={30}
            />
          </Svg.FeDiffuseLighting>
          <Svg.FeImage
            href="https://example.com/tex.png"
            preserveAspectRatio="xMidYMid meet"
            result="img"
          />
          <Svg.FeTile in="img" result="tiled" />
        </Svg.Filter>
      </Svg.Defs>
      <Svg.Rect width={100} height={100} filter="url(#extended)" />
    </Svg>,
  )

  for (const tag of [
    'feTurbulence',
    'feDisplacementMap',
    'feMorphology',
    'feConvolveMatrix',
    'feComponentTransfer',
    'feFuncR',
    'feFuncG',
    'feFuncB',
    'feFuncA',
    'feDiffuseLighting',
    'feDistantLight',
    'feSpecularLighting',
    'fePointLight',
    'feSpotLight',
    'feImage',
    'feTile',
  ]) {
    assert.match(html, new RegExp(`<${tag}\\b`), `missing <${tag}> in rendered SVG`)
  }
})
