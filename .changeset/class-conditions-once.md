---
'@hozo/compiler': patch
---

A condition in `className` runs once, and only when its branch is taken. ``<View className={user ? `p-2 ${user.admin ? 'p-4' : 'p-8'}` : 'p-2'} />`` threw on the Web without a `user`, because the compiler read `user.admin` for a class of its own. A function called as a condition, such as `isWide() ? 'p-4' : className`, ran again for each class and part that depends on it.
