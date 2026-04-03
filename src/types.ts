export interface CommandHistoryEntry {
  id: string
  command: string
  normalized: string
  shortcut?: string
  pinned: boolean
  count: number
  lastUsedAt: string
  createdAt: string
  profileIds: string[]
}

export interface CommandHistoryStore {
  version: number
  scope: 'global' | 'profile' | 'both'
  maxEntries: number
  autoShow: boolean
  minChars: number
  hotkey: string
  entries: CommandHistoryEntry[]
}

export interface SuggestionResult {
  entry: CommandHistoryEntry
  score: number
  highlights: number[]
}
