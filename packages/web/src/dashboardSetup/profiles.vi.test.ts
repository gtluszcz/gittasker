import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PROFILE,
  openProfiles,
  profileNameProblem,
  screenOf,
  serializeSetup,
  startingProfiles,
  switchedTo,
  withoutProfile,
  withProfile,
  withScreen,
} from '@monorepo/web/src/dashboardSetup/profiles'
import type { ProjectProfiles } from '@monorepo/web/src/dashboardSetup/profiles'
import { LATEST_VERSION } from '@monorepo/web/src/dashboardSetup/versions'
import type { ScreenV3 } from '@monorepo/web/src/dashboardSetup/versions'
import { singlePane, splitPane } from '@monorepo/web/src/paneTree'
import { INITIAL_PANE } from '@monorepo/web/src/paneViews'

const start = singlePane(INITIAL_PANE)
const split = splitPane(start, '1', 'row').tree

// Default, Planning and Workers, each with its own screen
const setup: ProjectProfiles = {
  current: DEFAULT_PROFILE,
  profiles: [
    { name: DEFAULT_PROFILE, screen: start },
    { name: 'Planning', screen: split },
    { name: 'Workers', screen: start },
  ],
}

const names = ({ profiles }: ProjectProfiles) =>
  profiles.map(({ name }) => name)

describe('startingProfiles', () => {
  it('is Default alone, with one board pane', () => {
    expect(startingProfiles()).toEqual({
      current: 'Default',
      profiles: [{ name: 'Default', screen: start }],
    })
  })
})

describe('openProfiles', () => {
  it('opens the profiles as stored, on the current one', () => {
    const profile = (name: string) => ({ name, screen: start as ScreenV3 })
    const profiles = [profile('Default'), profile('Zebra'), profile('Apple')]
    expect(
      openProfiles({ version: LATEST_VERSION, current: 'Zebra', profiles })
    ).toEqual({ current: 'Zebra', profiles })
  })
})

describe('serializeSetup', () => {
  it('writes the latest version, once, on the document', () => {
    expect(JSON.parse(serializeSetup(setup))).toEqual({
      version: LATEST_VERSION,
      current: DEFAULT_PROFILE,
      profiles: JSON.parse(JSON.stringify(setup.profiles)) as unknown,
    })
  })
})

describe('profileNameProblem', () => {
  const { profiles } = setup

  it('accepts a new name', () => {
    expect(profileNameProblem('Review', profiles)).toBeUndefined()
    expect(profileNameProblem('  Review  ', profiles)).toBeUndefined()
  })

  it('refuses an empty name', () => {
    expect(profileNameProblem('', profiles)).toBe('A profile needs a name.')
    expect(profileNameProblem(' \t ', profiles)).toBe('A profile needs a name.')
  })

  it('refuses a name in use, ignoring case and spaces around it', () => {
    expect(profileNameProblem('planning', profiles)).toBe(
      'There’s already a profile called “Planning”.'
    )
    expect(profileNameProblem(' WORKERS ', profiles)).toBe(
      'There’s already a profile called “Workers”.'
    )
  })

  it('refuses Default, in any case', () => {
    expect(profileNameProblem('DEFAULT', profiles)).toBe(
      'There’s already a profile called “Default”.'
    )
  })
})

describe('screenOf', () => {
  it('finds a profile’s screen', () => {
    expect(screenOf(setup, 'Planning')).toBe(split)
  })

  it('finds none for a profile that isn’t there', () => {
    expect(screenOf(setup, 'Gone')).toBeUndefined()
  })
})

describe('withScreen', () => {
  it('changes that profile only', () => {
    const next = withScreen(setup, 'Workers', split)
    expect(screenOf(next, 'Workers')).toBe(split)
    expect(screenOf(next, 'Default')).toBe(start)
    expect(names(next)).toEqual(names(setup))
  })
})

describe('switchedTo', () => {
  it('puts the profile on screen', () => {
    expect(switchedTo(setup, 'Planning').current).toBe('Planning')
  })

  it('gives the same setup when there’s nothing to do', () => {
    expect(switchedTo(setup, 'Default')).toBe(setup)
    expect(switchedTo(setup, 'Gone')).toBe(setup)
  })
})

describe('withProfile', () => {
  it('adds it at the end, trimmed, on screen', () => {
    const next = withProfile(setup, '  Review ', split)
    expect(names(next)).toEqual(['Default', 'Planning', 'Workers', 'Review'])
    expect(next.current).toBe('Review')
    expect(screenOf(next, 'Review')).toBe(split)
  })
})

describe('withoutProfile', () => {
  it('removes a profile, keeping the others’ order and the current one', () => {
    const next = withoutProfile({ ...setup, current: 'Workers' }, 'Planning')
    expect(names(next)).toEqual(['Default', 'Workers'])
    expect(next.current).toBe('Workers')
  })

  it('goes to Default when it’s the current one', () => {
    const next = withoutProfile({ ...setup, current: 'Planning' }, 'Planning')
    expect(next.current).toBe('Default')
    expect(names(next)).toEqual(['Default', 'Workers'])
  })

  it('never removes Default', () => {
    expect(withoutProfile(setup, 'Default')).toBe(setup)
  })

  it('gives the same setup for a profile that isn’t there', () => {
    expect(withoutProfile(setup, 'Gone')).toBe(setup)
  })
})
