import { desktopBridge } from './desktop'

/**
 * Hands an exported .fable file to the GM: the desktop app asks where to save it (native
 * dialog), the browser downloads it. Resolves false when the GM cancels the dialog.
 */
export async function saveFableFile(name: string, bytes: Uint8Array): Promise<boolean> {
  const desktop = desktopBridge()
  if (desktop) return desktop.saveFableFile(name, bytes)
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/zip' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  // The download has started by then; the URL only holds the bytes in memory.
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}
