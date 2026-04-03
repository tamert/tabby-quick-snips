import { Injectable } from '@angular/core'
import { ConfigService } from 'tabby-core'
import { DEFAULT_HISTORY_ENTRIES, DEFAULT_HISTORY_STORE } from './config'
import { rankHistory } from './fuzzy'
import { CommandHistoryEntry, CommandHistoryStore, SuggestionResult } from './types'

@Injectable()
export class HistoryAutocompleteStore {
  constructor (private config: ConfigService) {}

  private normalizeCommand (command: string): string {
    return command.trim().toLowerCase()
  }

  private normalizeShortcut (shortcut: string | undefined, command: string): string {
    const normalizedShortcut = shortcut?.trim().toLowerCase()
    return normalizedShortcut || this.normalizeCommand(command)
  }

  getStore (): CommandHistoryStore {
    const configured = this.config.store?.historyAutocomplete ?? {}
    const rawEntries = Array.isArray(configured.entries) && configured.entries.length
      ? configured.entries
      : DEFAULT_HISTORY_ENTRIES
    return {
      ...DEFAULT_HISTORY_STORE,
      ...configured,
      entries: this.normalizeEntries(rawEntries, configured.maxEntries ?? DEFAULT_HISTORY_STORE.maxEntries),
    }
  }

  async addManualEntry (command: string, profileId?: string | null, pinned = false): Promise<void> {
    const trimmed = command.trim()
    if (!trimmed) {
      return
    }

    const store = this.getStore()
    const normalized = this.normalizeCommand(trimmed)
    const now = new Date().toISOString()
    const existing = store.entries.find(entry => this.normalizeCommand(entry.command) === normalized)

    if (existing) {
      existing.command = trimmed
      existing.pinned = existing.pinned || pinned
      existing.lastUsedAt = now
      if (profileId && !existing.profileIds.includes(profileId)) {
        existing.profileIds.push(profileId)
      }
    } else {
      store.entries.unshift({
        id: this.makeId(),
        command: trimmed,
        normalized,
        shortcut: normalized,
        pinned,
        count: 1,
        createdAt: now,
        lastUsedAt: now,
        profileIds: profileId ? [profileId] : [],
      })
    }

    store.entries = this.trimEntries(store.entries, store.maxEntries)
    await this.persist(store)
  }

  getSuggestions (query: string, profileId?: string | null): SuggestionResult[] {
    const store = this.getStore()
    const entries = this.filterEntries(store, profileId)
    return rankHistory(query, entries)
  }

  async pinEntry (entryId: string, pinned: boolean): Promise<void> {
    const store = this.getStore()
    const entry = store.entries.find(item => item.id === entryId)
    if (!entry) {
      return
    }

    entry.pinned = pinned
    await this.persist(store)
  }

  async deleteEntry (entryId: string): Promise<void> {
    const store = this.getStore()
    store.entries = store.entries.filter(entry => entry.id !== entryId)
    await this.persist(store)
  }

  async updateEntryCommand (entryId: string, command: string): Promise<void> {
    const store = this.getStore()
    const entry = store.entries.find(item => item.id === entryId)
    if (!entry) {
      return
    }

    entry.command = command.trim()
    entry.normalized = this.normalizeShortcut(entry.shortcut, entry.command)
    entry.lastUsedAt = new Date().toISOString()
    await this.persist(store)
  }

  exportJson (): string {
    return JSON.stringify(this.getStore(), null, 2)
  }

  async importJson (json: string): Promise<void> {
    const parsed = JSON.parse(json) as Partial<CommandHistoryStore>
    const nextStore: CommandHistoryStore = {
      ...DEFAULT_HISTORY_STORE,
      ...parsed,
      entries: Array.isArray(parsed.entries) ? parsed.entries : [],
    }

    nextStore.entries = this.trimEntries(nextStore.entries, nextStore.maxEntries).map(entry => ({
      ...entry,
      normalized: this.normalizeShortcut(entry.shortcut ?? entry.normalized, entry.command),
      shortcut: this.normalizeShortcut(entry.shortcut ?? entry.normalized, entry.command),
      profileIds: Array.isArray(entry.profileIds) ? entry.profileIds : [],
      pinned: Boolean(entry.pinned),
      count: Math.max(1, entry.count ?? 1),
      createdAt: entry.createdAt ?? new Date().toISOString(),
      lastUsedAt: entry.lastUsedAt ?? new Date().toISOString(),
    }))

    await this.persist(nextStore)
  }

  async saveSettings (settings: Partial<Pick<CommandHistoryStore, 'hotkey' | 'autoShow' | 'maxEntries' | 'minChars' | 'scope'>>, entries?: CommandHistoryEntry[]): Promise<void> {
    const current = this.getStore()
    const nextStore: CommandHistoryStore = {
      ...current,
      ...settings,
      entries: entries ? this.normalizeEntries(entries, settings.maxEntries ?? current.maxEntries) : current.entries,
    }

    await this.persist(nextStore)
  }

  async resetToDefaults (): Promise<void> {
    await this.persist({
      ...DEFAULT_HISTORY_STORE,
      entries: this.normalizeEntries(DEFAULT_HISTORY_ENTRIES, DEFAULT_HISTORY_STORE.maxEntries),
    })
  }

  private normalizeEntries (entries: CommandHistoryEntry[], maxEntries: number): CommandHistoryEntry[] {
    return this.trimEntries(entries, maxEntries).map(entry => ({
      ...entry,
      id: entry.id || this.makeId(),
      command: entry.command.trim(),
      normalized: this.normalizeShortcut(entry.shortcut ?? entry.normalized, entry.command),
      shortcut: this.normalizeShortcut(entry.shortcut ?? entry.normalized, entry.command),
      pinned: Boolean(entry.pinned),
      count: Math.max(1, entry.count ?? 1),
      createdAt: entry.createdAt ?? new Date().toISOString(),
      lastUsedAt: entry.lastUsedAt ?? new Date().toISOString(),
      profileIds: Array.isArray(entry.profileIds) ? entry.profileIds : [],
    })).filter(entry => entry.command)
  }

  private filterEntries (store: CommandHistoryStore, profileId?: string | null): CommandHistoryEntry[] {
    if (store.scope === 'global') {
      return store.entries
    }

    if (store.scope === 'profile' && profileId) {
      return store.entries.filter(entry => entry.profileIds.includes(profileId))
    }

    if (store.scope === 'both' && profileId) {
      return store.entries
    }

    return store.entries
  }

  private trimEntries (entries: CommandHistoryEntry[], maxEntries: number): CommandHistoryEntry[] {
    const pinnedEntries = entries.filter(entry => entry.pinned)
    const otherEntries = entries
      .filter(entry => !entry.pinned)
      .sort((a, b) => Date.parse(b.lastUsedAt) - Date.parse(a.lastUsedAt))

    return [...pinnedEntries, ...otherEntries].slice(0, maxEntries)
  }

  private async persist (store: CommandHistoryStore): Promise<void> {
    this.config.store.historyAutocomplete.hotkey = store.hotkey
    this.config.store.historyAutocomplete.autoShow = store.autoShow
    this.config.store.historyAutocomplete.maxEntries = store.maxEntries
    this.config.store.historyAutocomplete.minChars = store.minChars
    this.config.store.historyAutocomplete.scope = store.scope
    this.config.store.historyAutocomplete.entries = this.normalizeEntries(store.entries, store.maxEntries)
    await this.config.save()
  }

  private makeId (): string {
    return `cmd_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
  }
}
