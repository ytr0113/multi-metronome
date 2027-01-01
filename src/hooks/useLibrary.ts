import { useCallback, useEffect, useState } from 'react'
import {
  type CreatePresetInput,
  type MetronomeLibrary,
  type Setlist,
  type TempoPreset,
  addPresetToSetlist,
  createEmptyLibrary,
  createPreset,
  createSetlist,
  deletePreset,
  deleteSetlist,
  loadLibrary,
  moveSetlistItem,
  removeItemFromSetlist,
  renameSetlist,
  saveLibrary,
  updatePreset,
} from '../storage/library'

export function useLibrary() {
  const [library, setLibrary] = useState<MetronomeLibrary>(loadLibrary)

  useEffect(() => {
    saveLibrary(library)
  }, [library])

  const saveNewPreset = useCallback((input: CreatePresetInput): TempoPreset => {
    const { preset } = createPreset(createEmptyLibrary(), input)
    setLibrary((prev) => ({
      ...prev,
      presets: [preset, ...prev.presets],
    }))
    return preset
  }, [])

  const savePresetUpdate = useCallback(
    (presetId: string, patch: Partial<CreatePresetInput>) => {
      setLibrary((prev) => updatePreset(prev, presetId, patch))
    },
    [],
  )

  const removePreset = useCallback((presetId: string) => {
    setLibrary((prev) => deletePreset(prev, presetId))
  }, [])

  const addSetlist = useCallback((title: string): Setlist => {
    const { setlist } = createSetlist(createEmptyLibrary(), title)
    setLibrary((prev) => ({
      ...prev,
      setlists: [
        {
          ...setlist,
          title: title.trim() || `セットリスト ${prev.setlists.length + 1}`,
        },
        ...prev.setlists,
      ],
    }))
    return setlist
  }, [])

  const updateSetlistTitle = useCallback((setlistId: string, title: string) => {
    setLibrary((prev) => renameSetlist(prev, setlistId, title))
  }, [])

  const removeSetlist = useCallback((setlistId: string) => {
    setLibrary((prev) => deleteSetlist(prev, setlistId))
  }, [])

  const appendPresetToSetlist = useCallback(
    (setlistId: string, presetId: string) => {
      setLibrary((prev) => addPresetToSetlist(prev, setlistId, presetId))
    },
    [],
  )

  const removeEntryFromSetlist = useCallback(
    (setlistId: string, entryId: string) => {
      setLibrary((prev) => removeItemFromSetlist(prev, setlistId, entryId))
    },
    [],
  )

  const reorderSetlistEntry = useCallback(
    (setlistId: string, entryId: string, direction: 'up' | 'down') => {
      setLibrary((prev) =>
        moveSetlistItem(prev, setlistId, entryId, direction),
      )
    },
    [],
  )

  return {
    presets: library.presets,
    setlists: library.setlists,
    saveNewPreset,
    savePresetUpdate,
    removePreset,
    addSetlist,
    updateSetlistTitle,
    removeSetlist,
    appendPresetToSetlist,
    removeEntryFromSetlist,
    reorderSetlistEntry,
  }
}
