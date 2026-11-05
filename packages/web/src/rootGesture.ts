// The Graph's "make it the root" gesture on a task card: Shift + a click
// (anywhere a plain click opens the task dialog, and on the card's own
// buttons too), or Shift + Enter on the focused card. The task becomes
// the pane's root, as if picked in the root combobox.

// The modifier keys of a click or a key press
export type GestureKeys = {
  shiftKey: boolean
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
}

// Whether a click (or Enter) is the gesture: Shift and no other modifier,
// so Shift with Ctrl, Alt or Cmd keeps whatever the click did before
export function isRootGesture(keys: GestureKeys): boolean {
  return keys.shiftKey && !keys.altKey && !keys.ctrlKey && !keys.metaKey
}

// The root the gesture on a task's card picks: that task, or `undefined`
// when it's the root already (nothing changes then)
export function gestureRoot(
  taskId: string,
  root: string | undefined
): string | undefined {
  return taskId === root ? undefined : taskId
}
