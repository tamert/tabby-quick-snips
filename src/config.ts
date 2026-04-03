import { ConfigProvider, Platform } from 'tabby-core'

import type { CommandHistoryEntry, CommandHistoryStore } from './types'

export const DEFAULT_HISTORY_ENTRIES: CommandHistoryEntry[] = [
  {
    id: 'cmd_6t82mzgvmnj17uvo',
    command: 'docker compose ps',
    normalized: 'ps',
    shortcut: 'ps',
    pinned: false,
    count: 4,
    createdAt: '2026-04-03T15:01:47.412Z',
    lastUsedAt: '2026-04-03T15:13:24.152Z',
    profileIds: ['local:default'],
  },
  {
    id: 'cmd_6t82mzgvmnj17uv2',
    command: 'docker compose down; docker compose up -d --force-recreate',
    normalized: 'reset',
    shortcut: 'reset',
    pinned: false,
    count: 4,
    createdAt: '2026-04-03T15:01:47.412Z',
    lastUsedAt: '2026-04-03T15:13:24.152Z',
    profileIds: ['local:default'],
  },
  {
    id: 'cmd_6t82mzgvmnj17uv3',
    command: 'php bin/console doctrine:cache:clear-metadata; php bin/console doctrine:schema:update --force --no-interaction;',
    normalized: 'db-update',
    shortcut: 'db-update',
    pinned: false,
    count: 4,
    createdAt: '2026-04-03T15:01:47.412Z',
    lastUsedAt: '2026-04-03T15:13:24.152Z',
    profileIds: ['local:default'],
  },
  {
    id: 'demo_git_status',
    command: 'git status',
    normalized: 'git status',
    shortcut: 'git status',
    pinned: true,
    count: 3,
    lastUsedAt: '2026-04-03T14:30:00.000Z',
    createdAt: '2026-04-03T14:30:00.000Z',
    profileIds: [],
  },
]

export const DEFAULT_HISTORY_STORE: CommandHistoryStore = {
  version: 1,
  scope: 'both',
  maxEntries: 2000,
  autoShow: false,
  minChars: 2,
  hotkey: 'Cmd-P',
  entries: DEFAULT_HISTORY_ENTRIES,
}

export class HistoryAutocompleteConfigProvider extends ConfigProvider {
  defaults = {
    historyAutocomplete: DEFAULT_HISTORY_STORE,
  }

  platformDefaults = {
    [Platform.macOS]: {
      hotkeys: {
        'history-autocomplete.toggle': ['Cmd-P'],
      },
    },
    [Platform.Windows]: {
      hotkeys: {
        'history-autocomplete.toggle': ['Cmd-P'],
      },
    },
    [Platform.Linux]: {
      hotkeys: {
        'history-autocomplete.toggle': ['Cmd-P'],
      },
    },
  }
}
