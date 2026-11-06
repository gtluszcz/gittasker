import { restoreScreen } from '@monorepo/web/src/dashboardSetup/restoreScreen'
import { DEFAULT_PROFILE } from '@monorepo/web/src/dashboardSetup/versions'
import type {
  Content,
  DamagedProfileV2,
  ProfileV2,
} from '@monorepo/web/src/dashboardSetup/versions'
import type { PaneScreen } from '@monorepo/web/src/paneScreen'
import { singlePane } from '@monorepo/web/src/paneTree'
import { INITIAL_PANE } from '@monorepo/web/src/paneViews'

// A project's profiles: named saves of its dashboard, one of them on
// screen. These are the rules; `setupStore.ts` holds them, and every
// function here is pure.

export { DEFAULT_PROFILE }

// A saved dashboard. A name is unique in its project, ignoring case, so it's
// what a profile is known by.
export type ReadableProfile = { name: string; screen: PaneScreen }

// A stored profile this build can't open. It's kept as it was stored until
// it's removed, and listed under `name` (its own, if that's free) so it
// doesn't just disappear. `problem` is why, for the console.
export type UnreadableProfile = {
  name: string
  stored: unknown
  problem: string
}

export type Profile = ReadableProfile | UnreadableProfile

// `Default` is always there and first, the others in the order they were
// added; `current` is always a readable profile
export type ProjectProfiles = {
  current: string
  profiles: readonly Profile[]
}

export function isReadable(profile: Profile): profile is ReadableProfile {
  return 'screen' in profile
}

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

const profileCalled = (name: string, profiles: readonly Profile[]) =>
  profiles.find((profile) => sameName(profile.name, name))

// A project with nothing stored, or nothing readable: Default, with one
// board pane
export function startingProfiles(): ProjectProfiles {
  return {
    current: DEFAULT_PROFILE,
    profiles: [{ name: DEFAULT_PROFILE, screen: singlePane(INITIAL_PANE) }],
  }
}

// The first free name from `name`: "Planning", "Planning 2", …
function freeName(name: string, profiles: readonly Profile[]): string {
  let free = name
  for (let count = 2; profileCalled(free, profiles); count += 1) {
    free = `${name} ${String(count)}`
  }
  return free
}

// The name stored in a damaged profile, if it has one to show
function storedName(stored: unknown): string {
  const name =
    typeof stored === 'object' && stored !== null && 'name' in stored
      ? stored.name
      : undefined
  return typeof name === 'string' && name.trim() !== ''
    ? name.trim()
    : 'Unnamed profile'
}

const isDamaged = (
  profile: ProfileV2 | DamagedProfileV2
): profile is DamagedProfileV2 => 'stored' in profile

// What a stored setup opens with, whatever state it's in: a stored Default
// that's missing or damaged is replaced by a fresh one, and a `current` that
// isn't a readable profile falls back to Default. A profile that can't be
// used (damaged, or with another's name) goes to the end of the list, kept
// as it is, and doesn't get in the way of the others.
export function openProfiles({ current, profiles }: Content): ProjectProfiles {
  const stored = profiles.find(
    (profile): profile is ProfileV2 =>
      !isDamaged(profile) && profile.name === DEFAULT_PROFILE
  )
  const opened: Profile[] = [
    {
      name: DEFAULT_PROFILE,
      screen:
        stored === undefined
          ? singlePane(INITIAL_PANE)
          : restoreScreen(stored.screen),
    },
  ]
  const unusable: DamagedProfileV2[] = []
  for (const profile of profiles) {
    if (profile === stored) continue
    if (isDamaged(profile)) {
      unusable.push(profile)
    } else if (profileCalled(profile.name, opened)) {
      unusable.push({ stored: profile, problem: 'Repeated profile name' })
    } else {
      opened.push({
        name: profile.name,
        screen: restoreScreen(profile.screen),
      })
    }
  }
  const readable = opened.some((profile) => profile.name === current)
  for (const { stored, problem } of unusable) {
    const name = freeName(storedName(stored), opened)
    opened.push({ name, stored, problem })
  }
  return {
    current: readable ? current : DEFAULT_PROFILE,
    profiles: opened,
  }
}

// What's written for a profile: a damaged one goes back as it came
export function storedForm(profile: Profile): unknown {
  return isReadable(profile)
    ? { name: profile.name, screen: profile.screen }
    : profile.stored
}

// Why `name` can't be a new profile's name, for the user; `undefined` if it
// can (once trimmed)
export function profileNameProblem(
  name: string,
  profiles: readonly Profile[]
): string | undefined {
  const trimmed = name.trim()
  if (trimmed === '') return 'A profile needs a name.'
  const taken = profileCalled(trimmed, profiles)
  return taken && `There’s already a profile called “${taken.name}”.`
}

// The screen of the readable profile `name`
export function screenOf(
  { profiles }: ProjectProfiles,
  name: string
): PaneScreen | undefined {
  const profile = profiles.find((profile) => profile.name === name)
  return profile !== undefined && isReadable(profile)
    ? profile.screen
    : undefined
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

// `setup` with `name` on screen: the same setup if that's not a readable
// profile, or it's on screen already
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
