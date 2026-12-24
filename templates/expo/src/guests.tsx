import { createContext, type ReactNode, useContext, useState } from 'react'

const Guests = createContext<{ guests: string[]; invite: (email: string) => void }>({
  guests: [],
  invite: () => {},
})

export const useGuests = () => useContext(Guests)

/** Above the router, so the list is still there when a screen closes. */
export function GuestsProvider({ children }: { children: ReactNode }) {
  const [guests, setGuests] = useState<string[]>([])
  const invite = (email: string) =>
    setGuests((current) => (current.includes(email) ? current : [...current, email]))
  return <Guests.Provider value={{ guests, invite }}>{children}</Guests.Provider>
}
