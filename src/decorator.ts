import { Injectable } from '@angular/core'
import { BaseTerminalTabComponent, TerminalDecorator } from 'tabby-terminal'
import { HistoryAutocompleteStore } from './historyStore'
import { TerminalInputState } from './terminalState'
import { SuggestionResult } from './types'

interface DecoratorSessionState {
  host: HTMLElement
  keyTarget: HTMLElement
  overlay: HTMLElement
  list: HTMLElement
  footer: HTMLElement
  importInput: HTMLInputElement
  state: TerminalInputState
  suggestions: SuggestionResult[]
  selectedIndex: number
  visible: boolean
  manuallyOpened: boolean
}

@Injectable()
export class HistoryAutocompleteDecorator extends TerminalDecorator {
  private sessions = new WeakMap<BaseTerminalTabComponent<any>, DecoratorSessionState>()

  constructor (private historyStore: HistoryAutocompleteStore) {
    super()
  }

  attach (terminal: BaseTerminalTabComponent<any>): void {
    setTimeout(() => this.attachUi(terminal))

    if ((terminal as any).destroyed$?.subscribe) {
      this.subscribeUntilDetached(terminal, (terminal as any).destroyed$.subscribe(() => {
        this.hide(terminal)
      }))
    }
  }

  private attachUi (terminal: BaseTerminalTabComponent<any>): void {
    const keyTarget = terminal.element?.nativeElement as HTMLElement | undefined
    const host = ((terminal as any).content?.nativeElement as HTMLElement | undefined) ?? keyTarget
    if (!host || this.sessions.has(terminal)) {
      return
    }

    if (getComputedStyle(host).position === 'static') {
      host.style.position = 'relative'
    }

    const overlay = document.createElement('div')
    overlay.className = 'history-autocomplete-overlay'
    overlay.style.cssText = [
      'position:absolute',
      'left:12px',
      'right:12px',
      'bottom:18px',
      'z-index:30',
      'display:none',
      'background:#111827',
      'color:#e5e7eb',
      'border:1px solid rgba(255,255,255,0.08)',
      'border-radius:10px',
      'box-shadow:0 18px 40px rgba(0,0,0,0.45)',
      'backdrop-filter: blur(12px)',
      'overflow:hidden',
      'font-family: ui-monospace, SFMono-Regular, Menlo, monospace',
      'pointer-events:auto',
      'max-width:min(720px, calc(100% - 24px))',
    ].join(';')

    const list = document.createElement('div')
    list.style.cssText = 'max-height:260px;overflow:auto'

    const footer = document.createElement('div')
    footer.style.cssText = [
      'display:flex',
      'justify-content:space-between',
      'gap:12px',
      'padding:8px 12px',
      'font-size:11px',
      'color:#9ca3af',
      'border-top:1px solid rgba(255,255,255,0.08)',
      'background:rgba(255,255,255,0.02)',
    ].join(';')

    overlay.append(list, footer)
    host.appendChild(overlay)

    const importInput = document.createElement('input')
    importInput.type = 'file'
    importInput.accept = 'application/json'
    importInput.style.display = 'none'
    host.appendChild(importInput)

    const sessionState: DecoratorSessionState = {
      host,
      keyTarget: keyTarget ?? host,
      overlay,
      list,
      footer,
      importInput,
      state: new TerminalInputState(),
      suggestions: [],
      selectedIndex: 0,
      visible: false,
      manuallyOpened: false,
    }

    this.sessions.set(terminal, sessionState)
    sessionState.keyTarget.addEventListener('keydown', event => this.onKeyDown(terminal, event), true)
    importInput.addEventListener('change', () => this.importHistory(terminal))
  }

  private onKeyDown (terminal: BaseTerminalTabComponent<any>, event: KeyboardEvent): void {
    const session = this.sessions.get(terminal)
    if (!session) {
      return
    }

    if (this.matchesHotkey(terminal, event)) {
      event.preventDefault()
      event.stopPropagation()
      session.manuallyOpened = !session.visible
      this.refreshSuggestions(terminal, session.state.getCurrentLine(), session.manuallyOpened)
      return
    }

    const nextLine = session.state.applyKeydown(event)

    if (!session.visible) {
      if (event.key === 'Enter') {
        session.state.setCurrentLine('')
      }
      return
    }

    if (!session.manuallyOpened) {
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      session.selectedIndex = (session.selectedIndex + 1) % Math.max(1, session.suggestions.length)
      this.render(terminal)
      return
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault()
      session.selectedIndex = (session.selectedIndex - 1 + Math.max(1, session.suggestions.length)) % Math.max(1, session.suggestions.length)
      this.render(terminal)
      return
    }

    if (event.key === 'Tab') {
      if (session.suggestions.length === 0) {
        return
      }

      event.preventDefault()
      event.stopPropagation()
      void this.acceptSelection(terminal)
      return
    }

    if (event.key === 'Escape') {
      event.preventDefault()
      this.hide(terminal)
      return
    }

    if (event.key === 'Enter') {
      this.hide(terminal)
      session.state.setCurrentLine('')
      return
    }

    if (event.key === 'Delete' && session.suggestions.length) {
      event.preventDefault()
      void this.deleteSelection(terminal)
      return
    }

    if (event.ctrlKey && event.key.toLowerCase() === 'p' && session.suggestions.length) {
      event.preventDefault()
      void this.togglePinSelection(terminal)
      return
    }

    if (event.ctrlKey && event.key.toLowerCase() === 'e' && session.suggestions.length) {
      event.preventDefault()
      void this.editSelection(terminal)
      return
    }

    queueMicrotask(() => {
      if (session.visible && session.manuallyOpened) {
        this.refreshSuggestions(terminal, nextLine, true)
      }
    })
  }

  private refreshSuggestions (terminal: BaseTerminalTabComponent<any>, query: string, forceVisible = false): void {
    const session = this.sessions.get(terminal)
    if (!session) {
      return
    }

    const effectiveQuery = session.manuallyOpened ? query : query.trim()
    session.suggestions = this.historyStore.getSuggestions(effectiveQuery, this.getProfileId(terminal))
    session.selectedIndex = Math.min(session.selectedIndex, Math.max(0, session.suggestions.length - 1))
    session.visible = forceVisible || session.suggestions.length > 0

    if (!session.visible || session.suggestions.length === 0) {
      if (session.manuallyOpened && query.trim().length > 0) {
        session.suggestions = this.historyStore.getSuggestions('', this.getProfileId(terminal))
        session.selectedIndex = Math.min(session.selectedIndex, Math.max(0, session.suggestions.length - 1))
        session.visible = session.suggestions.length > 0
      }
    }

    if (!session.visible || session.suggestions.length === 0) {
      this.hide(terminal)
      return
    }

    session.overlay.style.display = 'block'
    this.render(terminal)
  }

  private render (terminal: BaseTerminalTabComponent<any>): void {
    const session = this.sessions.get(terminal)
    if (!session) {
      return
    }

    session.list.innerHTML = ''

    session.suggestions.forEach((suggestion, index) => {
      const row = document.createElement('div')
      row.style.cssText = [
        'display:flex',
        'align-items:center',
        'gap:10px',
        'padding:9px 12px',
        'cursor:pointer',
        'border-bottom:1px solid rgba(255,255,255,0.04)',
        index === session.selectedIndex ? 'background:rgba(59,130,246,0.22)' : 'background:transparent',
      ].join(';')

      const icon = document.createElement('div')
      icon.textContent = suggestion.entry.pinned ? '★' : '↳'
      icon.style.cssText = 'width:18px;color:#93c5fd;flex:0 0 auto'

      const text = document.createElement('div')
      text.style.cssText = 'display:flex;flex-direction:column;min-width:0;flex:1 1 auto'

      const command = document.createElement('div')
      command.style.cssText = 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:13px'
      command.innerHTML = this.highlight(suggestion.entry.command, suggestion.highlights)

      const meta = document.createElement('div')
      meta.style.cssText = 'font-size:11px;color:#9ca3af'
      const shortcut = suggestion.entry.shortcut?.trim()
      meta.textContent = shortcut && shortcut !== suggestion.entry.command.trim().toLowerCase()
        ? `${shortcut} • ${suggestion.entry.count}x used • ${this.relativeTime(suggestion.entry.lastUsedAt)}`
        : `${suggestion.entry.count}x used • ${this.relativeTime(suggestion.entry.lastUsedAt)}`

      text.append(command, meta)
      row.append(icon, text)

      row.addEventListener('mouseenter', () => {
        session.selectedIndex = index
        this.render(terminal)
      })

      row.addEventListener('mousedown', event => {
        event.preventDefault()
        session.selectedIndex = index
        void this.acceptSelection(terminal)
      })

      session.list.appendChild(row)
    })

    session.footer.innerHTML = ''

    const hints = document.createElement('div')
    hints.textContent = '↑↓ navigate  •  Tab apply  •  Del remove  •  Ctrl+P pin  •  Ctrl+E edit'

    const actions = document.createElement('div')
    actions.style.cssText = 'display:flex;gap:10px'

    actions.appendChild(this.makeFooterButton('Add', () => void this.addEntry(terminal)))
    actions.appendChild(this.makeFooterButton('Export', () => this.exportHistory()))
    actions.appendChild(this.makeFooterButton('Import', () => session.importInput.click()))

    session.footer.append(hints, actions)
  }

  private makeFooterButton (label: string, handler: () => void): HTMLElement {
    const button = document.createElement('button')
    button.type = 'button'
    button.textContent = label
    button.style.cssText = [
      'background:transparent',
      'border:none',
      'color:#cbd5e1',
      'cursor:pointer',
      'padding:0',
      'font-size:11px',
    ].join(';')
    button.addEventListener('mousedown', event => event.preventDefault())
    button.addEventListener('click', handler)
    return button
  }

  private async acceptSelection (terminal: BaseTerminalTabComponent<any>): Promise<void> {
    const session = this.sessions.get(terminal)
    if (!session) {
      return
    }

    const suggestion = session.suggestions[session.selectedIndex]
    if (!suggestion) {
      return
    }

    const currentLine = session.state.getCurrentLine()
    const replacement = suggestion.entry.command
    const normalizedCurrent = currentLine.trim().toLowerCase()
    const normalizedReplacement = replacement.toLowerCase()

    if (normalizedCurrent && normalizedReplacement.startsWith(normalizedCurrent)) {
      const suffix = replacement.slice(currentLine.length)
      this.sendInput(terminal, suffix)
    } else {
      this.sendInput(terminal, '\u0015')
      this.sendInput(terminal, replacement)
    }

    session.state.setCurrentLine(replacement)
    this.hide(terminal)
  }

  private async togglePinSelection (terminal: BaseTerminalTabComponent<any>): Promise<void> {
    const session = this.sessions.get(terminal)
    const selected = session?.suggestions[session.selectedIndex]
    if (!selected) {
      return
    }

    await this.historyStore.pinEntry(selected.entry.id, !selected.entry.pinned)
    this.refreshSuggestions(terminal, session?.state.getCurrentLine() ?? '', true)
  }

  private async deleteSelection (terminal: BaseTerminalTabComponent<any>): Promise<void> {
    const session = this.sessions.get(terminal)
    const selected = session?.suggestions[session.selectedIndex]
    if (!selected) {
      return
    }

    await this.historyStore.deleteEntry(selected.entry.id)
    this.refreshSuggestions(terminal, session?.state.getCurrentLine() ?? '', true)
  }

  private async editSelection (terminal: BaseTerminalTabComponent<any>): Promise<void> {
    const session = this.sessions.get(terminal)
    const selected = session?.suggestions[session.selectedIndex]
    if (!selected) {
      return
    }

    const nextCommand = window.prompt('Edit command history entry', selected.entry.command)
    if (!nextCommand?.trim()) {
      return
    }

    await this.historyStore.updateEntryCommand(selected.entry.id, nextCommand)
    this.refreshSuggestions(terminal, session?.state.getCurrentLine() ?? '', true)
  }

  private exportHistory (): void {
    const blob = new Blob([this.historyStore.exportJson()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'tabby-quick-snips.json'
    anchor.click()
    URL.revokeObjectURL(url)
  }

  private async addEntry (terminal: BaseTerminalTabComponent<any>): Promise<void> {
    const session = this.sessions.get(terminal)
    const seed = session?.state.getCurrentLine() ?? ''
    const nextCommand = window.prompt('Add command to history', seed)

    if (!nextCommand?.trim()) {
      return
    }

    await this.historyStore.addManualEntry(nextCommand, this.getProfileId(terminal))
    if (session) {
      session.manuallyOpened = true
    }
    this.refreshSuggestions(terminal, nextCommand, true)
  }

  private async importHistory (terminal: BaseTerminalTabComponent<any>): Promise<void> {
    const session = this.sessions.get(terminal)
    const file = session?.importInput.files?.[0]
    if (!file) {
      return
    }

    const text = await file.text()
    await this.historyStore.importJson(text)
    session.importInput.value = ''
    this.refreshSuggestions(terminal, session?.state.getCurrentLine() ?? '', true)
  }

  private hide (terminal: BaseTerminalTabComponent<any>): void {
    const session = this.sessions.get(terminal)
    if (!session) {
      return
    }

    session.visible = false
    session.manuallyOpened = false
    session.overlay.style.display = 'none'
  }

  private sendInput (terminal: BaseTerminalTabComponent<any>, text: string): void {
    const sendInput = (terminal as any).sendInput
    if (typeof sendInput === 'function') {
      sendInput.call(terminal, Buffer.from(text))
    }
  }

  private highlight (command: string, highlights: number[]): string {
    const lookup = new Set(highlights)
    return Array.from(command)
      .map((char, index) => lookup.has(index)
        ? `<span style="color:#ffffff;font-weight:700">${this.escapeHtml(char)}</span>`
        : `<span style="color:#cbd5e1">${this.escapeHtml(char)}</span>`)
      .join('')
  }

  private escapeHtml (value: string): string {
    return value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;')
  }

  private relativeTime (iso: string): string {
    const delta = Date.now() - Date.parse(iso)
    const minutes = Math.floor(delta / 60000)
    if (minutes < 1) {
      return 'just now'
    }
    if (minutes < 60) {
      return `${minutes}m ago`
    }
    const hours = Math.floor(minutes / 60)
    if (hours < 24) {
      return `${hours}h ago`
    }
    return `${Math.floor(hours / 24)}d ago`
  }

  private matchesHotkey (_terminal: BaseTerminalTabComponent<any>, event: KeyboardEvent): boolean {
    const hotkey = this.historyStore.getStore().hotkey || 'Ctrl-Space'
    const parts = hotkey.toLowerCase().split('-')
    const key = parts[parts.length - 1] === 'space' ? ' ' : parts[parts.length - 1]
    const wantsCtrl = parts.includes('ctrl')
    const wantsAlt = parts.includes('alt')
    const wantsShift = parts.includes('shift')
    const wantsMeta = parts.includes('meta') || parts.includes('cmd')

    return event.key.toLowerCase() === key &&
      event.ctrlKey === wantsCtrl &&
      event.altKey === wantsAlt &&
      event.shiftKey === wantsShift &&
      event.metaKey === wantsMeta
  }

  private getProfileId (terminal: BaseTerminalTabComponent<any>): string | null {
    const profile = (terminal as any).profile
    return profile?.id ?? profile?.name ?? null
  }
}
