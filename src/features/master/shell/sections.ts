import {
  BookOpenText,
  Clapperboard,
  Film,
  Music,
  Settings,
  Skull,
  Sparkles,
  Swords,
  Type,
  Users,
  type LucideIcon,
} from 'lucide-react'

export type SectionId =
  | 'stage'
  | 'battle'
  | 'encounters'
  | 'party'
  | 'enemies'
  | 'effects'
  | 'audio'
  | 'video'
  | 'fonts'
  | 'settings'
export type SectionGroup = 'live' | 'prep' | 'library' | 'system'

export type Section = { id: SectionId; group: SectionGroup; icon: LucideIcon }

/**
 * Sidebar order, which is also the Alt+1…9 order, then Alt+0. Split by time: live (the scenes on air, the
 * battle), preparation, library, and the app's own settings.
 */
export const SECTIONS: readonly Section[] = [
  { id: 'stage', group: 'live', icon: Clapperboard },
  { id: 'battle', group: 'live', icon: Swords },
  { id: 'encounters', group: 'prep', icon: BookOpenText },
  { id: 'party', group: 'prep', icon: Users },
  { id: 'enemies', group: 'prep', icon: Skull },
  { id: 'effects', group: 'prep', icon: Sparkles },
  { id: 'audio', group: 'library', icon: Music },
  { id: 'video', group: 'library', icon: Film },
  { id: 'fonts', group: 'library', icon: Type },
  { id: 'settings', group: 'system', icon: Settings },
]

export const SECTION_GROUPS: readonly SectionGroup[] = ['live', 'prep', 'library', 'system']

export const sectionPath = (id: SectionId) => `/master/${id}`

/** The editor of one scene (narrative or battle), reached from the Regia. */
export const scenePath = (sceneId: string) => `/master/scenes/${sceneId}`

export const effectPath = (effectId: string) => `/master/effects/${effectId}`
