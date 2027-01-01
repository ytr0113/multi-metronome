import {
  type BeatAccent,
  type BeatUnit,
  type SoundPreset,
  type Subdivision,
  clampBeats,
  clampBpm,
  createDefaultAccents,
  isValidBeatUnit,
} from '../audio/tempo'

export interface TempoPreset {
  id: string
  title: string
  bpm: number
  beats: number
  unit: BeatUnit
  accents: BeatAccent[]
  subdivision: Subdivision
  sound: SoundPreset
  updatedAt: number
}

export interface SetlistItem {
  entryId: string
  presetId: string
}

export interface Setlist {
  id: string
  title: string
  items: SetlistItem[]
  updatedAt: number
}

export interface MetronomeLibrary {
  presets: TempoPreset[]
  setlists: Setlist[]
}

export interface CreatePresetInput {
  title: string
  bpm: number
  beats: number
  unit: BeatUnit
  accents: readonly BeatAccent[]
  subdivision: Subdivision
  sound: SoundPreset
}

const LIBRARY_STORAGE_KEY = 'multi-metronome:library:v1'

export function createEmptyLibrary(): MetronomeLibrary {
  return { presets: [], setlists: [] }
}

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

function sanitizeAccents(raw: unknown, beats: number): BeatAccent[] {
  if (!Array.isArray(raw)) return createDefaultAccents(beats)
  return Array.from({ length: beats }, (_, index) => {
    const val = raw[index]
    if (val === 'accent' || val === 'normal' || val === 'muted') return val
    return index === 0 ? 'accent' : 'normal'
  })
}

function sanitizeSubdivision(value: unknown): Subdivision {
  return value === 1 || value === 2 || value === 3 || value === 4 ? value : 1
}

function sanitizeSound(value: unknown): SoundPreset {
  return value === 'click' || value === 'wood' || value === 'beep' ? value : 'click'
}

export function loadLibrary(): MetronomeLibrary {
  if (typeof window === 'undefined') return createEmptyLibrary()
  try {
    const raw = window.localStorage.getItem(LIBRARY_STORAGE_KEY)
    if (!raw) return createEmptyLibrary()
    const parsed = JSON.parse(raw) as {
      presets?: unknown
      setlists?: unknown
    }
    const presets: TempoPreset[] = Array.isArray(parsed.presets)
      ? parsed.presets
          .filter((item): item is Partial<TempoPreset> => Boolean(item && typeof item === 'object'))
          .map((item) => {
            const beats = clampBeats(typeof item.beats === 'number' ? item.beats : 4)
            return {
              id: typeof item.id === 'string' && item.id ? item.id : generateId('preset'),
              title: typeof item.title === 'string' && item.title.trim() ? item.title.trim() : '無題',
              bpm: clampBpm(typeof item.bpm === 'number' ? item.bpm : 120),
              beats,
              unit: isValidBeatUnit(item.unit) ? item.unit : 4,
              accents: sanitizeAccents(item.accents, beats),
              subdivision: sanitizeSubdivision(item.subdivision),
              sound: sanitizeSound(item.sound),
              updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
            }
          })
      : []

    const validPresetIds = new Set(presets.map((p) => p.id))

    const setlists: Setlist[] = Array.isArray(parsed.setlists)
      ? parsed.setlists
          .filter((item): item is Partial<Setlist> => Boolean(item && typeof item === 'object'))
          .map((item) => {
            const items: SetlistItem[] = Array.isArray(item.items)
              ? (item.items as unknown[])
                  .filter(
                    (entry): entry is Partial<SetlistItem> =>
                      Boolean(
                        entry &&
                          typeof entry === 'object' &&
                          typeof (entry as Partial<SetlistItem>).presetId === 'string' &&
                          validPresetIds.has((entry as Partial<SetlistItem>).presetId as string),
                      ),
                  )
                  .map((entry) => ({
                    entryId:
                      typeof entry.entryId === 'string' && entry.entryId
                        ? entry.entryId
                        : generateId('entry'),
                    presetId: entry.presetId as string,
                  }))
              : []

            return {
              id: typeof item.id === 'string' && item.id ? item.id : generateId('setlist'),
              title:
                typeof item.title === 'string' && item.title.trim()
                  ? item.title.trim()
                  : '無題セットリスト',
              items,
              updatedAt: typeof item.updatedAt === 'number' ? item.updatedAt : Date.now(),
            }
          })
      : []

    return { presets, setlists }
  } catch {
    return createEmptyLibrary()
  }
}

export function saveLibrary(library: MetronomeLibrary): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(library))
  } catch {
    // Ignore storage quota or private mode errors
  }
}

export function createPreset(
  library: MetronomeLibrary,
  input: CreatePresetInput,
  now = Date.now(),
): { library: MetronomeLibrary; preset: TempoPreset } {
  const beats = clampBeats(input.beats)
  const preset: TempoPreset = {
    id: generateId('preset'),
    title: input.title.trim() || `BPM ${clampBpm(input.bpm)}`,
    bpm: clampBpm(input.bpm),
    beats,
    unit: isValidBeatUnit(input.unit) ? input.unit : 4,
    accents: sanitizeAccents([...input.accents], beats),
    subdivision: sanitizeSubdivision(input.subdivision),
    sound: sanitizeSound(input.sound),
    updatedAt: now,
  }
  return {
    preset,
    library: {
      ...library,
      presets: [preset, ...library.presets],
    },
  }
}

export function updatePreset(
  library: MetronomeLibrary,
  presetId: string,
  patch: Partial<CreatePresetInput>,
  now = Date.now(),
): MetronomeLibrary {
  return {
    ...library,
    presets: library.presets.map((preset) => {
      if (preset.id !== presetId) return preset
      const nextBeats = patch.beats !== undefined ? clampBeats(patch.beats) : preset.beats
      return {
        ...preset,
        title:
          patch.title !== undefined
            ? patch.title.trim() || preset.title
            : preset.title,
        bpm: patch.bpm !== undefined ? clampBpm(patch.bpm) : preset.bpm,
        beats: nextBeats,
        unit:
          patch.unit !== undefined && isValidBeatUnit(patch.unit)
            ? patch.unit
            : preset.unit,
        accents:
          patch.accents !== undefined
            ? sanitizeAccents([...patch.accents], nextBeats)
            : sanitizeAccents(preset.accents, nextBeats),
        subdivision:
          patch.subdivision !== undefined
            ? sanitizeSubdivision(patch.subdivision)
            : preset.subdivision,
        sound:
          patch.sound !== undefined ? sanitizeSound(patch.sound) : preset.sound,
        updatedAt: now,
      }
    }),
  }
}

export function deletePreset(
  library: MetronomeLibrary,
  presetId: string,
): MetronomeLibrary {
  return {
    presets: library.presets.filter((preset) => preset.id !== presetId),
    setlists: library.setlists.map((setlist) => ({
      ...setlist,
      items: setlist.items.filter((item) => item.presetId !== presetId),
    })),
  }
}

export function createSetlist(
  library: MetronomeLibrary,
  title: string,
  now = Date.now(),
): { library: MetronomeLibrary; setlist: Setlist } {
  const setlist: Setlist = {
    id: generateId('setlist'),
    title: title.trim() || `セットリスト ${library.setlists.length + 1}`,
    items: [],
    updatedAt: now,
  }
  return {
    setlist,
    library: {
      ...library,
      setlists: [setlist, ...library.setlists],
    },
  }
}

export function renameSetlist(
  library: MetronomeLibrary,
  setlistId: string,
  title: string,
  now = Date.now(),
): MetronomeLibrary {
  const trimmed = title.trim()
  if (!trimmed) return library
  return {
    ...library,
    setlists: library.setlists.map((setlist) =>
      setlist.id === setlistId
        ? { ...setlist, title: trimmed, updatedAt: now }
        : setlist,
    ),
  }
}

export function deleteSetlist(
  library: MetronomeLibrary,
  setlistId: string,
): MetronomeLibrary {
  return {
    ...library,
    setlists: library.setlists.filter((setlist) => setlist.id !== setlistId),
  }
}

export function addPresetToSetlist(
  library: MetronomeLibrary,
  setlistId: string,
  presetId: string,
  now = Date.now(),
): MetronomeLibrary {
  if (!library.presets.some((p) => p.id === presetId)) return library
  return {
    ...library,
    setlists: library.setlists.map((setlist) =>
      setlist.id === setlistId
        ? {
            ...setlist,
            items: [
              ...setlist.items,
              { entryId: generateId('entry'), presetId },
            ],
            updatedAt: now,
          }
        : setlist,
    ),
  }
}

export function removeItemFromSetlist(
  library: MetronomeLibrary,
  setlistId: string,
  entryId: string,
  now = Date.now(),
): MetronomeLibrary {
  return {
    ...library,
    setlists: library.setlists.map((setlist) =>
      setlist.id === setlistId
        ? {
            ...setlist,
            items: setlist.items.filter((item) => item.entryId !== entryId),
            updatedAt: now,
          }
        : setlist,
    ),
  }
}

export function moveSetlistItem(
  library: MetronomeLibrary,
  setlistId: string,
  entryId: string,
  direction: 'up' | 'down',
  now = Date.now(),
): MetronomeLibrary {
  return {
    ...library,
    setlists: library.setlists.map((setlist) => {
      if (setlist.id !== setlistId) return setlist
      const index = setlist.items.findIndex((item) => item.entryId === entryId)
      if (index === -1) return setlist
      const targetIndex = direction === 'up' ? index - 1 : index + 1
      if (targetIndex < 0 || targetIndex >= setlist.items.length) return setlist
      const nextItems = [...setlist.items]
      const [moved] = nextItems.splice(index, 1)
      nextItems.splice(targetIndex, 0, moved)
      return { ...setlist, items: nextItems, updatedAt: now }
    }),
  }
}
