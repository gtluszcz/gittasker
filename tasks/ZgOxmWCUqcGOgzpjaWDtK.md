---
title: Split the project page into panes, each with its own view
version: 7
type: feature
status: to_do
updatedAt: 2026-11-05T11:21:19.545Z
createdAt: 2026-11-05T11:19:04.648Z
summary: >-
  The project page becomes one screen of panes, like Blender's editor
  areas. Any pane can be split again side by side or stacked, as often as
  you like, with draggable dividers, and panes can be closed. Each pane
  has a view picker (only Board for now; other views come as later
  tasks) and its own settings: grouping, filters, layout and card
  subtitle.
areas: [web]
related: [DoRZimJcK0L0y2FVX317e, KA49brVl7A9Y9n6egeoFp, U960ZmVbpr4Od7RTmpbqh, wkSsgh5zllCPz63davoV1, W0sOFkLWlZpslcEl8bIyU]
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
