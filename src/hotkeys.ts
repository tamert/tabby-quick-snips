import { Injectable } from '@angular/core'
import { HotkeyDescription, HotkeyProvider } from 'tabby-core'

@Injectable()
export class HistoryAutocompleteHotkeyProvider extends HotkeyProvider {
  hotkeys: HotkeyDescription[]

  constructor () {
    super()
    this.hotkeys = [
      {
        id: 'history-autocomplete.toggle',
        name: 'Show command history suggestions',
      },
    ]
  }

  async provide (): Promise<HotkeyDescription[]> {
    return this.hotkeys
  }
}
