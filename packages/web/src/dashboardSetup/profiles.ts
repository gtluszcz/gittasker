import { restoreScreen } from '@monorepo/web/src/dashboardSetup/restoreScreen'
import {
  DEFAULT_PROFILE,
  LATEST_VERSION,
} from '@monorepo/web/src/dashboardSetup/versions'
import type { Content } from '@monorepo/web/src/dashboardSetup/versions'
import type { PaneScreen } from '@monorepo/web/src/paneScreen'
import { singlePane } from '@monorepo/web/src/paneTree'
import { INITIAL_PANE } from '@monorepo/web/src/paneViews'

// A project's profiles: named saves of its dashboard, one of them on
// screen. These are the rules; `setupStore.ts` holds them, and every
// function here is pure.

export { DEFAULT_PROFILE }

// A saved dashboard. A name is unique in its project, ignoring case, so it's
// what a profile is known by.
export type Profile = { name: string; screen: PaneScreen }

// `Default` is always there and first, the others in the order they were
// added; `current` is one of them
export type ProjectProfiles = {
  current: string
  profiles: readonly Profile[]
}

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

// A project with nothing stored, or nothing that can be read: Default, with
// one board pane
export function startingProfiles(): ProjectProfiles {
  return {
    current: DEFAULT_PROFILE,
    profiles: [{ name: DEFAULT_PROFILE, screen: singlePane(INITIAL_PANE) }],
  }
}

// What a stored setup opens with
export function openProfiles({ current, profiles }: Content): ProjectProfiles {
  return {
    current,
    profiles: profiles.map(({ name, screen }) => ({
      name,
      screen: restoreScreen(screen),
    })),
  }
}

// The text a project's profiles are stored as, always in the latest version
export function serializeSetup({ current, profiles }: ProjectProfiles): string {
  return JSON.stringify({ version: LATEST_VERSION, current, profiles })
}

// Why `name` can't be a new profile's name, for the user; `undefined` if it
// can (once trimmed)
export function profileNameProblem(
  name: string,
  profiles: readonly Profile[]
): string | undefined {
  const trimmed = name.trim()
  if (trimmed === '') return 'A profile needs a name.'
  const taken = profiles.find((profile) => sameName(profile.name, trimmed))
  return taken && `There’s already a profile called “${taken.name}”.`
}

// The screen of the profile `name`
export function screenOf(
  { profiles }: ProjectProfiles,
  name: string
): PaneScreen | undefined {
  return profiles.find((profile) => profile.name === name)?.screen
}

// `setup` with the profile `name` showing `screen`
export function withScreen(
  setup: ProjectProfiles,
  name: string,
  screen: PaneScreen
): ProjectProfiles {
  return {
    ...setup,
    profiles: setup.profiles.map((profile) =>
      profile.name === name ? { name, screen } : profile
    ),
  }
}

// `setup` with `name` on screen: the same setup if there's no such profile,
// or it's on screen already
export function switchedTo(
  setup: ProjectProfiles,
  name: string
): ProjectProfiles {
  return name === setup.current || screenOf(setup, name) === undefined
    ? setup
    : { ...setup, current: name }
}

// `setup` with a new profile on screen, called `name` (accepted by
// `profileNameProblem`), starting as a copy of `screen`, like a split pane
// starts as a copy of the pane it came from
export function withProfile(
  setup: ProjectProfiles,
  name: string,
  screen: PaneScreen
): ProjectProfiles {
  const trimmed = name.trim()
  return {
    current: trimmed,
    profiles: [...setup.profiles, { name: trimmed, screen }],
  }
}

// `setup` without the profile `name`, with Default on screen if that was the
// current one. Default itself can't be removed.
export function withoutProfile(
  setup: ProjectProfiles,
  name: string
): ProjectProfiles {
  if (name === DEFAULT_PROFILE) return setup
  const profiles = setup.profiles.filter((profile) => profile.name !== name)
  return profiles.length === setup.profiles.length
    ? setup
    : {
        current: setup.current === name ? DEFAULT_PROFILE : setup.current,
        profiles,
      }
}
