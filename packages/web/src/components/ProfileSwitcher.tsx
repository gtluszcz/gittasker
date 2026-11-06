import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import type { FormEvent, MouseEvent } from 'react'
import { DropdownMenu } from '@monorepo/web/src/components/DropdownMenu'
import type { DropdownItem } from '@monorepo/web/src/components/DropdownMenu'
import { Chevron } from '@monorepo/web/src/components/icons/Chevron'
import { Plus } from '@monorepo/web/src/components/icons/Plus'
import { Xmark } from '@monorepo/web/src/components/icons/Xmark'
import { popoverTriggerClass } from '@monorepo/web/src/components/Popover'
import { CONTROL_ICON } from '@monorepo/web/src/controls'
import { DEFAULT_PROFILE } from '@monorepo/web/src/dashboardSetup/profiles'
import { PROFILES_LOCKED } from '@monorepo/web/src/dashboardSetup/setupStore'
import { useSetupStore } from '@monorepo/web/src/paneScreen'

// The project's profiles, next to the theme picker: the current one's name
// (cut short when long, the whole name on hover) opening a menu of them.
// Picking one shows it; the menu also adds one, and removes any but Default.
// While the dashboard isn't being saved none of that could be kept, so it's
// all disabled, saying why.
export function ProfileSwitcher() {
  const store = useSetupStore()
  const { current, profiles, problem } = useSyncExternalStore(
    store.subscribe,
    store.getProfiles
  )
  const element = useRef<HTMLDivElement>(null)
  const [naming, setNaming] = useState(false)

  const locked = problem !== undefined

  const items = profiles.map(
    (name): DropdownItem<string> => ({
      value: name,
      label: name,
      title: name,
      // The current one stays, so the menu has somewhere to put the focus
      disabled: locked && name !== current,
      disabledTitle: PROFILES_LOCKED,
      action:
        name === DEFAULT_PROFILE
          ? undefined
          : {
              label: `Remove profile ${name}…`,
              icon: <Xmark className={CONTROL_ICON} />,
              disabled: locked,
              disabledTitle: PROFILES_LOCKED,
              onSelect: () => {
                const question = `Remove the profile “${name}”? Its panes and settings will be gone.`
                if (window.confirm(question)) store.removeProfile(name)
              },
            },
    })
  )

  return (
    <div ref={element} className="flex max-w-48 min-w-0">
      <DropdownMenu
        label="Profiles"
        trigger={
          <>
            <span className="truncate font-medium">{current}</span>
            <Chevron
              direction="down"
              className="size-3 shrink-0 text-label-secondary"
            />
          </>
        }
        triggerLabel={`Profile: ${current}`}
        triggerClass="max-w-full"
        items={items}
        actions={[
          {
            label: 'Add profile…',
            icon: <Plus className={CONTROL_ICON} />,
            disabled: locked,
            disabledTitle: PROFILES_LOCKED,
            onSelect: () => {
              setNaming(true)
            },
          },
        ]}
        selection={{
          mode: 'one',
          value: current,
          onChange: store.switchProfile,
        }}
        align="end"
      />
      {naming && (
        <ProfileNameDialog
          onAdd={store.addProfile}
          onClose={() => {
            setNaming(false)
            element.current?.querySelector('button')?.focus()
          }}
        />
      )}
    </div>
  )
}

// Asks for a new profile's name, in a small native modal `<dialog>`
// (Electron has no `window.prompt`). A name that isn't accepted is explained
// under the box, and the dialog stays. Escape, Cancel or a click on the
// backdrop leaves it without adding anything.
function ProfileNameDialog({
  onAdd,
  onClose,
}: {
  // Adds the profile, or says why the name isn't accepted
  onAdd: (name: string) => string | undefined
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [name, setName] = useState('')
  const [problem, setProblem] = useState<string | undefined>(undefined)
  const titleId = useId()
  const problemId = useId()

  useEffect(() => {
    if (dialog.current?.open === false) dialog.current.showModal()
  }, [])

  const close = () => {
    dialog.current?.close()
  }
  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const refused = onAdd(name)
    setProblem(refused)
    if (refused === undefined) close()
  }
  // The dialog's box is filled by its form, so a click on the dialog element
  // itself is on the backdrop
  const onClick = (event: MouseEvent) => {
    if (event.target === event.currentTarget) close()
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={onClick}
      className="m-auto w-80 max-w-[calc(100vw-2rem)] rounded-xl bg-grouped-secondary text-label backdrop:bg-backdrop"
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-2 p-4">
        <h2 id={titleId} className="text-[15px] font-semibold">
          New profile
        </h2>
        <p className="text-[13px] text-label-secondary">
          It starts as a copy of the dashboard on screen.
        </p>
        <input
          type="text"
          aria-label="Profile name"
          aria-invalid={problem !== undefined}
          aria-describedby={problem === undefined ? undefined : problemId}
          placeholder="Name"
          autoComplete="off"
          value={name}
          onChange={(event) => {
            setName(event.target.value)
            setProblem(undefined)
          }}
          className="h-7 w-full rounded-md bg-fill px-2 text-[13px] text-label outline-none placeholder:text-label-tertiary focus-visible:outline-2 focus-visible:outline-system-blue"
        />
        {problem !== undefined && (
          <p
            id={problemId}
            role="alert"
            className="text-[13px] wrap-anywhere text-system-red"
          >
            {problem}
          </p>
        )}
        <div className="mt-1 flex justify-end gap-2">
          <button type="button" onClick={close} className={popoverTriggerClass}>
            Cancel
          </button>
          <button
            type="submit"
            className={`${popoverTriggerClass} font-medium text-system-blue`}
          >
            Add
          </button>
        </div>
      </form>
    </dialog>
  )
}
