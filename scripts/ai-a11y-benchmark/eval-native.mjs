/**
 * Independent React Native accessibility evaluator for the AI screen benchmark (#3044).
 *
 * Compiles:
 *   - `native-plain` with esbuild TSX against a neutral React Native host stand-in
 *   - `native-hozo`  with `@hozo/metro` (`generateCandidateModule` + `transformHozoSource`)
 *                    and esbuild TSX against the EXACT SAME neutral React Native host stand-in
 *
 * Renders into `react-test-renderer` and audits the rendered host tree using
 * 9 independent React Native Accessibility API / WCAG 2.2 / HIG / TalkBack rules
 * with zero Hozo diagnostics in the score.
 *
 * Also supports `--smoke <workspaceDir> <arm>` for `check.mjs` inside native
 * workspaces (verifies compile + mount without running the benchmark scorer).
 */

import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { resolveRepoPackageFile } from './workspaces.mjs'

let cachedReact
let cachedTestRenderer
let cachedEsbuild
let cachedHozoNativeDeps

async function loadCoreDeps() {
  if (!cachedReact) {
    const reactEntry = resolveRepoPackageFile('react')
    const mod = await import(pathToFileURL(reactEntry).href)
    cachedReact = mod.default ?? mod
  }
  if (!cachedTestRenderer) {
    const rtrEntry = resolveRepoPackageFile('react-test-renderer')
    const mod = await import(pathToFileURL(rtrEntry).href)
    cachedTestRenderer = mod.default ?? mod
  }
  if (!cachedEsbuild) {
    const esbuildEntry = resolveRepoPackageFile('esbuild')
    cachedEsbuild = await import(pathToFileURL(esbuildEntry).href)
  }
  return { React: cachedReact, TestRenderer: cachedTestRenderer, esbuild: cachedEsbuild }
}

async function loadHozoNativeDeps() {
  if (!cachedHozoNativeDeps) {
    const [compilerMod, manifestMod, sourcesMod, tailwindMod, metroMod] = await Promise.all([
      import(pathToFileURL(resolveRepoPackageFile('@hozo/compiler')).href),
      import(pathToFileURL(resolveRepoPackageFile('@hozo/compiler/manifest')).href),
      import(pathToFileURL(resolveRepoPackageFile('@hozo/compiler/sources')).href),
      import(pathToFileURL(resolveRepoPackageFile('@hozo/tailwind')).href),
      import(pathToFileURL(resolveRepoPackageFile('@hozo/metro')).href),
    ])
    cachedHozoNativeDeps = {
      createCompiler: compilerMod.createCompiler,
      dependencyTextForwarding: manifestMod.dependencyTextForwarding,
      dependencyControlNames: manifestMod.dependencyControlNames,
      DEFAULT_PRIMITIVE_SOURCES: sourcesMod.DEFAULT_PRIMITIVE_SOURCES,
      loadProjectTheme: tailwindMod.loadProjectTheme,
      candidateModulePath: metroMod.candidateModulePath,
      generateCandidateModule: metroMod.generateCandidateModule,
      transformHozoSource: metroMod.transformHozoSource,
      modularizeHozoImports: metroMod.modularizeHozoImports,
    }
  }
  return cachedHozoNativeDeps
}

function flattenStyle(style) {
  if (!style) return {}
  if (Array.isArray(style)) {
    const merged = {}
    for (const entry of style) {
      Object.assign(merged, flattenStyle(entry))
    }
    return merged
  }
  if (typeof style === 'object') return { ...style }
  return {}
}

/**
 * Creates a neutral React Native host module backed by `React.createElement`
 * over standard RN host tags. Shared identically between `native-plain` and
 * `native-hozo`.
 */
function createNeutralReactNativeHost(React, state) {
  const host = (name) => {
    const Component = React.forwardRef(function HostComponent(props, ref) {
      return React.createElement(name, { ...props, ref }, props.children)
    })
    Component.displayName = name
    return Component
  }

  const View = host('View')
  const Text = host('Text')
  const TextInput = host('TextInput')
  const Image = host('Image')
  const ScrollView = host('ScrollView')
  const SafeAreaView = host('SafeAreaView')
  const KeyboardAvoidingView = host('KeyboardAvoidingView')
  const ActivityIndicator = host('ActivityIndicator')
  const TouchableOpacity = host('TouchableOpacity')
  const TouchableHighlight = host('TouchableHighlight')
  const TouchableWithoutFeedback = host('TouchableWithoutFeedback')
  const RefreshControl = host('RefreshControl')
  const StatusBar = host('StatusBar')
  const Switch = host('Switch')
  const Button = host('Button')

  const Pressable = React.forwardRef(function Pressable(props, ref) {
    const { children, style, ...rest } = props
    const interactionState = { pressed: false, hovered: false, focused: false }
    const resolvedStyle = typeof style === 'function' ? style(interactionState) : style
    const resolvedChildren = typeof children === 'function' ? children(interactionState) : children
    return React.createElement(
      'Pressable',
      { ...rest, style: resolvedStyle, ref },
      resolvedChildren,
    )
  })

  const Modal = function Modal(props) {
    if (props.visible === false) return null
    return React.createElement('Modal', props, props.children)
  }

  const FlatList = React.forwardRef(function FlatList(props, ref) {
    const {
      data = [],
      renderItem,
      keyExtractor,
      ListHeaderComponent,
      ListFooterComponent,
      ListEmptyComponent,
      ItemSeparatorComponent,
      ...rest
    } = props
    const renderSlot = (slot) => {
      if (!slot) return null
      return typeof slot === 'function' ? React.createElement(slot) : slot
    }
    const items = Array.isArray(data) ? data : []
    const renderedItems =
      items.length === 0
        ? renderSlot(ListEmptyComponent)
        : items.map((item, index) => {
            const key = keyExtractor
              ? keyExtractor(item, index)
              : (item?.key ?? item?.id ?? String(index))
            const el = renderItem
              ? renderItem({
                  item,
                  index,
                  separators: { highlight() {}, unhighlight() {}, updateProps() {} },
                })
              : null
            return React.createElement(
              React.Fragment,
              { key },
              el,
              index < items.length - 1 && ItemSeparatorComponent
                ? React.createElement(ItemSeparatorComponent)
                : null,
            )
          })
    return React.createElement(
      'FlatList',
      { ...rest, ref },
      renderSlot(ListHeaderComponent),
      renderedItems,
      renderSlot(ListFooterComponent),
    )
  })

  const SectionList = React.forwardRef(function SectionList(props, ref) {
    const {
      sections = [],
      renderItem,
      renderSectionHeader,
      keyExtractor,
      ListHeaderComponent,
      ListFooterComponent,
      ListEmptyComponent,
      ...rest
    } = props
    const renderSlot = (slot) => {
      if (!slot) return null
      return typeof slot === 'function' ? React.createElement(slot) : slot
    }
    const content =
      sections.length === 0
        ? renderSlot(ListEmptyComponent)
        : sections.map((section, sIdx) =>
            React.createElement(
              React.Fragment,
              { key: section.key ?? section.title ?? String(sIdx) },
              renderSectionHeader ? renderSectionHeader({ section }) : null,
              (section.data ?? []).map((item, iIdx) => {
                const key = keyExtractor ? keyExtractor(item, iIdx) : `${sIdx}-${iIdx}`
                return React.createElement(
                  React.Fragment,
                  { key },
                  renderItem
                    ? renderItem({
                        item,
                        index: iIdx,
                        section,
                        separators: { highlight() {}, unhighlight() {}, updateProps() {} },
                      })
                    : null,
                )
              }),
            ),
          )
    return React.createElement(
      'SectionList',
      { ...rest, ref },
      renderSlot(ListHeaderComponent),
      content,
      renderSlot(ListFooterComponent),
    )
  })

  class AnimatedValue {
    constructor(value) {
      this._value = value
    }
    setValue(v) {
      this._value = v
    }
    interpolate() {
      return this
    }
    addListener() {
      return '1'
    }
    removeListener() {}
    removeAllListeners() {}
    stopAnimation(cb) {
      cb?.(this._value)
    }
  }

  const noopAnim = () => ({
    start(cb) {
      cb?.({ finished: true })
    },
    stop() {},
    reset() {},
  })

  const Animated = {
    View,
    Text,
    Image,
    ScrollView,
    FlatList,
    Value: AnimatedValue,
    ValueXY: AnimatedValue,
    timing: noopAnim,
    spring: noopAnim,
    decay: noopAnim,
    parallel: noopAnim,
    sequence: noopAnim,
    stagger: noopAnim,
    loop: noopAnim,
    event: () => () => {},
    createAnimatedComponent: (Comp) => Comp,
  }

  return {
    View,
    Text,
    Pressable,
    TouchableOpacity,
    TouchableHighlight,
    TouchableWithoutFeedback,
    Button,
    Switch,
    TextInput,
    Image,
    ScrollView,
    FlatList,
    SectionList,
    Modal,
    SafeAreaView,
    KeyboardAvoidingView,
    ActivityIndicator,
    RefreshControl,
    StatusBar,
    Animated,
    StyleSheet: {
      create: (styles) => styles,
      flatten: flattenStyle,
      compose: (a, b) => [a, b],
      hairlineWidth: 1,
      absoluteFill: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
      absoluteFillObject: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
    },
    Platform: {
      OS: 'ios',
      Version: '18.0',
      isPad: false,
      isTV: false,
      select: (specifics) => specifics.ios ?? specifics.native ?? specifics.default,
    },
    AccessibilityInfo: {
      announceForAccessibility(message) {
        state.announcements.push(String(message))
      },
      announceForAccessibilityWithOptions(message) {
        state.announcements.push(String(message))
      },
      isScreenReaderEnabled: async () => false,
      isReduceMotionEnabled: async () => false,
      isBoldTextEnabled: async () => false,
      isInvertColorsEnabled: async () => false,
      isGrayscaleEnabled: async () => false,
      isReduceTransparencyEnabled: async () => false,
      isAccessibilityServiceEnabled: async () => false,
      prefersCrossFadeTransitions: async () => false,
      getRecommendedTimeoutMillis: async (ms) => ms,
      addEventListener: () => ({ remove() {} }),
      setAccessibilityFocus() {},
    },
    Appearance: {
      getColorScheme: () => state.colorScheme,
      setColorScheme(next) {
        state.colorScheme = next ?? 'light'
      },
      addChangeListener: () => ({ remove() {} }),
    },
    useColorScheme: () => state.colorScheme,
    useWindowDimensions: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
    Dimensions: {
      get: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }),
      addEventListener: () => ({ remove() {} }),
    },
    PixelRatio: {
      get: () => 3,
      getFontScale: () => 1,
      roundToNearestPixel: (n) => Math.round(n),
    },
    Alert: {
      alert(title, message) {
        state.alerts.push({ title, message })
      },
    },
    Linking: {
      openURL: async () => {},
      canOpenURL: async () => true,
      addEventListener: () => ({ remove() {} }),
    },
    Keyboard: {
      dismiss() {},
      metrics: () => undefined,
      isVisible: () => false,
      addListener: () => ({ remove() {} }),
    },
    BackHandler: {
      addEventListener: () => ({ remove() {} }),
      exitApp() {},
    },
    AppState: {
      currentState: 'active',
      addEventListener: () => ({ remove() {} }),
    },
    ActionSheetIOS: {
      showActionSheetWithOptions() {},
    },
    Easing: {
      linear: (t) => t,
      ease: (t) => t,
      quad: (t) => t * t,
      cubic: (t) => t * t * t,
      bezier: () => (t) => t,
      in: (fn) => fn,
      out: (fn) => fn,
      inOut: (fn) => fn,
    },
    unstable_TextAncestorContext: React.createContext(false),
    I18nManager: {
      isRTL: false,
      allowRTL() {},
      forceRTL() {},
    },
    PanResponder: {
      create: () => ({ panHandlers: {} }),
    },
    LayoutAnimation: {
      configureNext() {},
      Presets: { easeInEaseOut: {}, linear: {}, spring: {} },
    },
    UIManager: {
      setLayoutAnimationEnabledExperimental() {},
      measure() {},
    },
    Share: {
      share: async () => ({ action: 'sharedAction' }),
    },
    findNodeHandle: () => null,
  }
}

const RN_HOST_VIRTUAL_SOURCE = `
const rn = globalThis.__hozoBenchRnHost;
export const View = rn.View;
export const Text = rn.Text;
export const Pressable = rn.Pressable;
export const TouchableOpacity = rn.TouchableOpacity;
export const TouchableHighlight = rn.TouchableHighlight;
export const TouchableWithoutFeedback = rn.TouchableWithoutFeedback;
export const Button = rn.Button;
export const Switch = rn.Switch;
export const TextInput = rn.TextInput;
export const Image = rn.Image;
export const ScrollView = rn.ScrollView;
export const FlatList = rn.FlatList;
export const SectionList = rn.SectionList;
export const Modal = rn.Modal;
export const SafeAreaView = rn.SafeAreaView;
export const KeyboardAvoidingView = rn.KeyboardAvoidingView;
export const ActivityIndicator = rn.ActivityIndicator;
export const RefreshControl = rn.RefreshControl;
export const StatusBar = rn.StatusBar;
export const Animated = rn.Animated;
export const StyleSheet = rn.StyleSheet;
export const Platform = rn.Platform;
export const AccessibilityInfo = rn.AccessibilityInfo;
export const Appearance = rn.Appearance;
export const useColorScheme = rn.useColorScheme;
export const useWindowDimensions = rn.useWindowDimensions;
export const Dimensions = rn.Dimensions;
export const PixelRatio = rn.PixelRatio;
export const Alert = rn.Alert;
export const Linking = rn.Linking;
export const Keyboard = rn.Keyboard;
export const BackHandler = rn.BackHandler;
export const AppState = rn.AppState;
export const ActionSheetIOS = rn.ActionSheetIOS;
export const Easing = rn.Easing;
export const unstable_TextAncestorContext = rn.unstable_TextAncestorContext;
export const I18nManager = rn.I18nManager;
export const PanResponder = rn.PanResponder;
export const LayoutAnimation = rn.LayoutAnimation;
export const UIManager = rn.UIManager;
export const Share = rn.Share;
export const findNodeHandle = rn.findNodeHandle;
export default rn;
`

const SVG_HOSTS = ['Svg', 'G', 'Path', 'Circle', 'Ellipse', 'Line', 'Polygon', 'Polyline', 'Rect']

/**
 * Bundles `src/Screen.tsx` for Node evaluation using esbuild + (for `hozo` arm)
 * `@hozo/metro`'s `generateCandidateModule` and `transformHozoSource`.
 */
async function bundleNativeScreen(workspaceDir, arm) {
  const { esbuild } = await loadCoreDeps()
  const outDir = path.join(workspaceDir, '.bench-eval')
  mkdirSync(outDir, { recursive: true })
  const outFile = path.join(
    outDir,
    `screen-${Date.now()}-${Math.random().toString(36).slice(2)}.mjs`,
  )

  let compiler
  let transformHozoSourceFn
  let modularizeHozoImports
  let resolvedCandidateModulePath

  if (arm === 'hozo') {
    const hozo = await loadHozoNativeDeps()
    transformHozoSourceFn = hozo.transformHozoSource
    modularizeHozoImports = hozo.modularizeHozoImports
    resolvedCandidateModulePath = hozo.candidateModulePath(workspaceDir)
    const cssRel = existsSync(path.join(workspaceDir, 'src/theme.css'))
      ? 'src/theme.css'
      : undefined
    await hozo.generateCandidateModule(workspaceDir, { css: cssRel })
    const theme = await hozo.loadProjectTheme(workspaceDir, {
      css: cssRel,
      fresh: true,
      warn: () => {},
    })
    compiler = hozo.createCompiler(theme, hozo.DEFAULT_PRIMITIVE_SOURCES)
    compiler.setTextForwarding(hozo.dependencyTextForwarding(workspaceDir).modules)
    compiler.setControlNames(hozo.dependencyControlNames(workspaceDir).modules)
  }

  const plugins = [
    {
      name: 'neutral-react-native-host',
      setup(build) {
        build.onResolve({ filter: /^react-native$/ }, () => ({
          path: 'react-native',
          namespace: 'bench-rn-host',
        }))
        build.onLoad({ filter: /.*/, namespace: 'bench-rn-host' }, () => ({
          contents: RN_HOST_VIRTUAL_SOURCE,
          loader: 'js',
        }))
        build.onResolve({ filter: /^react-native\/.+/ }, (args) => ({
          path: args.path,
          namespace: 'bench-rn-subpath',
        }))
        build.onLoad({ filter: /.*/, namespace: 'bench-rn-subpath' }, () => ({
          contents: 'export default function rnInternalStub() { return () => null }\n',
          loader: 'js',
        }))
        // Native code, as `react-native` is. `@hozo/ui`'s Button draws its icon
        // with it.
        build.onResolve({ filter: /^react-native-svg$/ }, () => ({
          path: 'react-native-svg',
          namespace: 'bench-svg-host',
        }))
        build.onLoad({ filter: /.*/, namespace: 'bench-svg-host' }, () => ({
          contents: SVG_HOSTS.map((name) => `export const ${name} = '${name}'`).join('\n'),
          loader: 'js',
        }))
        // Prefer `.native.tsx` / `.native.ts` for source imports (never redirecting a
        // compiled `.native.js` module back to itself on `export * from './index.js'`).
        build.onResolve({ filter: /^\./ }, (args) => {
          if (!args.resolveDir || args.path.endsWith('.js') || args.path.endsWith('.mjs')) {
            return null
          }
          const base = path.resolve(args.resolveDir, args.path)
          const stripped = base.replace(/\.(?:tsx|ts|jsx)$/, '')
          for (const ext of ['.native.tsx', '.native.ts', '.native.jsx']) {
            const candidate = stripped + ext
            if (candidate !== args.importer && existsSync(candidate)) {
              return { path: candidate }
            }
          }
          return null
        })
      },
    },
  ]

  if (arm === 'hozo') {
    plugins.push({
      name: 'hozo-metro-transform',
      setup(build) {
        // Resolve the workspace candidate module directly even across drives on Windows.
        build.onResolve({ filter: /candidates\.native\.js$/ }, () => ({
          path: resolvedCandidateModulePath,
        }))
        build.onLoad({ filter: /\.(?:tsx|jsx)$/ }, (args) => {
          const source = readFileSync(args.path, 'utf8')
          const rewritten = transformHozoSourceFn(source, args.path, workspaceDir, compiler)
          return {
            // As Metro does: `@hozo/svg`'s entry would load Skia.
            contents: modularizeHozoImports(rewritten ?? source, args.path),
            loader: args.path.endsWith('.tsx') ? 'tsx' : 'jsx',
          }
        })
      },
    })
  }

  await esbuild.build({
    entryPoints: [path.join(workspaceDir, 'src/Screen.tsx')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    jsx: 'automatic',
    outfile: outFile,
    conditions: ['react-native', 'import', 'default'],
    external: ['react', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
    resolveExtensions: [
      '.native.tsx',
      '.native.ts',
      '.native.jsx',
      '.native.js',
      '.tsx',
      '.ts',
      '.jsx',
      '.js',
      '.json',
    ],
    logLevel: 'silent',
    plugins,
  })

  return outFile
}

// ---------- Independent RN accessibility tree auditor ----------

const INTERACTIVE_HOST_TYPES = new Set([
  'Pressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
  'Button',
  'Switch',
])

const PRESSABLE_HOST_TYPES = new Set([
  'Pressable',
  'TouchableOpacity',
  'TouchableHighlight',
  'TouchableWithoutFeedback',
])

const INTERACTIVE_ROLES = new Set([
  'button',
  'link',
  'checkbox',
  'switch',
  'radio',
  'tab',
  'menuitem',
  'combobox',
  'adjustable',
  'slider',
  'search',
  'searchbox',
])

const STATEFUL_ROLES = new Set(['checkbox', 'switch', 'radio', 'tab'])

function getRole(props) {
  const raw = props?.role ?? props?.accessibilityRole
  return typeof raw === 'string' ? raw.toLowerCase() : null
}

function isHiddenFromA11y(props) {
  return Boolean(
    props?.accessibilityElementsHidden === true ||
      props?.['aria-hidden'] === true ||
      props?.importantForAccessibility === 'no-hide-descendants',
  )
}

function collectVisibleText(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(collectVisibleText).filter(Boolean).join(' ')
  if (typeof node === 'object') {
    if (isHiddenFromA11y(node.props)) return ''
    return collectVisibleText(node.children)
  }
  return ''
}

function getAccessibleName(node) {
  const p = node.props ?? {}
  for (const candidate of [p.accessibilityLabel, p['aria-label'], p.alt, p.title]) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) return candidate.trim()
  }
  if (typeof p.accessibilityLabelledBy === 'string' && p.accessibilityLabelledBy.trim()) {
    return `[labelledby:${p.accessibilityLabelledBy}]`
  }
  if (typeof p['aria-labelledby'] === 'string' && p['aria-labelledby'].trim()) {
    return `[labelledby:${p['aria-labelledby']}]`
  }
  const text = collectVisibleText(node.children).replace(/\s+/g, ' ').trim()
  return text
}

function describeNode(node) {
  const role = getRole(node.props)
  const name = getAccessibleName(node).slice(0, 40)
  return `${node.type}${role ? `[role=${role}]` : ''}${name ? `("${name}")` : ''}`
}

function effectiveDimension(styleObj, dim, minDim, hitSlop) {
  const raw = typeof styleObj[dim] === 'number' ? styleObj[dim] : null
  if (raw === null) return null
  const minVal = typeof styleObj[minDim] === 'number' ? styleObj[minDim] : 0
  let slop = 0
  if (typeof hitSlop === 'number') {
    slop = hitSlop * 2
  } else if (hitSlop && typeof hitSlop === 'object') {
    slop =
      dim === 'width'
        ? (Number(hitSlop.left) || 0) + (Number(hitSlop.right) || 0)
        : (Number(hitSlop.top) || 0) + (Number(hitSlop.bottom) || 0)
  }
  return Math.max(raw, minVal) + slop
}

function containsModalBarrier(node) {
  if (!node || typeof node !== 'object') return false
  const p = node.props ?? {}
  if (p.accessibilityViewIsModal === true || p['aria-modal'] === true) return true
  if (Array.isArray(node.children)) {
    return node.children.some((child) => containsModalBarrier(child))
  }
  return false
}

/**
 * Walks a rendered React Native host JSON tree and evaluates 8 static/structural
 * accessibility rules (rule 9 `rn-silent-dynamic-feedback` is evaluated across
 * interactive probes).
 */
export function auditNativeHostTree(rootJson) {
  const findings = []
  let hasHeading = false
  let interactiveCount = 0
  let textInputCount = 0
  let toggleCount = 0

  function visit(node, hiddenAncestor) {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) {
      for (const child of node) visit(child, hiddenAncestor)
      return
    }

    const type = node.type
    const props = node.props ?? {}
    const hidden = hiddenAncestor || isHiddenFromA11y(props)
    if (hidden) return

    const role = getRole(props)
    const isHeading = role === 'heading' || role === 'header'
    if (isHeading) hasHeading = true

    const hasPressHandler =
      typeof props.onPress === 'function' ||
      typeof props.onClick === 'function' ||
      typeof props.onValueChange === 'function'
    const isInteractiveHost =
      INTERACTIVE_HOST_TYPES.has(type) &&
      (type === 'Button' || type === 'Switch' || hasPressHandler || Boolean(role))
    const isInteractiveByRole = Boolean(role && INTERACTIVE_ROLES.has(role))
    const isInteractive = isInteractiveHost || isInteractiveByRole

    if (type === 'TextInput') {
      textInputCount += 1
      interactiveCount += 1
      if (props.editable !== false) {
        const hasLabel = Boolean(
          (typeof props.accessibilityLabel === 'string' && props.accessibilityLabel.trim()) ||
            (typeof props['aria-label'] === 'string' && props['aria-label'].trim()) ||
            (typeof props.accessibilityLabelledBy === 'string' &&
              props.accessibilityLabelledBy.trim()) ||
            (typeof props['aria-labelledby'] === 'string' && props['aria-labelledby'].trim()),
        )
        if (!hasLabel) {
          findings.push({
            rule: 'rn-unlabelled-input',
            target: describeNode(node),
            detail:
              'Editable TextInput has no accessibilityLabel/aria-label or accessibilityLabelledBy.',
          })
        }
      }
    }

    if (
      type === 'Switch' ||
      (role && (role === 'switch' || role === 'checkbox' || role === 'radio'))
    ) {
      toggleCount += 1
    }

    if (isInteractive && props.accessible !== false) {
      interactiveCount += 1

      // Rule 1: rn-unnamed-control
      const name = getAccessibleName(node)
      if (!name) {
        findings.push({
          rule: 'rn-unnamed-control',
          target: describeNode(node),
          detail: 'Interactive control has no accessible name (label, labelledBy, title, or text).',
        })
      }

      // Rule 2: rn-missing-role
      if (PRESSABLE_HOST_TYPES.has(type) && typeof props.onPress === 'function' && !role) {
        findings.push({
          rule: 'rn-missing-role',
          target: describeNode(node),
          detail: `${type} with onPress declares neither role nor accessibilityRole.`,
        })
      }

      // Rule 3: rn-missing-state
      if (type !== 'Switch' && role && STATEFUL_ROLES.has(role)) {
        const state = props.accessibilityState ?? {}
        const hasChecked = state.checked !== undefined || props['aria-checked'] !== undefined
        const hasSelected = state.selected !== undefined || props['aria-selected'] !== undefined
        const ok = role === 'tab' ? hasSelected : hasChecked || hasSelected
        if (!ok) {
          findings.push({
            rule: 'rn-missing-state',
            target: describeNode(node),
            detail: `Control with role="${role}" is missing accessibilityState / aria-checked / aria-selected.`,
          })
        }
      }

      // Rule 7: rn-small-touch-target
      const flatStyle = flattenStyle(props.style)
      const w = effectiveDimension(flatStyle, 'width', 'minWidth', props.hitSlop)
      const h = effectiveDimension(flatStyle, 'height', 'minHeight', props.hitSlop)
      if ((w !== null && w < 24) || (h !== null && h < 24)) {
        findings.push({
          rule: 'rn-small-touch-target',
          target: describeNode(node),
          detail: `Interactive control has explicit dimension below 24pt (${w ?? 'auto'}x${h ?? 'auto'}).`,
        })
      }
    }

    // Rule 5: rn-unlabelled-image
    if (type === 'Image') {
      const decorative =
        props.accessible === false ||
        props.importantForAccessibility === 'no' ||
        role === 'presentation' ||
        role === 'none'
      const hasAlt = Boolean(
        (typeof props.accessibilityLabel === 'string' && props.accessibilityLabel.trim()) ||
          (typeof props['aria-label'] === 'string' && props['aria-label'].trim()) ||
          (typeof props.alt === 'string' && props.alt.trim()),
      )
      if (!decorative && !hasAlt) {
        findings.push({
          rule: 'rn-unlabelled-image',
          target: describeNode(node),
          detail:
            'Visible Image has no accessibilityLabel/aria-label/alt and is not marked decorative.',
        })
      }
    }

    // Rule 8: rn-modal-a11y
    if (type === 'Modal') {
      const missingClose = typeof props.onRequestClose !== 'function'
      const missingBarrier = !containsModalBarrier(node)
      if (missingClose || missingBarrier) {
        findings.push({
          rule: 'rn-modal-a11y',
          target: describeNode(node),
          detail: [
            missingClose ? 'missing onRequestClose' : null,
            missingBarrier ? 'no accessibilityViewIsModal / aria-modal container' : null,
          ]
            .filter(Boolean)
            .join('; '),
        })
      }
    }

    if (Array.isArray(node.children)) {
      for (const child of node.children) visit(child, hidden)
    }
  }

  visit(rootJson, false)

  // Rule 6: rn-missing-heading
  if (!hasHeading) {
    findings.push({
      rule: 'rn-missing-heading',
      target: 'Screen',
      detail: 'Screen contains no element with role="heading" or accessibilityRole="header".',
    })
  }

  return {
    findings,
    counts: {
      interactiveCount,
      textInputCount,
      toggleCount,
      hasHeading,
    },
  }
}

function collectTextNodesWithLiveStatus(node, liveAncestor = false, inModal = false, out = []) {
  if (!node || typeof node !== 'object') return out
  if (Array.isArray(node)) {
    for (const child of node) collectTextNodesWithLiveStatus(child, liveAncestor, inModal, out)
    return out
  }
  const p = node.props ?? {}
  const role = getRole(p)
  const isLive =
    liveAncestor ||
    p.accessibilityLiveRegion === 'polite' ||
    p.accessibilityLiveRegion === 'assertive' ||
    p['aria-live'] === 'polite' ||
    p['aria-live'] === 'assertive' ||
    role === 'alert' ||
    role === 'status'
  const modal = inModal || node.type === 'Modal'

  if (node.type === 'Text') {
    const text = collectVisibleText(node.children).replace(/\s+/g, ' ').trim()
    if (text) out.push({ text, live: isLive, inModal: modal })
    return out
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) collectTextNodesWithLiveStatus(child, isLive, modal, out)
  }
  return out
}

function findMatchingInteractiveInstance(rootInstance, patternStr) {
  const re = new RegExp(patternStr, 'i')
  const matches = []

  const all = rootInstance.findAll((inst) => {
    if (typeof inst.type !== 'string') return false
    const p = inst.props ?? {}
    if (p.disabled === true) return false
    return (
      typeof p.onPress === 'function' ||
      typeof p.onClick === 'function' ||
      (inst.type === 'Switch' && typeof p.onValueChange === 'function')
    )
  })

  for (const inst of all) {
    const p = inst.props ?? {}
    const directLabel = [p.accessibilityLabel, p['aria-label'], p.title]
      .filter((v) => typeof v === 'string' && v.trim())
      .join(' ')
    const descText = inst
      .findAll((child) => child.type === 'Text')
      .map((t) =>
        t.children.filter((c) => typeof c === 'string' || typeof c === 'number').join(' '),
      )
      .join(' ')
    const combined = `${directLabel} ${descText}`.replace(/\s+/g, ' ').trim()
    const matchedText = [directLabel.trim(), descText.trim(), combined].find(
      (candidate) => candidate && re.test(candidate),
    )
    if (!matchedText) continue
    matches.push({ inst, len: matchedText.length })
  }

  matches.sort((a, b) => a.len - b.len)
  return matches[0]?.inst ?? null
}

function triggerInstance(TestRenderer, inst) {
  const p = inst.props ?? {}
  TestRenderer.act(() => {
    if (typeof p.onPress === 'function') {
      p.onPress({ preventDefault() {}, stopPropagation() {} })
    } else if (typeof p.onClick === 'function') {
      p.onClick({ preventDefault() {}, stopPropagation() {} })
    } else if (typeof p.onValueChange === 'function') {
      p.onValueChange(!p.value)
    }
  })
}

function triggerFirstInput(TestRenderer, rootInstance, value) {
  const inputs = rootInstance.findAll(
    (inst) => inst.type === 'TextInput' && inst.props?.editable !== false,
  )
  const first = inputs[0]
  if (!first) return false
  TestRenderer.act(() => {
    if (typeof first.props?.onChangeText === 'function') {
      first.props.onChangeText(value)
    } else if (typeof first.props?.onChange === 'function') {
      first.props.onChange({ nativeEvent: { text: value } })
    }
  })
  return true
}

function runNativeTypecheck(workspaceDir) {
  const tscBin = path.join(workspaceDir, 'node_modules/typescript/bin/tsc')
  const result = spawnSync(process.execPath, [tscBin, '--noEmit'], {
    cwd: workspaceDir,
    encoding: 'utf8',
    timeout: 120000,
  })
  return {
    ok: result.status === 0 && !result.error,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`.trim(),
  }
}

/**
 * Evaluates a React Native workspace (`native-plain` or `native-hozo`).
 */
export async function evaluateNativeWorkspace(workspaceDir, arm, task, options = {}) {
  const { React, TestRenderer } = await loadCoreDeps()
  const skipTypecheck = options.skipTypecheck === true
  const typecheck = skipTypecheck ? { ok: true, output: '' } : runNativeTypecheck(workspaceDir)

  let bundlePath
  try {
    bundlePath = await bundleNativeScreen(workspaceDir, arm)
  } catch (err) {
    return {
      platform: 'native',
      compiled: false,
      typecheckPassed: typecheck.ok,
      buildPassed: false,
      rendered: false,
      typecheckError: typecheck.ok ? null : typecheck.output.slice(0, 4000),
      buildError: String(err?.stack ?? err).slice(0, 4000),
      renderErrors: [],
      functionalChecks: [],
      functionalPassed: 0,
      functionalTotal: task?.functionalChecks?.length ?? 0,
      initialFindings: [],
      probeResults: [],
      summary: null,
    }
  }

  const state = { colorScheme: 'light', announcements: [], alerts: [] }
  const prevHost = globalThis.__hozoBenchRnHost
  const prevActEnv = globalThis.IS_REACT_ACT_ENVIRONMENT
  globalThis.__hozoBenchRnHost = createNeutralReactNativeHost(React, state)
  globalThis.IS_REACT_ACT_ENVIRONMENT = true

  let ScreenComponent
  try {
    const mod = await import(`${pathToFileURL(bundlePath).href}?t=${Date.now()}`)
    ScreenComponent = mod.default
    if (typeof ScreenComponent !== 'function') {
      throw new Error('src/Screen.tsx must export a default React component function.')
    }
  } catch (err) {
    globalThis.__hozoBenchRnHost = prevHost
    globalThis.IS_REACT_ACT_ENVIRONMENT = prevActEnv
    rmSync(path.dirname(bundlePath), { recursive: true, force: true })
    return {
      platform: 'native',
      compiled: typecheck.ok,
      typecheckPassed: typecheck.ok,
      buildPassed: true,
      rendered: false,
      typecheckError: typecheck.ok ? null : typecheck.output.slice(0, 4000),
      buildError: null,
      renderErrors: [String(err?.stack ?? err).slice(0, 4000)],
      functionalChecks: [],
      functionalPassed: 0,
      functionalTotal: task?.functionalChecks?.length ?? 0,
      initialFindings: [],
      probeResults: [],
      summary: null,
    }
  }

  const renderFresh = () => {
    state.announcements = []
    state.alerts = []
    let renderer
    TestRenderer.act(() => {
      renderer = TestRenderer.create(React.createElement(ScreenComponent))
    })
    return renderer
  }

  try {
    const initialRenderer = renderFresh()
    const initialJson = initialRenderer.toJSON()

    if (options.smokeOnly) {
      TestRenderer.act(() => initialRenderer.unmount())
      return {
        platform: 'native',
        compiled: typecheck.ok,
        typecheckPassed: typecheck.ok,
        buildPassed: true,
        rendered: initialJson !== null,
      }
    }

    const initialAudit = auditNativeHostTree(initialJson)
    TestRenderer.act(() => initialRenderer.unmount())

    const probeResults = []
    const dynamicFeedbackFindings = []

    for (const probe of task?.interactiveProbes ?? []) {
      const renderer = renderFresh()
      const beforeTexts = new Set(
        collectTextNodesWithLiveStatus(renderer.toJSON()).map((t) => t.text),
      )
      const beforeModals = renderer.root.findAll((i) => i.type === 'Modal').length

      let triggered = false
      if (probe.action === 'click-text') {
        const target = findMatchingInteractiveInstance(renderer.root, probe.pattern)
        if (target) {
          triggerInstance(TestRenderer, target)
          triggered = true
        }
      } else if (probe.action === 'fill-first-input') {
        triggered = triggerFirstInput(TestRenderer, renderer.root, probe.value ?? 'test')
      }

      let findings = []
      if (triggered) {
        const afterJson = renderer.toJSON()
        const afterAudit = auditNativeHostTree(afterJson)
        findings = afterAudit.findings

        // Rule 9: rn-silent-dynamic-feedback
        // Applies when a feedback interaction (save, submit, validate) reveals new
        // non-modal status/error text without any live region or AccessibilityInfo announcement.
        const afterModals = renderer.root.findAll((i) => i.type === 'Modal').length
        const openedModal = afterModals > beforeModals
        const isFeedbackProbe = /save|submit|error|validate|rsvp/i.test(probe.name)
        if (isFeedbackProbe && !openedModal) {
          const afterTexts = collectTextNodesWithLiveStatus(afterJson)
          const newlyAppeared = afterTexts.filter((t) => !beforeTexts.has(t.text) && !t.inModal)
          if (newlyAppeared.length > 0) {
            const announced = state.announcements.length > 0 || newlyAppeared.some((t) => t.live)
            if (!announced) {
              const finding = {
                rule: 'rn-silent-dynamic-feedback',
                target: `probe:${probe.name}`,
                detail: `Interaction revealed new text ("${newlyAppeared[0].text.slice(0, 60)}") with no accessibilityLiveRegion/aria-live/role="alert" or AccessibilityInfo.announceForAccessibility call.`,
              }
              findings.push(finding)
              dynamicFeedbackFindings.push(finding)
            }
          }
        }
      }

      TestRenderer.act(() => renderer.unmount())
      probeResults.push({
        name: probe.name,
        triggered,
        announcements: [...state.announcements],
        findings,
      })
    }

    // Functional checks
    const functionalChecks = []
    for (const check of task?.functionalChecks ?? []) {
      const renderer = renderFresh()
      const json = renderer.toJSON()
      const audit = auditNativeHostTree(json)

      if (check.kind === 'min-controls') {
        functionalChecks.push({
          description: check.description,
          kind: check.kind,
          passed: audit.counts.interactiveCount >= (check.min ?? 1),
          detail: `found ${audit.counts.interactiveCount} interactive controls (min ${check.min ?? 1})`,
        })
      } else if (check.kind === 'has-text-input') {
        functionalChecks.push({
          description: check.description,
          kind: check.kind,
          passed: audit.counts.textInputCount >= 1,
          detail: `found ${audit.counts.textInputCount} TextInput(s)`,
        })
      } else if (check.kind === 'has-toggle') {
        functionalChecks.push({
          description: check.description,
          kind: check.kind,
          passed: audit.counts.toggleCount >= 1,
          detail: `found ${audit.counts.toggleCount} Switch/checkbox/radio control(s)`,
        })
      } else if (check.kind === 'interaction-changes-dom') {
        const beforeText = collectVisibleText(json)
        const target = findMatchingInteractiveInstance(renderer.root, check.clickPattern)
        let afterText = beforeText
        if (target) {
          triggerInstance(TestRenderer, target)
          afterText = collectVisibleText(renderer.toJSON())
        }
        const changed = afterText !== beforeText
        const patternMatches = check.expectPattern
          ? new RegExp(check.expectPattern, 'i').test(afterText)
          : true
        functionalChecks.push({
          description: check.description,
          kind: check.kind,
          passed: Boolean(target) && changed && patternMatches,
          detail: !target
            ? `no interactive element matched /${check.clickPattern}/i`
            : !changed
              ? 'pressing element produced no visible tree change'
              : !patternMatches
                ? `tree changed, but text did not match /${check.expectPattern}/i`
                : 'interaction updated tree as expected',
        })
      }
      TestRenderer.act(() => renderer.unmount())
    }

    // Deduplicate findings across initial + probe states by (rule, target, detail)
    const uniqueFindings = new Map()
    for (const f of initialAudit.findings) {
      uniqueFindings.set(`${f.rule}\0${f.target}\0${f.detail}`, f)
    }
    for (const p of probeResults) {
      for (const f of p.findings) {
        uniqueFindings.set(`${f.rule}\0${f.target}\0${f.detail}`, f)
      }
    }

    const deduped = [...uniqueFindings.values()]
    const byRule = {}
    for (const f of deduped) {
      byRule[f.rule] = (byRule[f.rule] ?? 0) + 1
    }

    const functionalPassed = functionalChecks.filter((c) => c.passed).length
    const functionalTotal = task?.functionalChecks?.length ?? 0

    return {
      platform: 'native',
      compiled: typecheck.ok,
      typecheckPassed: typecheck.ok,
      buildPassed: true,
      rendered: true,
      typecheckError: typecheck.ok ? null : typecheck.output.slice(0, 4000),
      buildError: null,
      renderErrors: [],
      functionalChecks,
      functionalPassed,
      functionalTotal,
      initialFindings: initialAudit.findings,
      probeResults,
      summary: {
        totalFindings: deduped.length,
        rulesTriggered: Object.keys(byRule).sort(),
        countsByRule: byRule,
        totalPrimaryIssues: deduped.length,
      },
    }
  } catch (err) {
    return {
      platform: 'native',
      compiled: typecheck.ok,
      typecheckPassed: typecheck.ok,
      buildPassed: true,
      rendered: false,
      typecheckError: typecheck.ok ? null : typecheck.output.slice(0, 4000),
      buildError: null,
      renderErrors: [String(err?.stack ?? err).slice(0, 4000)],
      functionalChecks: [],
      functionalPassed: 0,
      functionalTotal: task?.functionalChecks?.length ?? 0,
      initialFindings: [],
      probeResults: [],
      summary: null,
    }
  } finally {
    globalThis.__hozoBenchRnHost = prevHost
    globalThis.IS_REACT_ACT_ENVIRONMENT = prevActEnv
    rmSync(path.dirname(bundlePath), { recursive: true, force: true })
  }
}

// CLI entrypoint for `--smoke <workspaceDir> <arm>` used by native workspace `check.mjs`.
const isDirect =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))
if (isDirect && process.argv[2] === '--smoke') {
  const workspaceDir = path.resolve(process.argv[3] ?? process.cwd())
  const arm = process.argv[4] ?? 'plain'
  const res = await evaluateNativeWorkspace(workspaceDir, arm, null, {
    skipTypecheck: true,
    smokeOnly: true,
  })
  if (!res.buildPassed || !res.rendered) {
    console.error(res.buildError ?? res.renderErrors?.join('\n') ?? 'Native render check failed')
    process.exit(1)
  }
  console.log(`[native-smoke] ${arm} screen compiled and rendered cleanly.`)
}
