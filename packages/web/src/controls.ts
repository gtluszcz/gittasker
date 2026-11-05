// The one size of the app's controls (the user's decision): every button,
// dropdown trigger, chip and segmented control in the top bar, a pane's
// header and a view's controls row is as tall as the theme picker, with
// small text and little padding, whether it holds text or an icon. Build
// new controls with these, not sizes of their own.

// A control's height (22px) and text (12px)
export const CONTROL_SIZE = 'h-5.5 text-xs'

// An icon-only button: a square of the same height
export const CONTROL_SQUARE = 'size-5.5'

// An icon in a control: scaled to fit, so it never makes the control
// taller
export const CONTROL_ICON = 'size-3.5'
