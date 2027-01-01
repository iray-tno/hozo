import { Button, Heading, Pressable, ScrollView, Text, View } from '@hozo/core'
import {
  Accordion,
  Alert,
  AlertDialog,
  Carousel,
  Checkbox,
  Chip,
  Combobox,
  ContextMenu,
  Listbox,
  Menu,
  Pagination,
  Popover,
  RadioGroup,
  Switch,
} from '@hozo/patterns'
import { type ReactNode, useMemo, useState } from 'react'

// For looking at on a phone. React Native draws text only inside a `Text`, and
// a release build says nothing about text it leaves out, so each way of writing
// text that was once lost has a numbered box here. Each should read its own
// number and the name. `e2e/text-check.e2e.ts` reads the same boxes on petasos.

type Box = { children?: ReactNode; testID?: string }

const make = (children: ReactNode): Box => ({ children })
const useBox = (children: ReactNode): Box => useMemo(() => ({ children }), [children])

function Two({ view, ...rest }: Box & { view: Box }) {
  return <View {...view} {...rest} />
}
function Member(props: { view: Box }) {
  return <View {...props.view} />
}
function Hook({ text }: { text: string }) {
  const box = useBox(text)
  return <View {...box} />
}

/** The caption is in a `Text` of its own, so it shows whatever the box does. */
function Case({ name, children }: { name: string; children?: ReactNode }) {
  return (
    <View className="gap-1">
      <Text className="text-xs text-slate-600">{name}</Text>
      <View className="min-h-12 justify-center rounded border border-amber-500 bg-amber-100 p-2">
        {children}
      </View>
    </View>
  )
}

const control = 'rounded bg-blue-700 p-3 text-white'

export default function TextCheck() {
  const [who, setWho] = useState('Ada')
  const [asking, setAsking] = useState(false)
  const option = (n: number) => [{ value: 'a', label: 'a', render: <>{[n, ' ', who]}</> }]
  return (
    <ScrollView className="flex-1 bg-white">
      <View className="gap-4 p-6 pb-24">
        <Heading level={1} className="text-xl font-bold text-slate-950">
          Is every text drawn?
        </Heading>
        <Text className="text-slate-900">
          Each box should show its number and the name below. An empty box, or one without the name,
          has lost its text.
        </Text>
        <Text testID="name" className="text-lg font-bold text-slate-950">{`Name: ${who}`}</Text>
        <Button
          className="rounded bg-slate-800 p-3"
          onPress={() => setWho((now) => (now === 'Ada' ? 'Grace' : 'Ada'))}
        >
          <Text className="text-white">Change the name</Text>
        </Button>
        <Case name="What a failure looks like" />

        <Heading level={2} className="text-lg font-bold text-slate-950">
          Elements
        </Heading>
        <Case name="1. A View with an expression">
          <View>{`1 ${who}`}</View>
        </Case>
        <Case name="2. A View with a number and an expression">
          <View>
            {2} {who}
          </View>
        </Case>
        <Case name="3. A Button">
          <Button className={control} onPress={() => {}}>
            3 {who}
          </Button>
        </Case>
        <Case name="4. A Pressable with a fragment">
          <Pressable accessibilityRole="button">{who ? <>4 {who}</> : null}</Pressable>
        </Case>
        <Case name="5. A Pressable's function. Hold it: it should say Down">
          <Pressable accessibilityRole="button" className="p-2">
            {({ pressed }) => (pressed ? 'Down' : `5 ${who}`)}
          </Pressable>
        </Case>
        <Case name="6. Several spreads">
          <Two view={{ testID: 'two' }}>{`6 ${who}`}</Two>
        </Case>
        <Case name="7. A prop that is spread">
          <Member view={{ children: `7 ${who}` }} />
        </Case>
        <Case name="8. What a hook returns, spread">
          <Hook text={`8 ${who}`} />
        </Case>
        <Case name="9. What a call returns, spread">
          <View {...make(`9 ${who}`)} />
        </Case>
        <Case name="10. The same, with a divider's class">
          <View {...make(`10 ${who}`)} className="divide-y" />
        </Case>

        <Heading level={2} className="text-lg font-bold text-slate-950">
          Components
        </Heading>
        <Case name="11. Checkbox">
          <Checkbox>
            {11} {who}
          </Checkbox>
        </Case>
        <Case name="12. Switch">
          <Switch>
            {12} {who}
          </Switch>
        </Case>
        <Case name="13. RadioGroup">
          <RadioGroup
            accessibilityLabel="Radio"
            defaultValue="a"
            options={[
              {
                value: 'a',
                label: (
                  <>
                    {13} {who}
                  </>
                ),
              },
            ]}
          />
        </Case>
        <Case name="14. Chip">
          <Chip defaultSelected>
            {14} {who}
          </Chip>
        </Case>
        <Case name="15. Alert">
          <Alert>
            {15} {who}
          </Alert>
        </Case>
        <Case name="16. Menu. Press it: an item should show">
          <Menu
            trigger={
              <>
                {16} {who}
              </>
            }
            items={[{ label: 'Menu item', onSelect: () => {} }]}
          />
        </Case>
        <Case name="17. Popover. Press it: 18 should show">
          <Popover
            trigger={
              <>
                {17} {who}
              </>
            }
          >
            <View className="bg-white p-4">{`18 ${who}`}</View>
          </Popover>
        </Case>
        <Case name="19. Accordion">
          <Accordion
            items={[
              {
                id: 'a',
                header: (
                  <>
                    {19} {who}
                  </>
                ),
                content: 'Panel',
              },
            ]}
          />
        </Case>
        <Case name="20. Listbox">
          <Listbox accessibilityLabel="Listbox" options={option(20)} />
        </Case>
        <Case name="21. Combobox. Type an a: 21 should show">
          <Combobox accessibilityLabel="Combobox" placeholder="Type here" options={option(21)} />
        </Case>
        <Case name="22. Carousel">
          <Carousel accessibilityLabel="Carousel">
            {who ? (
              <>
                {22} {who}
              </>
            ) : null}
          </Carousel>
        </Case>
        <Case name="23. Pagination, its first button">
          <Pagination
            defaultPage={2}
            pageCount={3}
            className="flex-row gap-3"
            previousIcon={
              <>
                {23} {who}
              </>
            }
          />
        </Case>
        <Case name="24. ContextMenu. Hold it: an item should show">
          <ContextMenu
            accessibilityLabel="Actions"
            items={[{ label: 'Context item', onSelect: () => {} }]}
          >
            {24} {who}
          </ContextMenu>
        </Case>
        <Case name="25. AlertDialog. Open it: 25 should show above the buttons">
          <Button className={control} onPress={() => setAsking(true)}>
            Open the dialog
          </Button>
        </Case>
      </View>
      <AlertDialog
        open={asking}
        title="A question"
        description="Its text is below."
        confirmLabel="Yes"
        onConfirm={() => setAsking(false)}
        onCancel={() => setAsking(false)}
        panelClassName="gap-3 rounded-lg bg-white p-6"
      >
        {25} {who}
      </AlertDialog>
    </ScrollView>
  )
}
