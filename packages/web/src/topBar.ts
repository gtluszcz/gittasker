import { createContext } from 'react'

// Where a page puts its part of the top bar: the bar's left side, before
// the theme picker (`TopBarContent`). The bar is `Root`'s, on every page.
// `null` until the bar has rendered. In its own module so React hot
// reload keeps working for the pages.
export const TopBarSlotContext = createContext<HTMLElement | null>(null)
