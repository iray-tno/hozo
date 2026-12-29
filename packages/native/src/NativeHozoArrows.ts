import { type CodegenTypes, type TurboModule, TurboModuleRegistry } from 'react-native'

export interface Spec extends TurboModule {
  bind(tag: number, token: number, alt: boolean): void
  unbind(token: number): void
  restoreInputFocus(token: number): void
  readonly onArrow: CodegenTypes.EventEmitter<{ token: number; up: boolean }>
}

export default TurboModuleRegistry.get<Spec>('HozoArrows')
