import { SuggestionResult, CommandHistoryEntry } from './types'

function normalize (value: string): string {
  return value.trim().toLowerCase()
}

function bonusForWordBoundary (haystack: string, index: number): number {
  if (index === 0) {
    return 10
  }

  const previous = haystack[index - 1]
  return /[\s:/._-]/.test(previous) ? 6 : 0
}

export function fuzzyScore (query: string, command: string): SuggestionResult | null {
  const normalizedQuery = normalize(query)
  const normalizedCommand = normalize(command)

  if (!normalizedQuery) {
    return {
      entry: null as unknown as CommandHistoryEntry,
      score: 0,
      highlights: [],
    }
  }

  let queryIndex = 0
  let score = 0
  let streak = 0
  const highlights: number[] = []

  for (let commandIndex = 0; commandIndex < normalizedCommand.length; commandIndex++) {
    if (normalizedCommand[commandIndex] !== normalizedQuery[queryIndex]) {
      streak = 0
      continue
    }

    highlights.push(commandIndex)
    score += 4 + bonusForWordBoundary(normalizedCommand, commandIndex)

    if (commandIndex === queryIndex) {
      score += 8
    }

    if (streak > 0) {
      score += 5 * streak
    }

    streak++
    queryIndex++

    if (queryIndex === normalizedQuery.length) {
      const densityBonus = Math.max(0, 12 - (commandIndex - highlights[0]))
      score += densityBonus
      score += normalizedCommand.startsWith(normalizedQuery) ? 20 : 0
      score += normalizedCommand.includes(` ${normalizedQuery}`) ? 8 : 0

      return {
        entry: null as unknown as CommandHistoryEntry,
        score,
        highlights,
      }
    }
  }

  return null
}

export function rankHistory (query: string, entries: CommandHistoryEntry[], limit = 8): SuggestionResult[] {
  const normalizedQuery = query.trim().toLowerCase()

  if (!normalizedQuery) {
    return entries
      .slice()
      .sort((a, b) => {
        if (a.pinned !== b.pinned) {
          return Number(b.pinned) - Number(a.pinned)
        }

        return Date.parse(b.lastUsedAt) - Date.parse(a.lastUsedAt)
      })
      .slice(0, limit)
      .map(entry => ({
        entry,
        score: entry.pinned ? 1000 : 0,
        highlights: [],
      }))
  }

  return entries
    .map(entry => {
      const commandScore = fuzzyScore(normalizedQuery, entry.command)
      const shortcutValue = entry.shortcut?.trim() || entry.normalized
      const shortcutScore = shortcutValue ? fuzzyScore(normalizedQuery, shortcutValue) : null

      if (!commandScore && !shortcutScore) {
        return null
      }

      const scored = !shortcutScore
        ? commandScore!
        : !commandScore
          ? shortcutScore
          : shortcutScore.score >= commandScore.score
            ? shortcutScore
            : commandScore

      const recencyScore = Math.max(0, Math.min(20, entry.count + Math.floor((Date.now() - Date.parse(entry.lastUsedAt)) / -86400000)))
      return {
        entry,
        score: scored.score + (entry.pinned ? 30 : 0) + recencyScore,
        highlights: scored.highlights,
      }
    })
    .filter((entry): entry is SuggestionResult => Boolean(entry))
    .sort((a, b) => {
      if (a.entry.pinned !== b.entry.pinned) {
        return Number(b.entry.pinned) - Number(a.entry.pinned)
      }

      if (a.score !== b.score) {
        return b.score - a.score
      }

      return Date.parse(b.entry.lastUsedAt) - Date.parse(a.entry.lastUsedAt)
    })
    .slice(0, limit)
}
