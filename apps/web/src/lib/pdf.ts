// Getting a PDF from the API to the person: save it, share it (phones), or print it.

import { apiFile } from '@/lib/api'

/** Saves the file to the device ("Downloads" on desktop and Android). */
export function downloadFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

/** True where the phone's share sheet can take a PDF (WhatsApp, email…). */
export function canShareFiles(): boolean {
  if (typeof navigator.canShare !== 'function') return false
  const test = new File([''], 'test.pdf', { type: 'application/pdf' })
  return navigator.canShare({ files: [test] })
}

/** Opens the share sheet with the PDF. Closing the sheet is not an error. */
export async function shareFile(blob: Blob, fileName: string, title: string) {
  const file = new File([blob], fileName, { type: 'application/pdf' })
  try {
    await navigator.share({ files: [file], title })
  } catch (error) {
    if ((error as Error).name !== 'AbortError') throw error
  }
}

/**
 * Opens the PDF in a new tab, where the browser's own viewer can print it.
 * The tab is opened before the PDF is ready: browsers only allow new tabs
 * straight after a tap. Returns false when the browser blocked the tab.
 */
export async function openPdf(path: string): Promise<boolean> {
  const tab = window.open('', '_blank')
  if (!tab) return false
  try {
    const blob = await apiFile(path)
    tab.location.href = URL.createObjectURL(blob)
    return true
  } catch (error) {
    tab.close()
    throw error
  }
}

/** "QO-002640 Mr Ahmed.pdf", without characters files cannot have. */
export function pdfFileName(...parts: string[]): string {
  return `${parts.join(' ').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()}.pdf`
}
