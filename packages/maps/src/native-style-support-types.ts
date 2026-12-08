/** Per platform: the upstream issue that tracks the gap, or `null` when none is named. */
export type NativeGapReason = {
  readonly android?: string | null
  readonly ios?: string | null
}

export type NativePropertyGap = {
  /** The property is not drawn at all. */
  readonly basic?: NativeGapReason
  /** The property is drawn, but not with a value that reads feature data. */
  readonly dataDriven?: NativeGapReason
}

export type NativeStyleSupport = {
  /** The `@maplibre/maplibre-gl-style-spec` version the table was read from. */
  readonly styleSpec: string
  /** The `@maplibre/maplibre-react-native` version whose engines it describes. */
  readonly binding: string
  /** MapLibre Native Android, as the binding pins it. */
  readonly android: string
  /** MapLibre Native iOS, as the binding pins it. */
  readonly ios: string
  /** Keyed `<layer type>.<paint|layout>.<property>`. */
  readonly properties: Readonly<Record<string, NativePropertyGap>>
  /** Keyed by expression operator. */
  readonly expressions: Readonly<Record<string, NativeGapReason>>
}
