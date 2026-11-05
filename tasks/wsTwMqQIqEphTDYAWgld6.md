---
title: Keep a narrow pane's board controls on one line
version: 8
type: feature
status: finished
updatedAt: 2026-11-05T12:49:36.606Z
createdAt: 2026-11-05T12:14:31.924Z
summary: >-
  A board pane's controls row never wraps: it stays one 22px line at every
  width down to the 288px minimum. Each pane picks the roomiest step that
  fits, from its controls' measured widths (a pure, tested module).
  Columns and Sections always show an icon. First they drop their name
  ("▥ Status") and the filter chips are cut down to 140px. Then the chips
  go into the Filter button ("Filter · 2"), whose panel lists them,
  editable and removable, with Reset. Then Columns, Sections, the layout
  switcher and the eye all go into a More (…) panel together (all or
  nothing, the user's decision), each working as in the row. Nested
  popovers close one at a time with Escape. AGENTS.md says a new control
  in the row must say how it compacts.
areas: [web]
related: [ZgOxmWCUqcGOgzpjaWDtK, Zh3VKwlGLJCExbslLfuFg, U960ZmVbpr4Od7RTmpbqh]
blockedBy: []
pr: 43
---

## Definition

### Goal

Stop narrow panes losing their height to controls. A board pane in a
narrow split shows its controls row on two or more lines, so a short
pane can be almost all chrome. The row should stay one line, whatever
the pane's width, and every control should stay reachable.

### Context

- The project page is a screen of panes (ZgOxmWCUqcGOgzpjaWDtK). Each
  pane has a header row (view picker; split side by side, split stacked,
  close) and, below it, the view's own controls row. Every control is
  22px tall, the height of the theme picker; a pane is at least 288px
  wide.
- A board pane's controls row has, on the left, the Filter button, one
  chip per filter ("Type: Fix ×") and Reset; on the right, the Columns
  and Sections dropdowns ("Columns: Status"), the layout switcher
  (horizontal / vertical) and the eye button (card subtitle). Today, when
  the pane is too narrow, the row wraps: e.g. in a half-width pane,
  Filter sits on one line and Columns, Sections, layout and the eye on
  the next; with filters set, it takes more lines.
- The worker on ZgOxmWCUqcGOgzpjaWDtK suggested this as a follow-up; the
  user chose to do it.

### User's decisions

- "Compact controls for narrow panes": do it.
- Earlier, on the pane screen: every control is the height of the
  Auto/Light/Dark switcher, even with an icon, and controls have little
  padding. That stays.

### Behaviour

- **One line, always:** a board pane's controls row is a single 22px
  line at every pane width from the minimum up, and never wraps. Wide
  panes look as they do today.
- **Getting more compact as the pane narrows** (my default, the worker
  may refine the steps and their order; the report says which steps
  exist and at what widths they apply):
  - Columns and Sections drop their "Columns:" / "Sections:" prefix and
    show an icon plus the chosen field instead (their name stays in the
    tooltip and for screen readers).
  - The filter chips collapse into the Filter button, which then shows
    how many filters are set (e.g. "Filter · 2"); opening it lists the
    filters, each one editable and removable as a chip is today, plus
    Reset.
  - At the narrowest, the controls that still don't fit move into one
    "More" (…) menu at the right end of the row, in their usual order,
    each working as it does in the row.
- **Nothing is lost:** every control can be reached and used at every
  width, by mouse and keyboard, and screen readers hear the same names
  as today. Changing a pane's width (dragging a divider, resizing the
  window, splitting) updates the row at once, without flicker, and an
  open menu or popover isn't left pointing at a control that moved.
- **Per pane:** each pane fits its own row to its own width; panes of
  different widths can show different steps at the same time.
- **Other views** get no new rules from this; the compact steps belong
  to the board's controls.

### Out of scope

- The pane header row (view picker, split and close buttons), which
  already fits at the minimum width.
- Changing what the controls do, or the pane's minimum size.

### Docs

- `AGENTS.md`: how the board's controls row compacts, and that new
  controls in the row must say how they compact (or go into the More
  menu).

### Done when

- At every board pane width from the minimum up, with no filters and with
  several filters set, the controls row is one line, and every control
  works from it (or from its compacted form or the More menu), by mouse
  and keyboard.
- The report has screenshots of the row at a wide, a half-width and the
  minimum width, with and without filters, and an open More menu, in
  light and dark.
- New logic (e.g. which step applies at which width) comes with tests.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

The board pane's controls row is now one 22px line at every width from
the 288px minimum up, with or without filters. As the pane narrows it
steps through more compact forms: selectors without their names (they
always show an icon), then cut-short filter chips, then the chips inside
the Filter button, then a More (…) menu holding all the right-hand
controls at once. Each pane picks its own step from the measured widths
of its controls, so panes of different widths show different steps side
by side. Review round 1 (below) changed the icons and the More step; the
first round's text is marked where it no longer holds.

### What was done

- **The steps** (roomiest first; each pane takes the first one that
  fits):
  1. As before: Filter, the chips and Reset; "Columns: Status",
     "Sections: Day", the layout switcher, the eye.
  2. **Icon selectors and cut chips.** *(Changed in review round 1: the
     icon is now there in every step, and this step only drops the
     name.)* Columns and Sections show an icon
     plus the choice ("▥ Status"). The name stays in the tooltip and in
     the accessible name ("Columns: Status", as before). The chips may
     also be cut short with an ellipsis, each down to 140px (a narrower
     chip keeps its width). Chips are never cut while the selectors
     still show their names.
  3. **Chips in the Filter button.** The chips and Reset go into the
     Filter button, which shows the count ("Filter · 2"; screen readers
     hear "Filter, 2 set"). Its panel lists:
     - the filters as chips: a click edits one in the same panel (with
       Apply and a back button), the X removes it, and the panel stays
       open;
     - Reset;
     - then the fields to add a filter, as before.
  4. **More.** *(Changed in review round 1: all four go into More at
     once.)* The controls at the right end (Columns, Sections, layout,
     eye) go into a More (…) button at the end of the row, one at a
     time from the right. A step that saves no room is skipped: the eye
     alone in More is no narrower than the eye in the row, so in
     practice the eye and the layout switcher go together. More opens a
     panel with those controls in their usual order. Each has its name
     on the left and works as in the row; its menu opens from the
     panel.
- **Where the steps apply** *(outdated, see review round 1)*, in a
  1280px window with this repo's tasks:
  - **One pane (1264px row):** step 1, with or without two long filters.
  - **Half width (624px row):** step 2 with no filters; step 3 with two
    filters (Status: 3 values, Type: 2).
  - **About 775px row with those filters:** step 2 with the chips cut.
  - **Minimum pane (272px row):** Filter (or "Filter · 2"), "▥ Status"
    and More, which holds Sections, Layout and Card subtitle.
  - **No filters, row widths 288–672px:** More holds Sections, layout
    and eye up to about 300px, then layout and eye up to about 400px,
    then nothing.

  The exact widths depend on the field names and the filters.
- **Choosing a step:** a small pure module, tested, holds the steps and
  picks one. Given the row's width and each control's width in each of
  its forms, it returns the roomiest step that fits, allowing half a
  pixel for rounding. The gaps are fixed: 8px between controls, and at
  least 12px between the filters and the controls on the right.
- **Measuring:** the toolbar keeps a hidden, inert copy of every control
  in every form (both Filter buttons, each chip, Reset, both forms of
  each selector, the layout switcher, the eye, More) and measures it.
  - A `ResizeObserver` watches the row and each measured control. It's
    set up again when the filters or the grouping change, so new chips
    and new selector values are measured too.
  - Updates are applied with `flushSync`, as the pane screen does, so a
    width change never paints a step that doesn't fit.
  - Nothing in the copy can be focused or heard.
- **Nested popovers:** `Popover` now keeps a stack of the open ones, so
  Escape closes only the latest. In a menu opened from the More panel,
  Escape closes the menu and the panel stays open; a second Escape
  closes the panel and the focus goes back to More. `Popover` also
  takes a `className` for its wrapper, used to keep the Filter button
  from shrinking.
- **New icons,** drawn in the SF Symbols style:
  - `ChartBarFill`: `chart.bar.fill` hanging upside down, like a board's
    columns. The compact Columns selector.
  - `RectangleGrid1x2Fill`: the compact Sections selector.
  - `Ellipsis`: More.
- **AGENTS.md:**
  - The board toolbar passage describes the one-line rule, the steps,
    how they're measured, and that **a new control in the row must say
    how it compacts**: a form of its own (a step, measured with the
    others) or a place among the controls that go into More. It may
    never wrap.
  - The filters passage no longer says the chips wrap.
  - The dropdowns passage covers nested popovers.
  - The icon list and the list of tested modules are updated.
- **Checked:** `yarn lint` and `yarn test` pass (web: 225 tests,
  16 of them new). A headless Chrome script against the standalone
  server, port 3200, temporary data folder:
  - **Row size:** the row is 22px tall and nothing sticks out at a wide,
    a half and the minimum pane width, in light and dark, with and
    without filters.
  - **Divider drag:** dragged across the whole range (about 680 frames,
    with and without filters), every frame checked for a control that
    overflows, overlaps another or leaves the line: none.
  - **Keyboard on More:** Enter opens More with the focus on its first
    control. The down arrow opens the Sections menu inside it, and
    Escape closes only that menu. Picking Type by typing "t" applies it
    and keeps More open. Escape closes More, with the focus back on its
    button.
  - **The collapsed Filter panel:** added two filters from it, edited
    the Status filter (Apply), removed Type (the panel stayed open,
    with the focus on the remaining chip), then Reset.
  - **Widening the pane** brings the full controls back.

### Decisions

- **More is a panel holding the real controls, not a menu of menu
  items.** It's a `Popover` with the dialog role, named "More board
  controls". Each moved control is the same component as in the row,
  with a visible name next to it; the name is hidden from screen
  readers, since every control already names itself. This keeps every
  control working exactly as in the row, by mouse and keyboard, and
  reuses `DropdownMenu` and `SegmentedControl` instead of
  re-implementing them as nested menu items.
- **The selectors are compact inside More too,** since the name is
  already on the left.
- **Chips are cut to at most 140px**, not less. At 96px a chip read
  "Type: ▬ ..", which says nothing; below 140px it's better to collapse
  them into the Filter button.
- **Order of the steps:** the definition's default order, with the chip
  cut added inside the second step. The Filter button never goes into
  More: it's the only way to the filters.
- **What moves, and what closes:** a control that moves (into More, or
  a chip into the Filter button) is a new instance in its new place.
  - If its menu or popover was open, it closes, rather than pointing at
    a control that moved.
  - A control that only changes form (a selector losing its name, the
    Filter button gaining its count) stays the same instance, so its
    open menu stays.
  - Resizes come from dragging a divider (which dismisses popovers
    anyway) or from resizing the window.
- **Gaps:** one 8px gap between all controls on the right (Columns and
  Sections were 12px apart before) and at least 12px between the
  filters and the right-hand controls (16px before), so the math is
  simple and the row tighter.

### Follow-ups

- If a chip popover is open and a window resize collapses the chips,
  the popover closes and the focus falls back to the page body, not to
  the Filter button. Rare; worth a small fix if it ever matters.

### Review round 1: icons always, More all or nothing

- **User's words:** "I think columns and sections could use the icons
  even in the widest variant; in the narrow versions put all or nothing
  into the '...' more icon on the right."
- **Icons always:** the Columns and Sections dropdowns show their icon
  (the hanging bars, the two stacked blocks) in every form, in the row
  and in the More panel.
- **More is all or nothing:** Columns, Sections, the layout switcher and
  the eye are either all in the row or all in the More panel, never
  split. The one-at-a-time step is gone, so there are now four steps:
  1. icon + "Columns: Status", icon + "Sections: Day", chips whole;
  2. icon + "Status", icon + "Day" (names in the tooltip and the
     accessible name), chips cut down to 140px each;
  3. the chips and Reset in the Filter button ("Filter · 2");
  4. the Filter button (with the chips in it) and More, which holds all
     four right-hand controls in their order.
- **Where the steps apply** now, with this repo's tasks. Widths are the
  row's (the pane is 16px wider), measured while dragging a divider:
  - **No filters:** step 1 from a 457px row, step 2 from 343px to
    456px, step 4 up to 342px. Step 3 changes nothing without filters,
    so it's skipped. So a 1280px window's half pane (624px row) shows
    step 1, and a pane at the 288px minimum (272px row) shows Filter
    and More.
  - **Two filters** (Status: 3 values, Type: 2): step 1 needs more than
    a 963px row (a single pane in a 1280px window has it). Step 2
    applies from 690px to 963px, step 3 from 361px to 689px (the half
    pane), and step 4 up to 360px.
- **Fit module:** a step now says whether the right end is in More
  (yes or no) instead of how many controls are. Its tests are updated:
  14 cases, including one that the right end goes into More all at
  once.
- **AGENTS.md:** the steps passage, the selectors' description (the
  icon in every form) and the icon list.
- **Checked again:**
  - `yarn lint` and `yarn test --force` pass.
  - Headless Chrome, port 3200: the row is 22px and nothing sticks out
    at wide, half and minimum widths, in light and dark, with and
    without filters.
  - A divider drag through the whole range (about 680 frames, with and
    without filters) has no frame with a control overflowing,
    overlapping another or wrapping.
  - By keyboard, More opens with the focus on Columns. The down arrow
    opens the Columns menu inside it, and Escape closes only that menu.
    Typing "t" picks Type and keeps More open. Escape closes More, with
    the focus back on its button.
  - The collapsed Filter panel's add, edit, remove and Reset work as
    before.

#### Decisions

- **How "icons always" reads** (the orchestrator's reading, open to the
  user's correction):
  - The widest form is the icon plus "Columns: Status" (the name text
    stays).
  - The compact form is the icon plus "Status".
  - In the More panel the selectors are compact, since each row of the
    panel has the name on its left.
