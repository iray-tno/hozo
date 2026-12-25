/**
 * `Combobox` and `Listbox` with `multiple`, as an application writes them. Nothing
 * runs this: `pnpm typecheck` reads it.
 *
 * It is here because TypeScript 7 checks the packages themselves, and it finds
 * types that 5 and 6 do not. This app is checked with 5, as the applications made
 * from the templates are.
 */
import { Combobox, type ComboboxProps, Listbox, type ListboxProps } from '@hozo/ui'
import { useState } from 'react'

type Size = 's' | 'm'

const people = [
  { value: 'ada', label: 'Ada Lovelace' },
  { value: 'grace', label: 'Grace Hopper' },
]
const sizes: { value: Size; label: string }[] = [
  { value: 's', label: 'Small' },
  { value: 'm', label: 'Medium' },
]

export function Several() {
  const [names, setNames] = useState(['grace'])
  const [chosen, setChosen] = useState<Size[]>([])
  return (
    <>
      <Combobox multiple options={people} value={names} onValueChange={setNames} />
      <Combobox
        multiple
        options={people}
        value={names}
        onValueChange={(next) => setNames(next.toSorted())}
      />
      <Combobox multiple options={sizes} value={chosen} onValueChange={setChosen} />
      <Combobox multiple options={people} defaultValue={['ada']} onValueChange={setNames} />
      <Listbox multiple options={people} value={names} onValueChange={setNames} />
      <Listbox
        multiple
        options={people}
        value={names}
        onValueChange={(next) => setNames(next.toSorted())}
      />
      <Listbox multiple options={sizes} value={chosen} onValueChange={setChosen} />
      <Listbox multiple options={people} defaultValue={['ada']} onValueChange={setNames} />
    </>
  )
}

export function One() {
  const [name, setName] = useState<string>()
  const [size, setSize] = useState<Size>('s')
  return (
    <>
      <Combobox options={people} value={name} onValueChange={setName} />
      <Combobox options={sizes} value={size} onValueChange={setSize} />
      <Listbox options={people} value={name} onValueChange={setName} />
      <Listbox options={sizes} value={size} onValueChange={setSize} />
    </>
  )
}

/** A component of the application's own hands its props on without knowing which it has. */
export function Wrapped<T>(props: { combobox: ComboboxProps<T>; listbox: ListboxProps<T> }) {
  return (
    <>
      <Combobox {...props.combobox} />
      <Listbox {...props.listbox} />
    </>
  )
}

export const wrong = (
  <>
    {/* @ts-expect-error -- a list is not one value */}
    <Combobox options={people} value={['ada']} />
    {/* @ts-expect-error -- one value is not a list */}
    <Combobox multiple options={people} value="ada" />
    {/* @ts-expect-error -- a list is not one value */}
    <Listbox options={people} value={['ada']} />
    {/* @ts-expect-error -- one value is not a list */}
    <Listbox multiple options={people} value="ada" />
  </>
)
