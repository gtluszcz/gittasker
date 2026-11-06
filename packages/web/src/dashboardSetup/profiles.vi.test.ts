import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PROFILE,
  isReadable,
  openProfiles,
  profileNameProblem,
  screenOf,
  startingProfiles,
  storedForm,
  switchedTo,
  withoutProfile,
  withProfile,
  withScreen,
} from '@monorepo/web/src/dashboardSetup/profiles'
import type {
  Profile,
  ProjectProfiles,
} from '@monorepo/web/src/dashboardSetup/profiles'
import type {
  Content,
  ScreenV1,
} from '@monorepo/web/src/dashboardSetup/versions'
import { singlePane, splitPane } from '@monorepo/web/src/paneTree'
import { INITIAL_PANE } from '@monorepo/web/src/paneViews'

const start = singlePane(INITIAL_PANE)
const split = splitPane(start, '1', 'row').tree

const damaged = (name: string): Profile => ({
  name,
  stored: { name, screen: 'torn' },
  problem: 'Torn',
})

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

// A stored version 2 setup, as `parseSetup` gives it
const content = (current: string, profiles: Content['profiles']): Content => ({
  version: 2,
  current,
  profiles,
})

describe('startingProfiles', () => {
  it('is Default alone, with one board pane', () => {
    expect(startingProfiles()).toEqual({
      current: 'Default',
      profiles: [{ name: 'Default', screen: start }],
    })
  })
})

describe('openProfiles', () => {
  const profile = (name: string) => ({ name, screen: start as ScreenV1 })
  const torn = (name: string) => ({
    stored: { name, screen: 'torn' },
    problem: 'Torn',
  })

  it('opens the profiles as stored, on the current one', () => {
    const opened = openProfiles(
      content('Planning', [profile('Default'), profile('Planning')])
    )
    expect(opened).toEqual({
      current: 'Planning',
      profiles: [profile('Default'), profile('Planning')],
    })
  })

  it('always has Default, first', () => {
    expect(
      names(openProfiles(content('A', [profile('A'), profile('Default')])))
    ).toEqual(['Default', 'A'])
    const without = openProfiles(content('A', [profile('A')]))
    expect(names(without)).toEqual(['Default', 'A'])
    expect(without.current).toBe('A')
    expect(openProfiles(content('Default', []))).toEqual(startingProfiles())
  })

  it('keeps the others in their order', () => {
    expect(
      names(
        openProfiles(
          content('Default', [
            profile('Default'),
            profile('Zebra'),
            profile('Apple'),
          ])
        )
      )
    ).toEqual(['Default', 'Zebra', 'Apple'])
  })

  it('falls back to Default for a current profile that’s gone', () => {
    const opened = openProfiles(content('Gone', [profile('Default')]))
    expect(opened.current).toBe('Default')
  })

  it('falls back to Default for a current profile that can’t be read', () => {
    const opened = openProfiles(
      content('Torn', [profile('Default'), torn('Torn')])
    )
    expect(opened.current).toBe('Default')
    expect(opened.profiles[1]).toEqual({ name: 'Torn', ...torn('Torn') })
  })

  it('lists a profile that can’t be read after the others', () => {
    expect(
      names(
        openProfiles(
          content('Default', [
            profile('Default'),
            torn('Torn'),
            profile('Planning'),
          ])
        )
      )
    ).toEqual(['Default', 'Planning', 'Torn'])
  })

  it('opens a fresh Default past one that can’t be read, keeping it', () => {
    const opened = openProfiles(
      content('Default', [torn('Default'), profile('Planning')])
    )
    expect(opened.profiles[0]).toEqual({ name: 'Default', screen: start })
    expect(opened.profiles.slice(1)).toEqual([
      profile('Planning'),
      { name: 'Default 2', ...torn('Default') },
    ])
  })

  it('never lets a damaged profile take a readable one’s name', () => {
    const opened = openProfiles(
      content('Default', [
        profile('Default'),
        torn('Planning'),
        profile('Planning'),
      ])
    )
    expect(names(opened)).toEqual(['Default', 'Planning', 'Planning 2'])
    expect(opened.profiles[1] && isReadable(opened.profiles[1])).toBe(true)
  })

  it('keeps the first of two names that differ only by case', () => {
    const opened = openProfiles(
      content('Default', [
        profile('Default'),
        profile('Planning'),
        profile('PLANNING'),
        profile('default'),
      ])
    )
    expect(names(opened)).toEqual([
      'Default',
      'Planning',
      'PLANNING 2',
      'default 2',
    ])
    expect(opened.profiles[2]).toEqual({
      name: 'PLANNING 2',
      stored: profile('PLANNING'),
      problem: 'Repeated profile name',
    })
  })
})

describe('storedForm', () => {
  it('is the name and the screen of a readable profile', () => {
    expect(storedForm({ name: 'A', screen: start })).toEqual({
      name: 'A',
      screen: start,
    })
  })

  it('is what was stored for one that can’t be read', () => {
    expect(storedForm(damaged('Torn'))).toEqual({
      name: 'Torn',
      screen: 'torn',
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

  it('refuses the name of a profile that can’t be read', () => {
    expect(profileNameProblem('torn', [damaged('Torn')])).toBe(
      'There’s already a profile called “Torn”.'
    )
  })
})

describe('screenOf', () => {
  it('finds a readable profile’s screen', () => {
    expect(screenOf(setup, 'Planning')).toBe(split)
  })

  it('finds none for a profile that isn’t there or can’t be read', () => {
    expect(screenOf(setup, 'Gone')).toBeUndefined()
    expect(
      screenOf({ ...setup, profiles: [damaged('Torn')] }, 'Torn')
    ).toBeUndefined()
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
    const withDamaged = {
      ...setup,
      profiles: [...setup.profiles, damaged('Torn')],
    }
    expect(switchedTo(withDamaged, 'Torn')).toBe(withDamaged)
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

  it('removes a profile that can’t be read', () => {
    const next = withoutProfile(
      { ...setup, profiles: [...setup.profiles, damaged('Torn')] },
      'Torn'
    )
    expect(names(next)).toEqual(names(setup))
  })
})
