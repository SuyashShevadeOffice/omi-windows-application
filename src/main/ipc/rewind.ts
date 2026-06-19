import { ipcMain, BrowserWindow } from 'electron'
import { readFile, rm, unlink } from 'fs/promises'
import { resolve, sep } from 'path'
import { getPrimarySourceId } from '../rewind/sourceId'
import {
  listRewindFrames,
  searchRewindFrames,
  rewindDayBounds,
  clearAllRewindFrames,
  deleteRewindFrame,
  deleteRewindFramesInTimeRange,
  latestRewindFrame
} from './db'
import { groupFrames } from '../rewind/rewindGrouping'
import {
  getRewindSettings,
  updateRewindSettings,
  ingestRewindFrame
} from '../rewind/captureService'
import { pruneRewindOnce } from '../rewind/retentionRunner'
import { rewindRoot } from '../rewind/paths'
import type { RewindSettings } from '../../shared/types'

export function registerRewindHandlers(): void {
  ipcMain.handle('rewind:frames', async (_e, from: number, to: number) =>
    listRewindFrames(from, to)
  )
  ipcMain.handle('rewind:dayBounds', async () => rewindDayBounds())
  ipcMain.handle('rewind:search', async (_e, query: string) => {
    const q = query.trim()
    if (!q) return []
    return groupFrames(searchRewindFrames(q), q)
  })
  ipcMain.handle('rewind:frameImage', async (_e, imagePath: string) => {
    const root = resolve(rewindRoot())
    const full = resolve(imagePath)
    if (full !== root && !full.startsWith(root + sep)) {
      throw new Error('invalid frame path')
    }
    const buf = await readFile(full)
    return `data:image/jpeg;base64,${buf.toString('base64')}`
  })
  ipcMain.handle('rewind:getSettings', async () => getRewindSettings())
  ipcMain.handle('rewind:setSettings', async (_e, next: RewindSettings) => {
    updateRewindSettings(next)
    const current = getRewindSettings()
    // Notify the renderer capture host so it can start/stop the stream and
    // re-pace immediately, without waiting for a re-mount or a poll.
    for (const w of BrowserWindow.getAllWindows()) {
      w.webContents.send('rewind:settings', current)
    }
    return current
  })
  ipcMain.handle('rewind:pruneNow', async () => pruneRewindOnce())
  // Cached primary-screen id. The underlying desktopCapturer.getSources() can
  // take several seconds on some machines, so it's prewarmed at startup; this
  // is an instant cache hit in the normal case.
  ipcMain.handle('rewind:primarySourceId', async () => getPrimarySourceId())
  // Receive a sampled JPEG frame from the renderer capture host and store it
  // (after foreground-window metadata + idle/lock/dup gating).
  ipcMain.handle('rewind:saveFrame', async (_e, data: Uint8Array) =>
    ingestRewindFrame(Buffer.from(data))
  )
  ipcMain.handle('rewind:clearData', async () => {
    clearAllRewindFrames()
    const root = rewindRoot()
    await rm(root, { recursive: true, force: true }).catch(() => undefined)
    return true
  })
  ipcMain.handle('rewind:deleteFrame', async (_e, id: number) => {
    const imgPath = deleteRewindFrame(id)
    if (imgPath) {
      await unlink(imgPath).catch(() => undefined)
      return true
    }
    return false
  })
  ipcMain.handle('rewind:deleteFrameRange', async (_e, from: number, to: number) => {
    const paths = deleteRewindFramesInTimeRange(from, to)
    await Promise.all(paths.map((p) => unlink(p).catch(() => undefined)))
    return paths.length
  })
  ipcMain.handle('rewind:getLatestFrameContext', async () => {
    const frame = latestRewindFrame()
    if (!frame) return null
    try {
      const buf = await readFile(frame.imagePath)
      const base64 = `data:image/jpeg;base64,${buf.toString('base64')}`
      return {
        id: frame.id,
        ts: frame.ts,
        app: frame.app,
        windowTitle: frame.windowTitle,
        ocrText: frame.ocrText,
        image: base64
      }
    } catch {
      return {
        id: frame.id,
        ts: frame.ts,
        app: frame.app,
        windowTitle: frame.windowTitle,
        ocrText: frame.ocrText,
        image: null
      }
    }
  })
}
