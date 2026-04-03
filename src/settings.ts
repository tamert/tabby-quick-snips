import { Component, Injectable } from '@angular/core'
import { SettingsTabProvider } from 'tabby-settings'
import { HistoryAutocompleteStore } from './historyStore'
import type { CommandHistoryEntry } from './types'

@Component({
  selector: 'quick-snips-settings',
  template: `
    <div class="content-box" style="padding: 24px; max-width: 900px;">
      <h2 style="margin-top: 0;">Quick Snips</h2>
      <p style="opacity: .8;">This plugin now uses only manual entries that you define here.</p>

      <div style="display:grid;grid-template-columns:180px minmax(0,1fr);gap:12px 16px;align-items:center;margin-bottom:20px;">
        <label>Hotkey</label>
        <input [value]="hotkey" (input)="hotkey = any($event.target).value" style="width: 220px;" />

        <label>Auto show</label>
        <input type="checkbox" [checked]="autoShow" (change)="autoShow = any($event.target).checked" />
      </div>

      <div style="display:flex;gap:8px;align-items:center;margin-bottom:10px;">
        <button
          type="button"
          (click)="addEmptyEntry()"
          style="background:#315efb;color:#fff;border:none;border-radius:8px;padding:8px 12px;cursor:pointer;"
        >Add Row</button>
        <button
          type="button"
          (click)="resetDefaults()"
          style="background:transparent;color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:8px;padding:8px 12px;cursor:pointer;"
        >Reset Defaults</button>
        <span style="opacity:.75">Use Alias as the trigger text, then press Tab in terminal.</span>
      </div>

      <div style="margin-bottom:12px;opacity:.8;">Entries: {{ editableEntries.length }}</div>

      <div style="display:grid;grid-template-columns:180px minmax(0,1fr) 80px 90px;gap:8px;align-items:center;margin-bottom:8px;font-weight:600;opacity:.85;">
        <div>Alias</div>
        <div>Command</div>
        <div>Pinned</div>
        <div></div>
      </div>

      <div *ngFor="let entry of editableEntries; let i = index" style="display:grid;grid-template-columns:180px minmax(0,1fr) 80px 90px;gap:8px;align-items:center;margin-bottom:8px;">
        <input [value]="entry.shortcut || entry.normalized" (input)="updateEntry(i, 'shortcut', any($event.target).value)" />
        <input [value]="entry.command" (input)="updateEntry(i, 'command', any($event.target).value)" />
        <input type="checkbox" [checked]="entry.pinned" (change)="updateEntry(i, 'pinned', any($event.target).checked)" />
        <button
          type="button"
          (click)="removeEntry(i)"
          style="background:transparent;color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:8px;padding:8px 12px;cursor:pointer;"
        >Delete</button>
      </div>

      <div *ngIf="editableEntries.length === 0" style="margin:16px 0;opacity:.7;">
        No entries yet. Click <strong>Add Row</strong> to create one.
      </div>

      <div style="display:flex;gap:10px;align-items:center;margin-top:12px;">
        <button
          type="button"
          (click)="save()"
          style="background:#315efb;color:#fff;border:none;border-radius:8px;padding:8px 14px;cursor:pointer;"
        >Save</button>
        <button
          type="button"
          (click)="reload()"
          style="background:transparent;color:#fff;border:1px solid rgba(255,255,255,.25);border-radius:8px;padding:8px 14px;cursor:pointer;"
        >Reload</button>
        <span style="opacity:.8">{{ message }}</span>
      </div>
    </div>
  `,
})
export class HistoryAutocompleteSettingsComponent {
  hotkey = 'Cmd-P'
  autoShow = false
  editableEntries: CommandHistoryEntry[] = []
  message = ''

  constructor (
    private store: HistoryAutocompleteStore,
  ) {
    this.reload()
  }

  any (value: EventTarget | null): any {
    return value
  }

  reload (): void {
    const current = this.store.getStore()
    this.hotkey = current.hotkey
    this.autoShow = current.autoShow
    this.editableEntries = current.entries.map(entry => ({ ...entry }))
    this.message = ''
  }

  async save (): Promise<void> {
    try {
      await this.store.saveSettings(
        {
          hotkey: this.hotkey.trim() || 'Cmd-P',
          autoShow: this.autoShow,
        },
        this.editableEntries,
      )
      this.message = 'Saved'
      this.reload()
    } catch (error: any) {
      this.message = `Save failed: ${error?.message ?? 'Unknown error'}`
    }
  }

  async resetDefaults (): Promise<void> {
    try {
      await this.store.resetToDefaults()
      this.message = 'Defaults restored'
      this.reload()
    } catch (error: any) {
      this.message = `Reset failed: ${error?.message ?? 'Unknown error'}`
    }
  }

  addEmptyEntry (): void {
    this.editableEntries = [
      ...this.editableEntries,
      {
        id: '',
        command: '',
        normalized: '',
        shortcut: '',
        pinned: false,
        count: 1,
        createdAt: new Date().toISOString(),
        lastUsedAt: new Date().toISOString(),
        profileIds: [],
      },
    ]
  }

  removeEntry (index: number): void {
    this.editableEntries = this.editableEntries.filter((_, i) => i !== index)
  }

  updateEntry (index: number, field: keyof CommandHistoryEntry, value: any): void {
    this.editableEntries = this.editableEntries.map((entry, i) => i === index ? { ...entry, [field]: value } : entry)
  }
}

@Injectable()
export class HistoryAutocompleteSettingsTabProvider extends SettingsTabProvider {
  id = 'quick-snips'
  icon = 'keyboard'
  title = 'Quick Snips'

  getComponentType (): any {
    return HistoryAutocompleteSettingsComponent
  }
}
