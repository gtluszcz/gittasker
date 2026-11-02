---
title: Choose the board's columns and sections from dropdowns
version: 5
type: feature
status: finished
updatedAt: 2026-11-02T20:49:30.648Z
summary: >-
  Columns and Sections in the board toolbar are now dropdown buttons
  ("Columns: Status") with a checked menu of the fields, keeping their
  rules (the columns' field disabled in Sections, the swap in Columns).
  The filters' popover became the shared Popover, and a DropdownMenu
  built on it (ARIA menu button: single choice, or a multi-select that
  stays open; disabled items; arrows, Home, End, type-ahead, Escape, Tab)
  is ready for the card subtitle task.
areas: [web]
related: [KA49brVl7A9Y9n6egeoFp, BMUN33ZUZpUOTgKpmjAsM, U960ZmVbpr4Od7RTmpbqh, W0sOFkLWlZpslcEl8bIyU]
pr: 32
---

## Definition

### Goal

The Columns and Sections selectors are segmented controls, one segment per
field, so they grow with every field added (Status, Day and Type today) and
already wrap the toolbar on narrower windows. Dropdowns keep them the same
size however many fields there are.

### Context

- The board toolbar's row has, on the right, the Columns selector (Status
  | Day | Type), the Sections selector (Status | Day | Type | None) and the
  layout switcher (horizontal / vertical, icons), all segmented controls
  (KA49brVl7A9Y9n6egeoFp, BMUN33ZUZpUOTgKpmjAsM). The filters sit at the
  left end of the row (U960ZmVbpr4Od7RTmpbqh), and their Filter button
  already opens a dropdown (a popover built in the app, no library).
- Rules: the field the columns use is disabled in Sections; choosing in
  Columns the field the sections use swaps the two. The fields are each
  defined once and the selectors list whatever fields exist.
- Earlier workers listed pop-up menus as the next step once the selectors
  got too wide.

### User's decisions

- "Columns and sections should be chosen from a dropdown selector instead
  of a picker like horizontal/vertical."
- The layout switcher (horizontal / vertical) stays a segmented control.

### Behaviour

- Columns and Sections are each a button showing the selector's name and
  current choice, with the field's mark if it has one (e.g. "Columns:
  ● Status", with a chevron) (my default for the wording). Clicking it
  opens a dropdown listing the choices: every field, plus None for
  Sections, each with its mark; the current one is checked.
- Choosing an item applies it at once and closes the dropdown. Escape or a
  click outside closes it without a change.
- In Sections, the columns' field is shown disabled (greyed, not
  choosable). In Columns, choosing the sections' field swaps them, as
  today.
- Keyboard: the button opens the dropdown with Enter, Space or the arrow
  keys; arrows move between items (skipping disabled ones), Enter picks,
  Escape closes and returns the focus to the button (my default).
- The dropdowns look like the filters' dropdown (same surface, spacing,
  check marks, theme tokens) in light and dark; if the filters' popover
  can be shared rather than duplicated, share it (it's also what the next
  card-subtitle task will need).
- The toolbar keeps its order: filters on the left; Columns, Sections and
  the layout switcher on the right. With the dropdowns, the right-hand
  controls fit on one row at narrower widths than today.
- Adding a field still needs no change to the selectors.
- Everything the selectors do is unchanged: the default (Status columns,
  Day sections), the swap, hand collapse settings, filters, both layouts.

### Out of scope

- Changing the layout switcher or the filters' behaviour.

### Docs

- `AGENTS.md`'s description of the board toolbar matches the dropdowns.

### Done when

- Columns and Sections are dropdowns with the behaviour above, by mouse
  and keyboard, in both themes.
- Every grouping combination can be reached as before.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Columns and Sections are now dropdown buttons ("Columns: Status" with a
chevron) opening a menu of the fields, built on a shared dropdown that the
filters' panel was turned into. The rules (disabled columns' field in
Sections, the swap in Columns) are unchanged, and the filters behave as
before. Checked by mouse and keyboard in a browser, in both themes.

### What was done

- The filters' popover became the app's shared dropdown panel (`Popover`):
  the same surface, dismissal (Escape, a press outside) and focus return,
  plus an option to line the panel up with the trigger's right edge and
  to give it a width. The filters use it unchanged, as a dialog, with the
  shared row and trigger-button styles.
- A `DropdownMenu` on top of it, the ARIA menu button pattern, ready for
  the card subtitle task (W0sOFkLWlZpslcEl8bIyU): items with a label, an
  optional group mark, and disabled items with a tooltip; a single-choice
  mode (`menuitemradio`, a check mark on the current item, a pick applies
  it and closes) and a multi-select mode (`menuitemcheckbox`, a pick
  toggles the item and the menu stays open); an accessible name and
  tooltip for an icon-only trigger.
- Keyboard: Enter, Space or the arrows on the button open the menu with
  the focus on the checked item (otherwise the first, the last with the up
  arrow); arrows (wrapping), Home, End and a typed letter move, skipping
  disabled items; Enter or Space picks; Escape closes with the focus back
  on the button; Tab closes and moves on. The focus logic is a pure module
  with unit tests.
- Columns and Sections use it, aligned to the right end of the toolbar, so
  their menus stay inside the window; the layout switcher stays a
  segmented control. A new `Checkmark` icon, drawn in the app's SF
  Symbols style.
- `AGENTS.md` describes the dropdown selectors, the shared `Popover` and
  `DropdownMenu`, and the new icon.

### Testing

- `yarn lint --force` and `yarn test --force` pass (the new navigation
  tests included).
- In headless Chromium (Playwright, from a scratch folder, not added to
  the repo) against a standalone server on port 3130, stopped afterwards:
  every keyboard and mouse behaviour above, the swap (Columns Day with Day
  sections gives Status sections), Day disabled in Sections with its
  tooltip and not choosable by click or typed letter, every combination
  reachable, only one menu open at a time, a second click on the button
  closing it, and the filters (add, edit by chip, Escape back to the chip,
  Reset) as before, with no console errors. Screenshots in light and dark
  and at 600 px width, where the right-hand controls still fit on one
  row (under the Filter button) and the menus stay in the window.
- The multi-select mode, which nothing uses yet, was checked with a
  temporary menu in the toolbar (toggling by click, Enter and Space, the
  menu staying open, values in item order, disabled items skipped), then
  removed.

### Decisions

- No field has a mark of its own (marks belong to a field's groups, e.g.
  each status's dot), so the buttons and items show the field's name
  only, not the "● Status" of the definition's example. Items accept a
  mark, for menus whose items have one (the subtitle task's Status and
  Type).
- The multi-select mode draws check marks, like macOS menus, not boxes:
  a filled box would need a white-on-blue colour the theme doesn't have.
  The indicator is in one place in `DropdownMenu` if the next task wants
  boxes.
- Disabled items are `aria-disabled` rather than `disabled`, so their
  tooltip shows in every browser; a click on one does nothing.
- Menu role (menu button pattern) rather than listbox, since the next task
  needs a checkbox menu that stays open, which menus support.
- The menus are aligned to the trigger's right edge and are as wide as
  their longest item (at least 160 px); the filters' panel keeps its
  width and left alignment.

### Follow-ups

- None needed. The card subtitle task (W0sOFkLWlZpslcEl8bIyU) can build
  its eye button on `DropdownMenu` in `many` mode with `triggerLabel`.
