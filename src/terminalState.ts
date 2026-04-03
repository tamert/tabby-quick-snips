export class TerminalInputState {
  private currentLine = ''

  applyInput (chunk: string): { commandToStore?: string, currentLine: string } {
    const chars = Array.from(chunk)
    let completedCommand: string | undefined

    for (const char of chars) {
      const code = char.charCodeAt(0)

      if (char === '\r' || char === '\n') {
        completedCommand = this.currentLine.trim()
        this.currentLine = ''
        continue
      }

      if (code === 0x03 || code === 0x04 || code === 0x0c) {
        this.currentLine = ''
        continue
      }

      if (code === 0x15) {
        this.currentLine = ''
        continue
      }

      if (code === 0x17) {
        this.currentLine = this.currentLine.replace(/\s*\S+\s*$/, '')
        continue
      }

      if (code === 0x7f || code === 0x08) {
        this.currentLine = this.currentLine.slice(0, -1)
        continue
      }

      if (code < 0x20 || code === 0x7f) {
        continue
      }

      this.currentLine += char
    }

    return {
      commandToStore: completedCommand,
      currentLine: this.currentLine,
    }
  }

  getCurrentLine (): string {
    return this.currentLine
  }

  setCurrentLine (value: string): void {
    this.currentLine = value
  }

  applyKeydown (event: KeyboardEvent): string {
    if (event.metaKey || event.altKey) {
      return this.currentLine
    }

    if (event.ctrlKey) {
      if (event.key.toLowerCase() === 'u') {
        this.currentLine = ''
      } else if (event.key.toLowerCase() === 'w') {
        this.currentLine = this.currentLine.replace(/\s*\S+\s*$/, '')
      }
      return this.currentLine
    }

    if (event.key === 'Backspace') {
      this.currentLine = this.currentLine.slice(0, -1)
      return this.currentLine
    }

    if (event.key === 'Delete') {
      return this.currentLine
    }

    if (event.key === 'Enter') {
      return this.currentLine
    }

    if (event.key === 'Tab' || event.key.startsWith('Arrow') || event.key === 'Escape') {
      return this.currentLine
    }

    if (event.key.length === 1) {
      this.currentLine += event.key
    }

    return this.currentLine
  }
}
