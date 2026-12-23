// The Basic Catalog's icons and pictures.

import { cx, Image, View } from '@hozo/core'
import { HozoInheritedPaintContext } from '@hozo/core/generated/text-inheritance-protocol'
import { Icon, type IconNode } from '@hozo/svg'
import { useContext } from 'react'
import {
  InsideButtonContext,
  NamedByIconContext,
  PlaceContext,
  type Presenter,
} from './basic-context.tsx'
import { BASIC_ICONS } from './basic-icons.ts'
import type { A2uiBasicIconName } from './basic-schemas.ts'
import type { A2uiPresenterProps } from './engine.ts'
import { textOf } from './presenter-values.ts'
import { isAllowedUrl } from './url-policy.ts'

export type A2uiBasicIcons = Readonly<Partial<Record<A2uiBasicIconName, IconNode>>>

/** `skipNext` as a person would say it, for a button with nothing else to go by. */
const spoken = (name: string) => name.replace(/[A-Z]/g, (letter) => ` ${letter.toLowerCase()}`)

/** Path data and nothing else, of a length a screen can draw. */
const isPathData = (d: string) =>
  d.length <= 20_000 && /^\s*[Mm][\d\s,.+\-eEMmZzLlHhVvCcSsQqTtAa]*$/.test(d)

function iconOf(name: unknown, icons: A2uiBasicIcons): IconNode | undefined {
  if (typeof name === 'string')
    return Object.hasOwn(icons, name) ? icons[name as A2uiBasicIconName] : undefined
  const d = (name as { svgPath?: unknown } | undefined)?.svgPath
  return typeof d === 'string' && isPathData(d)
    ? [['path', { d, fill: 'currentColor', stroke: 'none' }]]
    : undefined
}

/**
 * A component of its own, inside the `View` that sets the colour. The Web
 * inherits it through `currentColor`; React Native's drawings inherit nothing.
 */
function Drawn({ icon, label }: { icon: IconNode; label: string | undefined }) {
  const { color } = useContext(HozoInheritedPaintContext)
  return (
    <Icon
      icon={icon}
      color={typeof color === 'string' ? color : 'currentColor'}
      accessibilityLabel={label}
    />
  )
}

function BasicIcon({
  props,
  accessibility,
  icons,
}: A2uiPresenterProps & { icons: A2uiBasicIcons }) {
  const button = useContext(InsideButtonContext)
  const names = useContext(NamedByIconContext)
  const icon = iconOf(props.name, icons)
  // A bound name can be anything. One the catalog does not have draws nothing.
  if (!icon) return null
  const name = names && typeof props.name === 'string' ? spoken(props.name) : undefined
  const drawing = <Drawn icon={icon} label={accessibility.label ?? name} />
  // Each look is an element of its own: on React Native a colour reaches what
  // is inside only from a class the compiler can read whole.
  if (button === 'primary')
    return <View className="size-6 shrink-0 text-hozo-on-accent">{drawing}</View>
  if (button === 'borderless')
    return <View className="size-6 shrink-0 text-hozo-accent-text">{drawing}</View>
  if (button === 'disabled')
    return <View className="size-6 shrink-0 text-hozo-text-subtle">{drawing}</View>
  return <View className="size-6 shrink-0 text-hozo-text-body">{drawing}</View>
}

function BasicImage({ props, accessibility }: A2uiPresenterProps) {
  const place = useContext(PlaceContext)
  const url = textOf(props.url)
  // An address that is not allowed is not requested, and shows as no picture.
  if (!url || !isAllowedUrl(url, 'media')) return null
  const { variant, fit } = props
  // Beside other things in a row there is no width to take a share of.
  const alone = place !== 'slot' || typeof props.weight === 'number'
  return (
    <Image
      src={url}
      alt={accessibility.label ?? textOf(props.description) ?? ''}
      className={cx(
        'bg-hozo-surface-raised',
        variant === 'icon'
          ? 'size-6 shrink-0'
          : variant === 'avatar'
            ? 'size-10 shrink-0 rounded-full'
            : variant === 'smallFeature'
              ? 'size-[100px] shrink-0 rounded-hozo-control'
              : variant === 'largeFeature'
                ? 'aspect-video max-h-[400px] w-full rounded-hozo-control'
                : variant === 'header'
                  ? 'h-[200px] w-full'
                  : alone
                    ? 'h-[200px] w-full max-w-[300px] rounded-hozo-control'
                    : 'size-[200px] max-w-full rounded-hozo-control',
        fit === 'cover' || variant === 'header'
          ? 'object-cover'
          : fit === 'contain'
            ? 'object-contain'
            : fit === 'none'
              ? 'object-none'
              : fit === 'scaleDown'
                ? 'object-scale-down'
                : 'object-fill',
      )}
    />
  )
}

export function imagePresenters(
  overrides: A2uiBasicIcons = {},
): Readonly<Record<string, Presenter>> {
  const icons = { ...BASIC_ICONS, ...overrides }
  return {
    Icon: (args) => <BasicIcon {...args} icons={icons} />,
    Image: BasicImage,
  }
}
