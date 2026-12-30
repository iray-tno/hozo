---
'@hozo/compiler': minor
---

React Native: a `View` whose text classes are chosen by a prop now gives them to every `Text` inside it, with its caller's classes over them. Take `const Note = ({ tone, children, className }) => <View className={cx(tone === 'warn' ? 'text-amber-700' : 'text-zinc-700', className)}>{children}</View>` in another file. `<Note className="text-red-500"><Text>Late</Text></Note>` kept the component's colour, and a `Text` drawn by a component of yours, or inside a `Note` whose `tone` is known only at run time, had no colour from it at all.

The `NOT_WIRED_ON_NATIVE` warning for such a `View` is gone with it. Text classes under `dark:`, `md:` or a state still reach only a `Text` the compiler can see, and still warn.
