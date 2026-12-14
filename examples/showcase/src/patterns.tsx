import {
  Checkbox,
  Dialog,
  SortableHandle,
  SortableList,
  SortableScope,
  SortableTarget,
  Switch,
  Tabs,
} from '@hozo/patterns'
import { Button, Pressable, ScrollView, Text, View } from '@hozo/primitives'
import { Heading, Paragraph } from '@hozo/typography'
import { type ComponentRef, useRef, useState } from 'react'

export function PreferencesDemo() {
  const [notifications, setNotifications] = useState(false)
  const [updates, setUpdates] = useState(true)
  return (
    <View className="w-full max-w-lg gap-4 rounded-2xl bg-white p-6">
      <Heading level={2} className="text-xl font-bold text-slate-900">
        Preferences
      </Heading>
      <Checkbox
        checked={notifications}
        onCheckedChange={setNotifications}
        accessibilityLabel="Email notifications"
      >
        <Text className="flex rounded-lg bg-slate-100 px-4 py-3 text-base text-slate-900">
          Email notifications: {notifications ? 'enabled' : 'disabled'}
        </Text>
      </Checkbox>
      <Switch checked={updates} onCheckedChange={setUpdates} accessibilityLabel="Automatic updates">
        <Text className="flex rounded-lg bg-slate-100 px-4 py-3 text-base text-slate-900">
          Automatic updates: {updates ? 'on' : 'off'}
        </Text>
      </Switch>
      <Checkbox checked disabled accessibilityLabel="Required security notices">
        <Text className="flex rounded-lg bg-slate-100 px-4 py-3 text-base text-slate-700">
          Required security notices
        </Text>
      </Checkbox>
      <Text className="text-base text-slate-700">
        Preferences: email {notifications ? 'on' : 'off'}, updates {updates ? 'on' : 'off'}
      </Text>
    </View>
  )
}

export function TabsDemo() {
  const [selected, setSelected] = useState(0)
  const sections = ['Overview', 'Details', 'Unavailable']
  const tabs = sections.map((name, index) => ({
    label: (
      <Text
        className="flex rounded-lg px-4 py-3 text-base"
        style={{ color: selected === index ? '#4f39f6' : '#0f172b', fontWeight: '600' }}
      >
        {name}
      </Text>
    ),
    disabled: index === 2,
    content: (
      <View className="rounded-lg bg-slate-50 p-4">
        <Text className="text-base text-slate-900">
          {index === 0 ? 'Your workspace at a glance.' : 'Workspace details and activity.'}
        </Text>
      </View>
    ),
  }))
  return (
    <View className="w-full max-w-lg gap-4 rounded-2xl bg-white p-6">
      <Heading level={2} className="text-xl font-bold text-slate-900">
        Workspace sections
      </Heading>
      <Tabs
        tabs={tabs}
        index={selected}
        onIndexChange={setSelected}
        accessibilityLabel="Workspace sections"
      />
      <Text className="text-base text-slate-700">Current section: {sections[selected]}</Text>
    </View>
  )
}

export function DialogDemo({ initiallyOpen = false }: { initiallyOpen?: boolean }) {
  const [open, setOpen] = useState(initiallyOpen)
  const [saved, setSaved] = useState(false)
  const opener = useRef<ComponentRef<typeof Pressable>>(null)
  return (
    <View className="w-full max-w-lg gap-4 rounded-2xl bg-white p-6">
      <Heading level={2} className="text-xl font-bold text-slate-900">
        Confirm changes
      </Heading>
      <Pressable
        ref={opener}
        accessibilityRole="button"
        accessibilityLabel="Review changes"
        style={{ backgroundColor: '#4f39f6', borderRadius: 8, padding: 12 }}
        onPress={() => setOpen(true)}
      >
        <Text className="text-base font-semibold text-white">Review changes</Text>
      </Pressable>
      <Text className="text-base text-slate-700">Changes: {saved ? 'saved' : 'not saved'}</Text>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        accessibilityLabel="Save workspace changes"
        restoreFocusTo={opener}
        className="m-auto w-full max-w-lg rounded-2xl border-0 bg-white p-6"
      >
        <View className="gap-4">
          <Heading level={2} className="text-xl font-bold text-slate-900">
            Save workspace changes
          </Heading>
          <Paragraph className="text-base text-slate-700">
            Save the updated workspace preferences?
          </Paragraph>
          <Button
            className="rounded-lg bg-indigo-600 px-4 py-3 text-base text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            onPress={() => {
              setSaved(true)
              setOpen(false)
            }}
          >
            Confirm save
          </Button>
          <Button
            className="rounded-lg bg-slate-100 px-4 py-3 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            onPress={() => setOpen(false)}
          >
            Cancel changes
          </Button>
        </View>
      </Dialog>
    </View>
  )
}

/** The app owns the order; the list only reports the move. */
function move<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items]
  const [moved] = next.splice(from, 1)
  if (moved !== undefined) next.splice(to, 0, moved)
  return next
}

const STEPS = [
  'Check out the branch',
  'Install dependencies',
  'Build the packages',
  'Run the tests',
  'Open a pull request',
]

interface PathEntry {
  id: string
  dir: string
}

// The same directory twice is a real PATH, so a row's key is an id the app
// gives it, never the text it shows.
const PATH: PathEntry[] = [
  { id: 'p1', dir: '/usr/local/bin' },
  { id: 'p2', dir: '/opt/homebrew/bin' },
  { id: 'p3', dir: '/usr/bin' },
  { id: 'p4', dir: '/bin' },
  { id: 'p5', dir: '/usr/local/bin' },
]

const APPS = ['Mail', 'Calendar', 'Notes', 'Files', 'Photos', 'Music', 'Maps', 'Weather']

const CITIES = [
  'Tokyo',
  'Copenhagen',
  'Lima',
  'Johannesburg',
  'Oslo',
  'Wellington',
  'Rome',
  'Reykjavik',
  'Cairo',
  'Montevideo',
]

const TASKS = Array.from({ length: 20 }, (_, index) => `Task ${index + 1}`)

/** A list longer than the box it scrolls in: a row dragged to the edge scrolls it. */
export function SortableScrollDemo() {
  const [tasks, setTasks] = useState(TASKS)
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  return (
    <View className="w-full max-w-lg gap-4 rounded-2xl bg-white p-6">
      <Heading level={2} className="text-xl font-bold text-slate-900">
        Backlog
      </Heading>
      <ScrollView ref={scroller} style={{ height: 280 }}>
        <SortableList
          items={tasks}
          keyExtractor={(task) => task}
          itemLabel={(task) => task}
          accessibilityLabel="Backlog"
          scrollRef={scroller}
          onReorder={({ from, to }) => setTasks((current) => move(current, from, to))}
          renderItem={({ item, dragging }) => (
            <View
              className="mb-2 flex-row items-center gap-3 rounded-lg border border-slate-200 px-3 py-2"
              style={{ backgroundColor: dragging ? '#eef2ff' : '#ffffff' }}
            >
              <SortableHandle accessibilityLabel={`Move ${item}`}>
                <View className="rounded px-2 py-1">
                  <Text className="text-lg text-slate-500">≡</Text>
                </View>
              </SortableHandle>
              <Text className="text-base text-slate-900">{item}</Text>
            </View>
          )}
        />
      </ScrollView>
      <Text className="text-sm text-slate-700">
        First: {tasks[0]}, last: {tasks.at(-1)}
      </Text>
    </View>
  )
}

const COLUMNS = [
  { id: 'todo', name: 'To do' },
  { id: 'doing', name: 'Doing' },
  { id: 'done', name: 'Done' },
]
const CARDS: Record<string, string[]> = {
  todo: ['Plan', 'Draft', 'Review', 'Ship'],
  doing: ['Write', 'Test'],
  done: [],
}

/** A column scrolls by itself, so a card has to leave its box to get to the next. */
function BoardColumn({
  id,
  name,
  cards,
  onReorder,
}: {
  id: string
  name: string
  cards: string[]
  onReorder: (from: number, to: number) => void
}) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  return (
    <View className="min-w-24 flex-1 gap-2 rounded-lg bg-slate-100 p-1">
      <Text className="text-sm font-semibold text-slate-700">{name}</Text>
      <ScrollView ref={scroller} style={{ height: 260 }}>
        <SortableList
          id={id}
          items={cards}
          keyExtractor={(card) => card}
          itemLabel={(card) => card}
          accessibilityLabel={name}
          scrollRef={scroller}
          onReorder={({ from, to }) => onReorder(from, to)}
          renderItem={({ item, dragging }) => (
            <SortableHandle accessibilityLabel={`Move ${item}`} className="w-full pb-2">
              <View
                className="w-full rounded-lg border border-slate-200 px-1 py-3"
                style={{ backgroundColor: dragging ? '#eef2ff' : '#ffffff' }}
              >
                <Text className="text-sm text-slate-900">{item}</Text>
              </View>
            </SortableHandle>
          )}
        />
      </ScrollView>
    </View>
  )
}

const insert = (cards: string[], index: number, card: string) => [
  ...cards.slice(0, index),
  card,
  ...cards.slice(index),
]

/** Cards that move between columns, one of them empty. */
export function SortableBoardDemo() {
  const [board, setBoard] = useState(CARDS)
  return (
    <View className="w-full max-w-lg gap-4 rounded-2xl bg-white p-6">
      <Heading level={2} className="text-xl font-bold text-slate-900">
        Article board
      </Heading>
      <SortableScope
        onMove={({ key, from, to }) =>
          setBoard((current) => ({
            ...current,
            [from.list]: (current[from.list] ?? []).filter((card) => card !== key),
            [to.list]: insert(current[to.list] ?? [], to.index, key),
          }))
        }
      >
        <View className="w-full flex-row gap-2">
          {COLUMNS.map(({ id, name }) => (
            <BoardColumn
              key={id}
              id={id}
              name={name}
              cards={board[id] ?? []}
              onReorder={(from, to) =>
                setBoard((current) => ({ ...current, [id]: move(current[id] ?? [], from, to) }))
              }
            />
          ))}
        </View>
      </SortableScope>
      {COLUMNS.map(({ id, name }) => (
        <Text key={id} className="text-sm text-slate-700">
          {name}: {board[id]?.join(', ') || 'nothing'}
        </Text>
      ))}
    </View>
  )
}

const TRACKS = ['Prelude', 'Nocturne', 'Waltz', 'Finale']

/** A small chip follows the pointer, and the row waits where it would land. */
export function SortablePreviewDemo() {
  const [tracks, setTracks] = useState(TRACKS)
  return (
    <View className="w-full max-w-lg gap-4 rounded-2xl bg-white p-6">
      <Heading level={2} className="text-xl font-bold text-slate-900">
        Playlist
      </Heading>
      <SortableList
        items={tracks}
        keyExtractor={(track) => track}
        itemLabel={(track) => track}
        accessibilityLabel="Playlist"
        onReorder={({ from, to }) => setTracks((current) => move(current, from, to))}
        renderPreview={({ item }) => (
          <View className="rounded-full px-4 py-3" style={{ backgroundColor: '#4f39f6' }}>
            <Text className="text-sm text-white">{item}</Text>
          </View>
        )}
        renderItem={({ item, dragging }) => (
          <View
            className="mb-2 flex-row items-center gap-3 rounded-lg border border-slate-200 px-3 py-2"
            style={{ opacity: dragging ? 0.4 : 1 }}
          >
            <SortableHandle accessibilityLabel={`Move ${item}`}>
              <View className="rounded px-2 py-1">
                <Text className="text-lg text-slate-500">≡</Text>
              </View>
            </SortableHandle>
            <Text className="text-base text-slate-900">{item}</Text>
          </View>
        )}
      />
      <Text className="text-sm text-slate-700">Tracks: {tracks.join(', ')}</Text>
    </View>
  )
}

const MAIL = ['Invoice', 'Newsletter', 'Minutes', 'Receipt']

/** Rows dropped on a folder or a trash can, rather than between rows. */
export function SortableTargetDemo() {
  const [mail, setMail] = useState(MAIL)
  const [archived, setArchived] = useState<string[]>([])
  const remove = (key: string) => setMail((current) => current.filter((item) => item !== key))
  const targets = [
    {
      id: 'archive',
      name: 'Archive',
      onDrop: (key: string) => {
        remove(key)
        setArchived((current) => [...current, key])
      },
    },
    { id: 'trash', name: 'Trash', onDrop: remove },
  ]
  return (
    <View className="w-full max-w-lg gap-4 rounded-2xl bg-white p-6">
      <Heading level={2} className="text-xl font-bold text-slate-900">
        Mailbox
      </Heading>
      <SortableScope>
        <SortableList
          id="inbox"
          items={mail}
          keyExtractor={(item) => item}
          itemLabel={(item) => item}
          accessibilityLabel="Inbox"
          onReorder={({ from, to }) => setMail((current) => move(current, from, to))}
          renderItem={({ item, dragging }) => (
            <SortableHandle accessibilityLabel={`Move ${item}`} className="w-full pb-2">
              <View
                className="w-full rounded-lg border border-slate-200 px-3 py-3"
                style={{ backgroundColor: dragging ? '#eef2ff' : '#ffffff' }}
              >
                <Text className="text-base text-slate-900">{item}</Text>
              </View>
            </SortableHandle>
          )}
        />
        <View className="w-full flex-row gap-3">
          {targets.map(({ id, name, onDrop }) => (
            <SortableTarget
              key={id}
              id={id}
              accessibilityLabel={name}
              onDrop={({ key }) => onDrop(key)}
              className="flex-1"
            >
              {({ over }) => (
                <View
                  className="items-center rounded-lg border border-slate-300 px-3 py-5"
                  style={{ backgroundColor: over ? '#c7d2fe' : '#f8fafc' }}
                >
                  <Text className="text-base text-slate-900">{name}</Text>
                </View>
              )}
            </SortableTarget>
          ))}
        </View>
      </SortableScope>
      <Text className="text-sm text-slate-700">Inbox: {mail.join(', ') || 'empty'}</Text>
      <Text className="text-sm text-slate-700">Archived: {archived.join(', ') || 'nothing'}</Text>
    </View>
  )
}

/** Tiles that wrap: each is its own handle, and moves both ways. */
export function SortableGridDemo() {
  const [apps, setApps] = useState(APPS)
  return (
    <View className="w-full max-w-lg gap-4 rounded-2xl bg-white p-6">
      <Heading level={2} className="text-xl font-bold text-slate-900">
        Home screen
      </Heading>
      <SortableList
        items={apps}
        keyExtractor={(app) => app}
        itemLabel={(app) => app}
        accessibilityLabel="Home screen"
        layout="grid"
        className="flex flex-row flex-wrap"
        itemClassName="w-1/3 p-1"
        onReorder={({ from, to }) => setApps((current) => move(current, from, to))}
        renderItem={({ item, dragging }) => (
          <SortableHandle accessibilityLabel={`Move ${item}`} className="w-full">
            <View
              className="w-full items-center rounded-lg border border-slate-200 px-2 py-5"
              style={{ backgroundColor: dragging ? '#eef2ff' : '#ffffff' }}
            >
              <Text className="text-base text-slate-900">{item}</Text>
            </View>
          </SortableHandle>
        )}
      />
      <Text className="text-sm text-slate-700">Order: {apps.join(', ')}</Text>
    </View>
  )
}

/** One line of tabs of different widths, longer than what it scrolls in. */
export function SortableRowDemo() {
  const [cities, setCities] = useState(CITIES)
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null)
  return (
    <View className="w-full max-w-lg gap-4 rounded-2xl bg-white p-6">
      <Heading level={2} className="text-xl font-bold text-slate-900">
        Saved cities
      </Heading>
      <ScrollView ref={scroller} horizontal>
        <SortableList
          items={cities}
          keyExtractor={(city) => city}
          itemLabel={(city) => city}
          accessibilityLabel="Saved cities"
          layout="horizontal"
          className="flex flex-row"
          itemClassName="mr-2 shrink-0"
          scrollRef={scroller}
          onReorder={({ from, to }) => setCities((current) => move(current, from, to))}
          renderItem={({ item, dragging }) => (
            <SortableHandle accessibilityLabel={`Move ${item}`}>
              <View
                className="rounded-full border border-slate-200 px-4 py-2"
                style={{ backgroundColor: dragging ? '#eef2ff' : '#ffffff' }}
              >
                <Text className="text-base text-slate-900">{item}</Text>
              </View>
            </SortableHandle>
          )}
        />
      </ScrollView>
      <Text className="text-sm text-slate-700">
        First: {cities[0]}, last: {cities.at(-1)}
      </Text>
    </View>
  )
}

/** An environment variable's entries, reordered by handle and removed by button. */
export function PathEditorDemo() {
  const [entries, setEntries] = useState(PATH)
  return (
    <View className="w-full max-w-lg gap-4 rounded-2xl bg-white p-6">
      <Heading level={2} className="text-xl font-bold text-slate-900">
        PATH
      </Heading>
      <SortableList
        items={entries}
        keyExtractor={(entry) => entry.id}
        itemLabel={(entry) => entry.dir}
        accessibilityLabel="PATH entries"
        onReorder={({ from, to }) => setEntries((current) => move(current, from, to))}
        renderItem={({ item, index, dragging }) => (
          <View
            className="mb-2 flex-row items-center gap-3 rounded-lg border border-slate-200 px-3 py-2"
            style={{ backgroundColor: dragging ? '#eef2ff' : '#ffffff' }}
          >
            <SortableHandle accessibilityLabel={`Move ${item.dir}, entry ${index + 1}`}>
              <View className="rounded px-2 py-1">
                <Text className="text-lg text-slate-500">≡</Text>
              </View>
            </SortableHandle>
            <Text className="flex-1 font-mono text-base text-slate-900">{item.dir}</Text>
            <Button
              className="rounded px-2 py-1"
              accessibilityLabel={`Remove ${item.dir}, entry ${index + 1}`}
              onPress={() =>
                setEntries((current) => current.filter((entry) => entry.id !== item.id))
              }
            >
              <Text className="text-base text-red-700">Remove</Text>
            </Button>
          </View>
        )}
      />
      <Button
        className="self-start rounded-lg bg-slate-100 px-3 py-2"
        onPress={() => setEntries(PATH)}
      >
        <Text className="text-base text-slate-900">Reset</Text>
      </Button>
      <Text className="font-mono text-sm text-slate-700">
        PATH={entries.map((entry) => entry.dir).join(':')}
      </Text>
    </View>
  )
}

/** A list reordered by its handles; the last row is pinned and cannot be picked up. */
export function SortableDemo() {
  const [steps, setSteps] = useState(STEPS)
  return (
    <View className="w-full max-w-lg gap-4 rounded-2xl bg-white p-6">
      <Heading level={2} className="text-xl font-bold text-slate-900">
        Release steps
      </Heading>
      <SortableList
        items={steps}
        keyExtractor={(step) => step}
        itemLabel={(step) => step}
        accessibilityLabel="Release steps"
        isDisabled={(step) => step === 'Open a pull request'}
        onReorder={({ from, to }) => setSteps((current) => move(current, from, to))}
        renderItem={({ item, dragging }) => (
          <View
            className="mb-2 flex-row items-center gap-3 rounded-lg border border-slate-200 px-3 py-2"
            style={{ backgroundColor: dragging ? '#eef2ff' : '#ffffff' }}
          >
            <SortableHandle accessibilityLabel={`Move ${item}`}>
              <View className="rounded px-2 py-1">
                <Text className="text-lg text-slate-500">≡</Text>
              </View>
            </SortableHandle>
            <Text className="text-base text-slate-900">{item}</Text>
          </View>
        )}
      />
      <Text className="text-sm text-slate-700">Order: {steps.join(' → ')}</Text>
    </View>
  )
}
