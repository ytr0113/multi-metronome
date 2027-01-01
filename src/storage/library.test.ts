import { describe, expect, it } from 'vitest'
import {
  addPresetToSetlist,
  createEmptyLibrary,
  createPreset,
  createSetlist,
  deletePreset,
  deleteSetlist,
  moveSetlistItem,
  removeItemFromSetlist,
  renameSetlist,
  updatePreset,
} from './library'

describe('metronome library (presets & setlists)', () => {
  it('creates, updates, and deletes tempo presets', () => {
    let lib = createEmptyLibrary()
    const created = createPreset(
      lib,
      {
        title: 'Opening Song',
        bpm: 132,
        beats: 4,
        unit: 4,
        accents: ['accent', 'normal', 'normal', 'normal'],
        subdivision: 2,
        sound: 'wood',
      },
      1000,
    )
    lib = created.library
    expect(lib.presets).toHaveLength(1)
    expect(created.preset.title).toBe('Opening Song')
    expect(created.preset.bpm).toBe(132)

    lib = updatePreset(lib, created.preset.id, { title: 'Intro Revised', bpm: 140 }, 2000)
    expect(lib.presets[0].title).toBe('Intro Revised')
    expect(lib.presets[0].bpm).toBe(140)
    expect(lib.presets[0].updatedAt).toBe(2000)

    lib = deletePreset(lib, created.preset.id)
    expect(lib.presets).toHaveLength(0)
  })

  it('builds setlists from saved presets, supports reordering, and cleans up deleted presets', () => {
    let lib = createEmptyLibrary()
    const p1 = createPreset(lib, {
      title: 'Song A',
      bpm: 110,
      beats: 4,
      unit: 4,
      accents: ['accent', 'normal', 'normal', 'normal'],
      subdivision: 1,
      sound: 'click',
    })
    lib = p1.library

    const p2 = createPreset(lib, {
      title: 'Song B',
      bpm: 148,
      beats: 6,
      unit: 8,
      accents: ['accent', 'normal', 'normal', 'normal', 'normal', 'normal'],
      subdivision: 1,
      sound: 'beep',
    })
    lib = p2.library

    const sl = createSetlist(lib, 'Live Set')
    lib = sl.library
    expect(lib.setlists).toHaveLength(1)

    lib = addPresetToSetlist(lib, sl.setlist.id, p1.preset.id)
    lib = addPresetToSetlist(lib, sl.setlist.id, p2.preset.id)
    expect(lib.setlists[0].items.map((i) => i.presetId)).toEqual([
      p1.preset.id,
      p2.preset.id,
    ])

    // Move second item up
    const secondEntryId = lib.setlists[0].items[1].entryId
    lib = moveSetlistItem(lib, sl.setlist.id, secondEntryId, 'up')
    expect(lib.setlists[0].items.map((i) => i.presetId)).toEqual([
      p2.preset.id,
      p1.preset.id,
    ])

    // Rename setlist
    lib = renameSetlist(lib, sl.setlist.id, 'Encore Set')
    expect(lib.setlists[0].title).toBe('Encore Set')

    // Deleting a preset removes it from any setlists cleanly
    lib = deletePreset(lib, p2.preset.id)
    expect(lib.setlists[0].items.map((i) => i.presetId)).toEqual([p1.preset.id])

    // Remove remaining item and delete setlist
    const remainingEntryId = lib.setlists[0].items[0].entryId
    lib = removeItemFromSetlist(lib, sl.setlist.id, remainingEntryId)
    expect(lib.setlists[0].items).toHaveLength(0)

    lib = deleteSetlist(lib, sl.setlist.id)
    expect(lib.setlists).toHaveLength(0)
  })
})
