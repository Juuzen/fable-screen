// Sandboxed preload: CommonJS, and it may require nothing but 'electron'. The bridge types are
// imported as types only, so nothing else ends up in the emitted file.
import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'

import type { FableScreenBridge, IpcChannel, UpdateStatus } from './bridge'

const invoke = <T,>(channel: IpcChannel, ...args: unknown[]): Promise<T> =>
  ipcRenderer.invoke(channel, ...args) as Promise<T>

const bridge: FableScreenBridge = {
  isDesktop: true,
  getVersion: () => invoke('app:version'),
  listDisplays: () => invoke('displays:list'),
  getDisplayPreference: () => invoke('displays:get-preference'),
  setDisplayPreference: (displayId) => invoke('displays:set-preference', displayId),
  openDisplay: () => invoke('display:open'),
  closeDisplay: () => invoke('display:close'),
  getUpdateStatus: () => invoke('update:get-status'),
  installUpdate: () => invoke('update:install'),
  saveFableFile: (suggestedName, data) => invoke('file:save-fable', suggestedName, data),
  onUpdateStatus(listener) {
    const channel: IpcChannel = 'update:status'
    const forward = (_event: IpcRendererEvent, status: UpdateStatus) => listener(status)
    ipcRenderer.on(channel, forward)
    return () => {
      ipcRenderer.removeListener(channel, forward)
    }
  },
}

contextBridge.exposeInMainWorld('fableScreen', bridge)
