---
title: Split the project page into panes, each with its own view
version: 8
type: feature
status: finished
updatedAt: 2026-11-05T12:03:27.316Z
createdAt: 2026-11-05T11:19:04.648Z
summary: >-
  Under a slim top bar (back link, project name and connection on the
  left, a small theme picker on the right, on every page), the project
  page is one screen of panes filling the window edge to edge, like
  Blender's editor areas, set apart only by 1px divider lines (the only
  gray lines are pane edges, none inside a pane). It starts
  with one board pane. Any pane can be split side by side or stacked,
  again and again, and the new pane copies the split one. Dividers move
  by drag or keyboard, and closing a pane gives its space to its
  neighbour (the last pane can't close). Panes keep 288x160px minimums
  and shrink in proportion when the window is too small. Each pane has a
  generic header (view picker; split and close buttons), then its view's
  controls row, then its content. Every control is one compact size,
  as tall as the theme picker. A view is one PANE_VIEWS entry; Board
  is the only one. Each pane has its own grouping, filters, layout, card
  subtitle and task dialog. The screen lives in Root's state and is
  never stored.
areas: [web]
related: [DoRZimJcK0L0y2FVX317e, KA49brVl7A9Y9n6egeoFp, U960ZmVbpr4Od7RTmpbqh, wkSsgh5zllCPz63davoV1, W0sOFkLWlZpslcEl8bIyU]
blockedBy: []
pr: 41
---

## Definition

### Goal

Let the user see the project in several ways at once on one screen, like
Blender's editor areas: the page is divided into panes, any pane can be
split again, and each pane shows a view picked in its own header. The
board becomes the first of these views, so new kinds of views can be
added later as more picker options.

### Context

- Today the project page (`/projects/<id>`) shows a header (the project's
  name and its connection status), then the board toolbar (filters,
  Columns, Sections, the layout switcher, the card subtitle eye button),
  then the board itself. There's one board per page.
- The board's grouping, layout and card subtitle choices are shared app
  state, kept across navigation and never stored. The filters are kept
  per project and never stored. Columns collapsed by hand are the
  board's own state. The theme picker sits fixed in the top right corner
  of every page.
- The task dialog opens from a card as a modal over the whole window, and
  closes when its task leaves the shown tasks (for example, because of a
  filter).
- Earlier board work: one kanban board (DoRZimJcK0L0y2FVX317e), grouping
  fields (KA49brVl7A9Y9n6egeoFp), filters (U960ZmVbpr4Od7RTmpbqh), the
  two layouts (wkSsgh5zllCPz63davoV1) and the card subtitle
  (W0sOFkLWlZpslcEl8bIyU).

### User's decisions

- "Like Blender allows you to have 3 window views inside one screen …
  it also has a picker inside each split pane that allows you to choose
  modeling/uv/nodes etc."
- "We have one screen, and the whole board of ours becomes an option in
  the split pane selector. You can then split the screen and choose
  another type of view in there."
- **Views:** Board is the only view in this task. The pane picker and
  the splits are built so that a new view can be added later as one more
  option. New views are separate tasks.
- **Splitting is nested, like Blender:** any pane can be split again,
  side by side or stacked, as often as you like. Dividers can be dragged,
  and panes can be closed (joined).
- **Settings are per pane:** each board pane has its own toolbar, with
  its own grouping, filters, layout and card subtitle, so two boards can
  show the same tasks grouped or filtered differently. The theme picker
  stays global.

### Behaviour

- **Starting state:** the project page opens with one pane showing the
  board, the same as today apart from the pane's header.
- **The pane header:** every pane has a slim header with the view picker
  (a dropdown, built like the board's other dropdowns, listing the views
  with the current one checked; just Board for now) and the pane's
  controls: split side by side, split stacked, and close (my default:
  buttons or a menu in the header, rather than Blender's corner drag,
  so splitting is discoverable and usable from the keyboard). In a board
  pane, the board's toolbar sits in or right under that header.
- **Splitting** divides the pane in two halves. The new pane starts as a
  copy of the split one (same view and settings, my default, as Blender
  does), and from then on the two are independent.
- **Dividers** can be dragged to resize the panes on either side. Each
  pane keeps a minimum size, so it can't be dragged away entirely (my
  default). A divider can also be moved from the keyboard: it's
  focusable, the arrow keys move it, and screen readers hear it as a
  separator with its position (my default).
- **Closing** a pane gives its space to the pane next to it. The last
  pane on the screen can't be closed (its close control is disabled).
- **Each pane scrolls on its own:** a board pane's columns scroll inside
  the pane (sideways in the horizontal layout, down in the vertical one),
  not the whole page. The project page's header stays above all panes,
  once. The theme picker's top right corner stays free.
- **A board pane** behaves exactly like today's board, inside its pane:
  its own toolbar, filters, grouping, layout, card subtitle, hand
  collapsed columns, the broken-files strip and the "No tasks match the
  filters" state. Changing one pane's settings never changes another's.
- **Task dialog:** clicking a card in any pane opens the same full-window
  dialog as today. It follows the shown tasks of the pane it was opened
  from: it closes if the task leaves that pane, and a related task
  hidden by that pane's filters is plain text (my default).
- **Live data:** all panes show the same live project. Splitting doesn't
  open more connections to the server.
- **Never stored** (my default, matching the theme, layout and filters):
  the arrangement of panes and their settings are not saved. A reload
  starts with one board pane. Moving to another project keeps the
  arrangement and each pane's grouping, layout and subtitle, while each
  pane's filters start empty for the new project, as filters do today
  (my default).
- **Narrow windows:** panes keep their minimum size, and the screen
  doesn't scroll sideways as a whole (my default; how a split looks when
  the window is too narrow for it is the worker's call, recorded under
  Decisions).
- The welcome page has no panes.

### Out of scope

- Any view other than Board (a task list, a dependency graph from
  `blockedBy`, and so on): later tasks, one per view.
- Saving the pane arrangement, or named screens or presets (Blender's
  workspaces tabs).
- Dragging a pane's corner to split or join, swapping panes, and
  maximizing one pane.

### Docs

- `AGENTS.md`: the pane screen (splits, dividers, closing, the view
  picker), how to add a view, that board settings are per pane, how the
  task dialog relates to panes, and that none of it is stored.

### Done when

- The project page opens as one board pane. Any pane can be split side
  by side or stacked, again and again, and the dividers resize the panes
  by mouse and by keyboard. Closing a pane gives its space to the pane
  next to it, and the last pane can't be closed.
- Two board panes can show different grouping, filters, layout and card
  subtitle at the same time, and changing one leaves the other as it is.
- The task dialog works from every pane as described.
- Adding a view is shown to need only its own definition (for example,
  with a temporary second view in the picker, removed before finishing).
  The report says how.
- New logic (the pane tree: splitting, closing, resizing, minimum sizes)
  comes with tests.
- The report has screenshots of a nested split with differently set-up
  boards, in light and dark themes.
- `yarn lint` and `yarn test` pass.

## Report

### Summary

Done. The project page is now one screen of panes under the project's
header, starting with one board pane. Any pane can be split side by side
or stacked, again and again. The dividers can be dragged or moved from
the keyboard, and a pane can be closed, the last one excepted. Each pane
has a view picker (Board only) and its own board settings. Adding a view
is one definition, shown with a temporary second view that was removed
before finishing. After the user's review (review round 1, below),
the project's header became a slim top bar shared with the theme picker.
The panes now fill the window edge to edge, set apart by thin divider
lines, and each pane has a generic header with its view's controls on
their own row below it.

### What was done

- **Pane tree** (pure, tested): a binary tree whose leaves are panes and
  whose splits divide their space side by side or stacked at a ratio.
  It has split (the new pane is a copy, on the right or below), close
  (the sibling, a pane or a whole split, takes the space; it also names
  the pane nearest the closed one, where the focus goes), resize, update
  a pane, and the layout. The layout places every pane and divider for
  the screen's size, keeps each side at least its minimum size (adding up
  the minimums of nested splits along the axis), and shrinks panes in
  proportion when the screen is too small. It also gives each divider its
  bounds, the position a drag or an arrow key moves it to, and whether a
  pane has room to split. 24 tests.
- **Pane screen:** the page is one window tall. Under the header (once)
  sits the screen, and each pane scrolls its own content. Each pane has a
  slim header with:
  - the view picker, a `DropdownMenu` like the board's other dropdowns;
  - the view's toolbar, portalled into the header (outdated: since
    review round 1 it has its own row under the header);
  - Split side by side, Split stacked and Close pane buttons, with new
    split icons drawn in the SF Symbols style.

  A split button is disabled, with a tooltip, when the halves wouldn't
  fit the minimum size. Close is disabled for the last pane ("The last
  pane can't be closed").
- **Dividers:** the 8px gaps between panes (outdated: 1px lines since
  review round 1), following the window splitter pattern:
  - `role="separator"`, its orientation set, `aria-valuenow` the first
    side's share in percent, with min and max, and `aria-controls` the
    panes on its first side;
  - pointer drag with pointer capture, and a cover over the screen
    during a drag that keeps the resize cursor;
  - the arrow keys along its split (16px, 64px with Shift), Home and End;
  - a blue line on hover (after a short delay), while dragging and on
    keyboard focus.
- **Views:** `PANE_VIEWS` defines each view once: its name, its initial
  state and its component, which gets `state` and `setState`. The picker,
  the panes and splitting all work from that list. Board is the only
  entry.
- **Board view:** the old dashboard's board, toolbar and dialog now make
  up one pane's view. The grouping, layout, card subtitle and filters are
  the pane's state, held in the screen's tree. The board view provides
  them through the existing `useBoardGrouping`, `useBoardLayout` and
  `useCardSubtitle` contexts, so the toolbar and the board needed almost
  no change. Filters are still kept with the project they were set on.
  Hand-collapsed columns, the broken-files strip and "No tasks match the
  filters" work per pane as before.
- **Task dialog:** each board pane has its own dialog. It follows that
  pane's shown tasks: it closes when the task leaves the pane, and a
  related task the pane's filters hide is plain text. On close, the focus
  goes back to the card in that pane. The dialog's title id is now
  unique per dialog (`useId`), the only change to the dialog.
- **The screen's state** (arrangement, views and every pane's settings)
  lives in `Root`, replacing the three board settings it held. It is
  never stored.
- AGENTS.md: a "Pane screen" passage (splits, dividers, closing, minimum
  sizes and narrow windows, the view picker, how to add a view, the
  state in `Root`). The board passages now say the settings, filters and
  dialog are per pane. The icons list and the test list are updated.

### Adding a view (shown, then removed)

A temporary "Task list" view (task titles, with a toolbar button
toggling newest or oldest first as its own state) took two changes:

1. Its component file. The component takes `PaneViewProps<State>` and
   renders its button inside `PaneToolbar` (since review round 1, the
   controls row under the header).
2. One entry in `PANE_VIEWS`:
   `list: definePaneView({ name: 'Task list', initialState: { ascending: false }, Component: TaskListView })`.

Nothing else changed: type check and lint passed as they were. The
picker listed both views. A pane switched to Task list, toggled its
state, and a split of it gave a copy with the same view and state, next
to a board pane. Both files were removed afterwards.

### How it was checked

- `yarn lint` and `yarn test --force` pass (web: 207 tests, 24 of them
  new for the pane tree).
- A scripted run in headless Chrome against a standalone server (port
  3200, a temporary data folder, this repo as the project). Steps and
  results:
  - Split to a | (b over c) and set each board up differently:
    - a: Type columns with Status sections, Status and Tags in the
      subtitle;
    - b: vertical layout, no sections, filtered to Type Fix;
    - c: Day columns (they start scrolled to the latest day), filtered
      to Type Feature.
  - Dragged the main divider from 50% to 37%.
  - Opened a card's dialog from b: one dialog opened, and closing it
    focused the card in b.
  - Keyboard on the stacked divider: two Arrow Downs took it from 50 to
    54, and End to 82, its maximum.
  - Narrowed the window to 700px: the panes shrank in proportion, the
    page didn't scroll sideways, and Split side by side was disabled.
  - Closed b: c took its space and got the focus. Closed another pane:
    one pane was left, and its Close was disabled.
- Screenshots (handed to the orchestrator, not committed): one board
  pane; the nested split with three differently set-up boards in light
  and in dark; the dialog opened from the filtered pane; a focused
  divider; the narrow window; the view picker with the temporary second
  view; and Task list panes next to a board.

### Decisions

- **Panes are laid out by the tree, absolutely positioned, as siblings
  in one list** (in reading order, which is also the tab order), not as
  nested flex boxes. Nested boxes would remount a pane whenever its
  place in the tree changed (every split and close), losing its scroll
  position, focus, open menus and hand-collapsed columns. Laid out this
  way, a split keeps the focus on the split button, and other panes stay
  as they were.
- **The screen's state lives in `Root`**, like the board settings did
  before. Navigating keeps the arrangement (to the welcome page and back
  too), and going to another project keeps it with each pane's settings
  (the definition's default). Filters start empty for another project.
- **Minimum pane size 288×160px** (a 16rem board column plus padding),
  8px dividers (1px since review round 1). **Narrow windows:** when the screen can't fit every
  minimum, the panes shrink in proportion to their minimums, so the page
  never scrolls sideways and each pane scrolls its own content. The
  stored ratio stays as dragged, so a wider window brings it back.
  Splitting is disabled in a pane too small for two minimum halves.
- ~~**The toolbar goes in the pane's header,** to save height in stacked
  panes. A pane narrower than about 42rem puts the toolbar on its own
  line under the picker and the buttons.~~ Replaced in review round 1
  by the user's decision: the view's controls always get their own row.
- **The horizontal board scrolls inside the pane in both directions,**
  with a minimum height of 16rem, so a short pane with a tall
  broken-files strip still shows columns, and the pane then scrolls.
- **Hand-collapsed columns aren't copied by a split** (they're the
  board's own state, not a setting). A new pane's columns start
  automatic.
- **Picking another view starts it afresh** (its initial state); a pane
  doesn't remember its earlier view's settings. With one view, this
  can't happen yet.
- **The pane's buttons** are icon buttons in the header, not Blender's
  corner drag, so they can be found and used from the keyboard (the
  definition's default).
- **`flushSync` on resize:** the screen is measured with a
  `ResizeObserver`, and the new layout is rendered at once. Without it
  the panes lag a frame behind a window resize. It needed a commented
  eslint disable.
- **Broken-files cards** in a pane narrower than 18rem now take the
  pane's width instead of overflowing it.

### Review round 1: the user's layout feedback

- **User's words:** "we lose too much space to the < Projects link and
  name of project + connected, this and the auto/light/dark selector
  should sit as a top line, narrow. I want no padding around panes, no
  rounded corners." And: "each pane should have generic pane controls on
  top (switcher on the left, split, xmark on the right) and then
  view-specific controls one line below". These override the earlier
  layout choices.
- **Top bar:** every page now sits under one slim top bar spanning the
  window (36px, a separator line under it).
  - On the project page, its left side has "‹ Projects", the project's
    name and the connection status, in small text.
  - The theme picker is on the right, as a new small size of the
    segmented control. It no longer floats over the page.
  - A page puts its part on the bar with a portal, the way a view puts
    its controls in its pane. The page under the bar fills the rest of
    the window and scrolls inside it.
- **Panes** fill the area under the bar edge to edge: no padding around
  or between them, no rounded corners, no borders. Panes are set apart
  only by 1px `separator` lines, the dividers.
  - A divider has an invisible grip reaching 4px into the panes on both
    sides, drawn above them.
  - A 3px blue line shows on hover (after a moment), while dragging and
    on keyboard focus.
  - Dragging and the keyboard work as before. The layout's divider size
    is now 1px.
- **Pane frame:** every pane has two compact rows, then the content.
  This is the structure every view plugs into.
  - The pane's header is the same for every view: the view picker on
    the left; split side by side, split stacked and close on the right.
  - The view's controls row comes below it, on its own line at every
    pane width. For Board, it's the board toolbar. A view supplies it by
    rendering its controls inside `PaneToolbar`; a view with no controls
    gets no row.
  - The pane owns the header; the view supplies its controls and its
    content. The rule that put the toolbar in the header when the pane
    was wide is gone.
- **Decision, the welcome page:** it gets the same slim top bar, with
  the theme picker on the right and nothing on the left. Its own big
  "gittasker" title stays on the page. The not-found, error and loading
  pages get the same bar, so the picker is in one place everywhere.
- AGENTS.md is updated: the pane screen is flush, there's a pane frame
  passage (header row, controls row), the dividers are 1px with a grip,
  the board toolbar is the controls row, and the theme section now
  describes the top bar. The old "keep the top right corner free" rule
  is now "the bar's right end is the picker's; page content in the bar
  goes on its left".
- Checked again: `yarn lint` and `yarn test --force` pass, and the
  scripted headless Chrome run passes as before:
  - drag, from 50% to 38%;
  - keyboard, from 50 to 53, and End to its maximum;
  - the dialog's focus going back to its pane;
  - a narrow window, with no sideways scroll and split disabled;
  - closing down to one pane, whose Close is disabled.

  New screenshots, handed to the orchestrator: the welcome page; one
  pane in light and dark; the nested split in light and dark; the
  dialog; a focused divider; the narrow window; one pane left.

### Review round 2: lines only at pane edges

- **User's words:** "I want the gray borders only around panes +
  between them."
- The only gray lines on the project page are now the pane edges: the
  dividers between panes, and the top bar's line where the pane screen
  meets it.
- The separator lines under the pane header and under the view's
  controls row are gone. The rows stay, set apart by their spacing.
- Nothing else inside a pane drew a line as pane chrome. Controls keep
  their own looks (buttons, cards, chips).
- The red error strip that appears under the top bar while the
  connection reports an error keeps its line, since it sits between the
  bar and the screen, not inside a pane.
- The dividers' grip and blue highlight are unchanged.
- AGENTS.md: the pane screen passage says the pane edges are the only
  gray lines and nothing inside a pane draws one.
- Checked again: `yarn lint` and `yarn test --force` pass, and the
  scripted headless Chrome run passes as before. New screenshots
  (`r3-`): one pane in light and dark, the nested split in light and
  dark, and the other states.

### Review round 3: one compact control size

- **User's words:** "the controls of ours need to have less padding and
  should not be that tall. I'd like them all to be the height of the
  Auto/Light/Dark switcher, even if they contain an icon."
- **One shared size** in a small module, used instead of per-control
  sizes:
  - `CONTROL_SIZE`: 22px tall (the theme picker's height), 12px text;
  - `CONTROL_SQUARE`: an icon-only button, 22px square;
  - `CONTROL_ICON`: 14px icons, scaled down to fit rather than making a
    control taller.
- **Where it's used:**
  - The shared dropdown trigger class uses it, so the view picker,
    Filter, Columns, Sections and the eye all follow. Padding is down to
    8px, with smaller corners.
  - The segmented control now has only this one size; the small-size
    option from round 1 is gone. That covers the theme picker and the
    layout switcher.
  - The filter chips (with a smaller remove button) and Reset use it.
  - So do the pane's split, split stacked and close buttons.
- **Measured** in the headless run: every one of these is 22px tall,
  the same as the theme picker.
- **Pane rows:**
  - The header has 4px of padding top and bottom, so it's 30px tall.
  - The controls row has no top padding, since there's no line between
    the rows anymore, and 4px at the bottom.
  - The board toolbar's gaps are tighter, and wrapped lines are 4px
    apart.
- **Decision, menus and popover panels:** they keep their roomier rows
  (13px text), which look fine next to the smaller triggers in the
  screenshots.
- **Decision, trade-off:** 22px controls are smaller targets than the
  28px ones before. That's still fine for a pointer, and every control
  keeps its full keyboard behaviour and its 2px focus ring. On a touch
  screen they'd be tight, but this is a desktop app.
- AGENTS.md has a "Control size" passage: the shared size, what uses
  it, and that new controls take it rather than sizes of their own.
- Checked again: `yarn lint` and `yarn test --force` pass, and the
  scripted headless Chrome run passes as before. Screenshots (`r4-`):
  one pane in light and dark, the nested split in light and dark, an
  open Columns dropdown, the filter popover (fields, then values), and
  the other states.

### Merge with format version 8

- PR #40 (task a1YddpI18kVoJnIweIRyO: `blockedBy` in format version 8,
  and the dialog's Blocked by row) was merged to `main` after this
  branch started, so `main` was merged in. It conflicted only in the old
  dashboard page, where #40 had added the blocker lookup. The page stays
  the short header-and-screen page. The lookup moved to the board view,
  per pane: "shown" is that pane's shown tasks (after its filters), and
  titles and statuses come from all the board's tasks.
- The task dialog merged on its own: #40's Blocked by row sits alongside
  this task's per-dialog title id. In AGENTS.md, the Blocked by passage
  now says the pane's filters decide whether a blocker is a button.
- Checked again: `yarn lint` and `yarn test --force` pass. In headless
  Chrome, a throwaway repo held a v8 chain (A finished; B blocked by A
  and an unknown id; C blocked by B), split into two board panes, the
  second filtered to To do.
  - In the filtered pane, B's dialog shows A as plain text with
    Finished, and the unknown id as "No task with this id".
  - C's blocker B is a button there, and it opens B in the same dialog.
  - In the unfiltered pane, A is a button.
- This file was upgraded to version 8 (`blockedBy: []`) in the edit that
  finished it again.

### Follow-ups

- A tag for the project page's views and panes (e.g. `board` or
  `panes`) would fit this and the later view tasks. No tags are in use
  yet, so it needs the user's approval; left out.
- With the toolbar on its own lines, a very short pane in a narrow
  window can be all header (the minimum height doesn't count the
  header). A compact toolbar for narrow panes could be a later polish.
- New views (task list, dependency graph) are separate tasks, as
  planned.
