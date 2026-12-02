import { Text, View } from '@hozo/core'

/**
 * The day's number, with today underlined: the `renderDay` all four calendars
 * share. Today's marker cannot be a variant.
 *
 * `@hozo/form` marks today with `aria-current="date"`, and that is not a
 * boolean: Tailwind spells it `aria-[current=date]:` and Hozo implements only
 * the boolean states, so the class would be reported rather than compiled
 * (which it now is -- the diagnostic learned the bracket form in #679). A
 * `data-hozo-today` attribute would be the other way, and it is `@hozo/form`'s
 * to add, not this package's.
 *
 * So the marker is drawn where the information already is: `renderDay` is
 * handed `today` by the component that knows. An underline rather than a ring,
 * so it reads on a cell that is also selected -- where a ring would be the
 * selected fill's own edge.
 *
 * It is a `::after`, so a reader hears nothing extra: `aria-current="date"`
 * already says it, in the one channel that carries it.
 *
 * Drawn as a border rather than as a 2px box, because 2px is not on this
 * package's grid of 4 and a hairline is ink rather than layout -- the
 * exemption `grid.test.ts` spells out. A zero-height element with a bottom
 * border is a 2px line whose height is 0.
 *
 * Written here, in a component, rather than kept beside `CALENDAR` in
 * `calendar-look.ts`: the compiler reads a class it can see in the file, and
 * a constant imported from another module it cannot, so the marker used to
 * reach every app as an unresolved class with a warning attached (#2509).
 * The four calendars shared one copy of this function anyway.
 *
 * On a `View` of its own, around the number, not on the number's `Text`.
 * React Native nests a `Text` inside another as inline text, which takes
 * typography and colour but no box, so `relative`, `absolute` and a border
 * on it are an error there; a `View` takes them, and draws `after:` as a
 * child of its own. While the class was an imported constant, Native read it
 * at run time and drew nothing. The Web cell is a `<td>`, which holds a
 * `<div>` as readily as a `<span>`.
 *
 * `inset-x-0`, the width of the number's box: the cell's `p-2` already
 * keeps it off the edges. It was `inset-x-2` on an inline `<span>` as
 * wide as the digits, which left a line 1px wide -- on the published docs,
 * today showed no mark at all.
 *
 * The number's `Text` repeats the cell's `text-center text-sm leading-6`.
 * On the Web the `<td>` already gives it those, so they change nothing
 * there. On Native, `@hozo/form` styles a plain number itself but places an
 * element as it is, so this `Text` gets none of the cell's typography. Without
 * `leading-6` the number sat about 1.3dp above its neighbours, and without
 * `text-center` it sat to the left of its own underline (Android, #2523).
 * The colour is not repeated: on the Web the `<td>`'s colour follows
 * selection and range state, and a colour set here would override it.
 *
 * A caller who passes their own `renderDay` replaces the underline with it,
 * which is the bargain `Tree` makes for the same reason.
 */
export const renderCalendarDay = ({ date, today }: { date: { day: number }; today: boolean }) =>
  today ? <TodayMark>{date.day}</TodayMark> : date.day

/**
 * A component of its own, with a block body: on Native the accent follows
 * the colour scheme, which takes a hook, and a hook cannot run in the
 * concise arrow above.
 */
function TodayMark({ children }: { children: number }) {
  return (
    <View className="relative after:content-[''] after:absolute after:inset-x-0 after:bottom-0 after:h-0 after:border-b-2 after:border-hozo-accent">
      <Text className="text-center text-sm leading-6">{children}</Text>
    </View>
  )
}
