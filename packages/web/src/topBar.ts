import { createContext } from 'react'

// Where a page puts its parts of the top bar (`TopBarContent`): `start`,
// the bar's left side, and `end`, right before the theme picker, which
// stays at the bar's right end. The bar is `Root`'s, on every page. `null`
// until the bar has rendered. In its own module so React hot reload keeps
// working for the pages.
export type TopBarSlots = {
  start: HTMLElement | null
  end: HTMLElement | null
}

export const TopBarSlotsContext = createContext<TopBarSlots>({
  start: null,
  end: null,
})
