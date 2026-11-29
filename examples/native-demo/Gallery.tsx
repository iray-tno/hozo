// Every primitive on one screen, so a device can be asked about all of
// them at once.
//
// `App.tsx` is an acceptance screen: a handful of primitives arranged the
// way an application would arrange them, which is what makes it a good
// smoke test and a poor census. The accessibility contract in #260 is
// about *every* primitive, and until now the only ones a device had ever
// rendered were the eight that happened to be on that screen.
//
// So this is the census. Each primitive gets a `testID` of the form
// `gallery-<name>`, which is what lets the tree be joined back to the
// compiler's output for the same source -- the comparison
// `packages/tailwind-conformance/src/native-tree.ts` already makes for
// the acceptance screen.
//
// Hand-written and guarded rather than generated. `gallery.test.ts` fails
// if `@hozo/core` publishes a component this screen does not render and
// does not excuse with a reason, which is the same shape as `WEB_ONLY` in
// the parity test and `NEEDS_MORE_THAN_CHILDREN` in the fallback one. A
// generated screen would also have to typecheck and render, and the guard
// buys the property that matters -- nothing added later goes unseen --
// for a fraction of the machinery.
//
// The composite widgets are not here. `Combobox`, `Listbox`, `Menu`,
// `RadioGroup`, `Tabs`, `Toolbar` and `Tree` are ARIA patterns driven by
// props rather than children, they have fifty-six tests of their own in
// `@hozo/core`, and none of them accepts a `testID` at all -- which is its
// own finding and not one to fix in the same change as this.

// The four `probe-*` buttons at the foot of this screen are not part of
// the census. They exist to answer #357, where the compiled Continue
// button on the acceptance screen renders with no background and an
// accessibility frame the size of its label -- on both platforms, and
// still after #334, which fixed a real thing that turned out not to be
// this one.
//
// Every test in this repository passes while that is true, because
// `react-native-stub.js` makes `createAnimatedComponent` the identity:
// the layer where this breaks is one no test here can reach. So the next
// step is evidence rather than another guess, and each probe adds exactly
// one thing to the compiled output -- measured, not assumed:
//
//   probe-plain       Pressable,      a static style
//   probe-hover       HozoPressable,  + a callback style
//   probe-transition  HozoPressable,  + hozoTransition
//   probe-focus       HozoPressable,  + hozoFocusVisible
//
// The first run answered it: probe-hover was the only one that lost its
// style, which is the callback React Native drops when it reaches an
// animated component. Two more probes narrow what is left, because the
// acceptance screen's Continue button has the same ingredients as
// probe-focus and still draws no background:
//
//   probe-role        probe-focus + accessibilityRole and a label
//   probe-brand       probe-focus with the project theme colour
//   probe-in-list     the same button inside a FlatList header
//   probe-verbatim    every prop Continue has, including onPress
//
// The second run answered the first three: probe-hover draws now, and
// probe-role draws, so neither the callback nor the accessibility role
// is what keeps Continue invisible. probe-brand was below the fold and
// says nothing yet, which is why these three sit at the top of the
// screen rather than at the foot of it.
//
// The last is the Continue button's class list exactly. Each has a colour
// nothing else on this screen uses, so one screenshot scan says which ones
// drew; each has a frame in the tree, so the same run says which ones kept
// their padding.
import {
  Address,
  Article,
  Aside,
  Avatar,
  Badge,
  Breadcrumb,
  Button,
  Chip,
  Code,
  ColorPicker,
  CommandPalette,
  Del,
  Description,
  Details,
  Emphasis,
  Fieldset,
  Figcaption,
  Figure,
  FlatList,
  Footer,
  Header,
  Heading,
  Ins,
  Legend,
  Link,
  List,
  ListItem,
  Main,
  Mark,
  Meter,
  Nav,
  NoBreak,
  OtpInput,
  Pagination,
  Paragraph,
  Preformatted,
  Pressable,
  Progress,
  Ruby,
  RubyText,
  ScrollView,
  Search,
  Section,
  Separator,
  Small,
  Stepper,
  Strikethrough,
  Strong,
  Sub,
  Summary,
  Sup,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  Term,
  TermList,
  Text,
  TextInput,
  Time,
  Underline,
  View,
} from '@hozo/core'

/**
 * The census screen.
 *
 * Reached from `App.tsx` by pressing the button with `testID`
 * `smoke-gallery`, because a second registered component would need a
 * second activity and the smoke script already knows how to press things.
 */
export default function Gallery() {
  return (
    <ScrollView className="flex-1 bg-slate-50" testID="gallery">
      <Main className="p-4 gap-2" testID="gallery-Main">
        <Heading level={1} className="text-xl" testID="gallery-Heading">
          Gallery
        </Heading>

        {/* A canonical disabled input is still a real field, not a button
            or an exception in the census. No keyboard opens during its walk. */}
        <TextInput
          testID="gallery-TextInput"
          accessibilityLabel="Example disabled field"
          value="Example"
          disabled
          className="rounded-lg border border-slate-400 px-3 py-2 text-slate-900 disabled:opacity-50"
        />

        <Pressable
          className="rounded-lg bg-fuchsia-600 p-3 transition-colors duration-200 hover:bg-fuchsia-700 focus-visible:bg-fuchsia-800"
          accessibilityRole="button"
          accessibilityLabel="A probe with a role"
          testID="probe-role"
        >
          <Text className="text-white">Role and label</Text>
        </Pressable>

        <Pressable
          className="rounded-lg bg-brand p-3 transition-colors duration-200 hover:bg-blue-700 focus-visible:bg-blue-800"
          testID="probe-brand"
        >
          <Text className="text-white">Theme colour</Text>
        </Pressable>

        {/* Everything Continue has, on this screen instead of that one. If
            this draws, the difference is the screen rather than the
            element, and the next place to look is App.tsx's own compiled
            module. */}
        <Pressable
          className="rounded-lg bg-brand p-3 transition-colors duration-200 hover:bg-blue-700 focus-visible:bg-blue-800"
          accessibilityRole="button"
          accessibilityLabel="A probe that copies Continue"
          onPress={() => undefined}
          testID="probe-verbatim"
        >
          <Text className="text-center font-bold text-white">Verbatim copy</Text>
        </Pressable>

        {/* The acceptance screen renders its Continue button inside a
            FlatList header, and every probe so far has been in this
            ScrollView. If this one draws and Continue does not, the
            difference is the list rather than the button. */}
        <FlatList
          data={[{ id: 'only' }]}
          keyExtractor={(item) => item.id}
          testID="probe-list"
          ListHeaderComponent={
            <Pressable
              className="rounded-lg bg-teal-500 p-3 transition-colors duration-200 hover:bg-teal-600"
              testID="probe-in-list"
            >
              <Text className="text-white">In a list header</Text>
            </Pressable>
          }
          renderItem={() => <Text>List row</Text>}
        />
        <Header className="gap-1" testID="gallery-Header">
          <Text testID="gallery-Text">Text</Text>
          <Paragraph testID="gallery-Paragraph">Paragraph</Paragraph>
        </Header>

        <Nav accessibilityLabel="Sections" testID="gallery-Nav">
          <Link href="https://example.com" testID="gallery-Link">
            Link
          </Link>
        </Nav>

        <Breadcrumb
          ancestors={[{ label: 'Hozo', href: 'https://iray-tno.github.io/hozo/' }]}
          current="Gallery"
          testID="gallery-Breadcrumb"
        />

        <Section className="gap-1" testID="gallery-Section">
          <Strong testID="gallery-Strong">Strong</Strong>
          <Emphasis testID="gallery-Emphasis">Emphasis</Emphasis>
          <Underline testID="gallery-Underline">Underline</Underline>
          <Strikethrough testID="gallery-Strikethrough">Strikethrough</Strikethrough>
          <Del testID="gallery-Del">Del</Del>
          <Ins testID="gallery-Ins">Ins</Ins>
          <Code testID="gallery-Code">Code</Code>
          <Preformatted testID="gallery-Preformatted">{'Preformatted\n  text'}</Preformatted>
          <Mark testID="gallery-Mark">Mark</Mark>
          <Small testID="gallery-Small">Small</Small>
          <NoBreak testID="gallery-NoBreak">NoBreak</NoBreak>
          <Text>
            Sub<Sub testID="gallery-Sub">sub</Sub> and sup
            <Sup testID="gallery-Sup">sup</Sup>
          </Text>
          <Ruby testID="gallery-Ruby">
            漢<RubyText testID="gallery-RubyText">かん</RubyText>
          </Ruby>
          <Time dateTime="2026-09-07" testID="gallery-Time">
            7 September 2026
          </Time>
        </Section>

        <Article className="gap-1" testID="gallery-Article">
          <Aside testID="gallery-Aside">
            <Text>Aside</Text>
          </Aside>
          <Address testID="gallery-Address">
            <Text>Address</Text>
          </Address>
        </Article>

        <Search testID="gallery-Search">
          <Text>Search</Text>
        </Search>

        <Figure testID="gallery-Figure">
          <Figcaption testID="gallery-Figcaption">Figcaption</Figcaption>
        </Figure>

        <Fieldset testID="gallery-Fieldset">
          <Legend testID="gallery-Legend">Legend</Legend>
        </Fieldset>

        <List testID="gallery-List">
          <ListItem testID="gallery-ListItem">ListItem</ListItem>
        </List>

        <TermList testID="gallery-TermList">
          <Term testID="gallery-Term">Term</Term>
          <Description testID="gallery-Description">Description</Description>
        </TermList>

        <Details open testID="gallery-Details">
          <Summary testID="gallery-Summary">Summary</Summary>
          <Text>Disclosed</Text>
        </Details>

        <Separator testID="gallery-Separator" />

        {/* Two of them, which is an experiment rather than a census entry.
            `gallery-Progress` did not appear in the accessibility tree at
            all on the first device run, and there are two candidate
            reasons: it lowers to a `View` with no size, and a zero-area
            view is not something `uiautomator dump` reports -- or the role
            is reaching the platform and the instrument cannot see it,
            since Android answers `progressbar` with a `roleDescription`
            and that is not among the attributes a dump carries.

            Giving one of them a size separates the two. If the sized one
            appears and the bare one does not, it is the area; if neither
            appears, the role is not making the node reportable and the
            question moves to an instrument that can read a
            `roleDescription`. See #309. */}
        <Progress value={40} max={100} testID="gallery-Progress" />
        <Progress
          value={40}
          max={100}
          className="h-2 bg-slate-300"
          testID="gallery-ProgressSized"
        />
        <Meter value={0.6} accessibilityLabel="Disk usage" testID="gallery-Meter" />
        <Badge count={3} accessibilityLabel="3 unread messages" testID="gallery-Badge" />
        <Chip
          defaultSelected={false}
          onRemove={() => {}}
          className="self-start rounded-full bg-slate-200 px-3 py-1"
          removeClassName="px-2"
          testID="gallery-Chip"
        >
          Remote
        </Chip>
        <Avatar
          name="Ada Lovelace"
          status="online"
          className="size-10 rounded-full bg-slate-200"
          statusClassName="absolute bottom-0 end-0 size-3 rounded-full bg-emerald-500"
          testID="gallery-Avatar"
        />
        <Pagination
          defaultPage={5}
          pageCount={20}
          className="flex-row gap-1"
          itemClassName="px-2 py-1"
          currentItemClassName="bg-slate-800 text-white"
          disabledItemClassName="opacity-50"
          testID="gallery-Pagination"
        />
        <Stepper
          steps={[{ label: 'Account' }, { label: 'Profile' }, { label: 'Confirm' }]}
          activeStep={1}
          className="gap-2"
          stepClassName="flex-row items-center gap-2"
          indicatorClassName="size-6 items-center justify-center rounded-full border"
          currentIndicatorClassName="bg-slate-800 text-white"
          testID="gallery-Stepper"
        />
        <OtpInput
          length={6}
          accessibilityLabel="Verification code"
          className="gap-2"
          cellClassName="size-10 items-center justify-center rounded border border-slate-400"
          activeCellClassName="border-2 border-slate-800"
          testID="gallery-OtpInput"
        />
        {/* Closed: a palette is opened from a control, and an open one would
            cover the census. Rendered so the screen holds every component. */}
        <CommandPalette
          open={false}
          commands={[]}
          panelClassName="bg-white"
          testID="gallery-CommandPalette"
        />
        <ColorPicker
          defaultValue="#3b82f6"
          presets={['#ef4444', '#3b82f6', '#10b981']}
          accessibilityLabel="Theme colour"
          swatchClassName="size-8 rounded-full"
          selectedSwatchClassName="border-2 border-slate-900"
          sliderClassName="h-3 bg-slate-200"
          thumbClassName="size-5 rounded-full bg-slate-800"
          inputClassName="border border-slate-400 px-2"
          testID="gallery-ColorPicker"
        />
        <Table className="border border-slate-300" testID="gallery-Table">
          <TableCaption testID="gallery-TableCaption">Orders</TableCaption>
          <TableHeader testID="gallery-TableHeader">
            <TableRow>
              <TableHead className="px-2" testID="gallery-TableHead">
                Item
              </TableHead>
              <TableHead className="px-2">Price</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody testID="gallery-TableBody">
            <TableRow testID="gallery-TableRow">
              <TableCell className="px-2" testID="gallery-TableCell">
                Shortbread
              </TableCell>
              <TableCell className="px-2 text-right">$12</TableCell>
            </TableRow>
          </TableBody>
          <TableFooter testID="gallery-TableFooter">
            <TableRow>
              <TableCell className="px-2">Total</TableCell>
              <TableCell className="px-2 text-right">$12</TableCell>
            </TableRow>
          </TableFooter>
        </Table>

        <Button accessibilityLabel="A button" testID="gallery-Button">
          Button
        </Button>

        <Pressable
          href="/gallery-card"
          accessibilityLabel="A linked card"
          testID="gallery-Pressable"
        >
          <Text>Pressable link card</Text>
        </Pressable>

        {/* The four probes from #357; the file header says what they are for. */}
        <Pressable className="rounded-lg bg-red-500 p-3" testID="probe-plain">
          <Text className="text-white">Plain</Text>
        </Pressable>

        <Pressable
          className="rounded-lg bg-orange-500 p-3 hover:bg-orange-600"
          testID="probe-hover"
        >
          <Text className="text-white">Hover, no transition</Text>
        </Pressable>

        <Pressable
          className="rounded-lg bg-green-600 p-3 transition-colors duration-200 hover:bg-green-700"
          testID="probe-transition"
        >
          <Text className="text-white">Transition</Text>
        </Pressable>

        <Pressable
          className="rounded-lg bg-blue-600 p-3 transition-colors duration-200 hover:bg-blue-700 focus-visible:bg-blue-800"
          testID="probe-focus"
        >
          <Text className="text-white">Focus visible</Text>
        </Pressable>

        <View testID="gallery-View">
          <Text>View</Text>
        </View>

        <Footer testID="gallery-Footer">
          <Text>Footer</Text>
        </Footer>
      </Main>
    </ScrollView>
  )
}
