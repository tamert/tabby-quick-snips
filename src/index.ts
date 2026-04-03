import { CommonModule } from '@angular/common'
import { NgModule } from '@angular/core'
import { ConfigProvider, HotkeyProvider } from 'tabby-core'
import { TerminalDecorator } from 'tabby-terminal'
import { SettingsTabProvider } from 'tabby-settings'
import { HistoryAutocompleteConfigProvider } from './config'
import { HistoryAutocompleteDecorator } from './decorator'
import { HistoryAutocompleteStore } from './historyStore'
import { HistoryAutocompleteHotkeyProvider } from './hotkeys'
import { HistoryAutocompleteSettingsComponent, HistoryAutocompleteSettingsTabProvider } from './settings'

@NgModule({
  declarations: [
    HistoryAutocompleteSettingsComponent,
  ],
  imports: [
    CommonModule,
  ],
  providers: [
    HistoryAutocompleteStore,
    { provide: TerminalDecorator, useClass: HistoryAutocompleteDecorator, multi: true },
    { provide: ConfigProvider, useClass: HistoryAutocompleteConfigProvider, multi: true },
    { provide: HotkeyProvider, useClass: HistoryAutocompleteHotkeyProvider, multi: true },
    { provide: SettingsTabProvider, useClass: HistoryAutocompleteSettingsTabProvider, multi: true },
  ],
})
export default class HistoryAutocompletePluginModule {}
