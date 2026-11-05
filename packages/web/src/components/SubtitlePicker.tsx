import { useCardSubtitle } from '@monorepo/web/src/boardLayout'
import {
  SUBTITLE_ITEM_IDS,
  SUBTITLE_ITEMS,
} from '@monorepo/web/src/cardSubtitle'
import type { SubtitleItemId } from '@monorepo/web/src/cardSubtitle'
import { DropdownMenu } from '@monorepo/web/src/components/DropdownMenu'
import type { DropdownItem } from '@monorepo/web/src/components/DropdownMenu'
import { Eye } from '@monorepo/web/src/components/icons/Eye'
import { CONTROL_ICON } from '@monorepo/web/src/controls'

const subtitleItems = SUBTITLE_ITEM_IDS.map(
  (id): DropdownItem<SubtitleItemId> => ({
    value: id,
    label: SUBTITLE_ITEMS[id].name,
  })
)

// The eye button, at the right end of a view's controls row (on the board,
// right after the layout switcher; in the Graph, the only control there):
// a menu of every subtitle item (`SUBTITLE_ITEMS`), each toggled on or off
// for every card of the pane at once. It stays open while toggling, so
// several go in one go. The choice is the pane's (`CardSubtitleContext`).
export function SubtitlePicker() {
  const { subtitle, setSubtitle } = useCardSubtitle()
  return (
    <DropdownMenu
      label="Card subtitle"
      trigger={<Eye className={CONTROL_ICON} />}
      triggerLabel="Card subtitle"
      items={subtitleItems}
      selection={{ mode: 'many', values: subtitle, onChange: setSubtitle }}
      align="end"
    />
  )
}
