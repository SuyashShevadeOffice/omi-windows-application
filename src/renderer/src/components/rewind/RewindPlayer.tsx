import { useEffect, useState } from 'react'
import { Trash2 } from 'lucide-react'
import type { RewindFrame } from '../../../../shared/types'
import {
  frameIndexAtCursor,
  REWIND_ACTIVITY_GAP_MS,
  REWIND_COVER_PAD_MS
} from '../../../../shared/timelineGeometry'
import { relativeTime, isSameDay } from '../../../../shared/relativeTime'
import { parseWindowTitle } from '../../lib/windowTitle'

export function RewindPlayer({
  frames,
  cursorTs,
  onDelete
}: {
  frames: RewindFrame[]
  cursorTs: number
  onDelete?: () => void
}): React.JSX.Element {
  const [src, setSrc] = useState<string | null>(null)
  const [expanded, setExpanded] = useState(false)
  const idx = frameIndexAtCursor(
    frames.map((f) => f.ts),
    cursorTs,
    REWIND_ACTIVITY_GAP_MS,
    REWIND_COVER_PAD_MS
  )
  const frame = idx >= 0 ? frames[idx] : null

  useEffect(() => {
    let alive = true
    if (!frame) {
      setSrc(null)
      return
    }
    void window.omi.rewindFrameImage(frame.imagePath).then((dataUrl) => {
      if (alive) setSrc(dataUrl)
    })
    return () => {
      alive = false
    }
  }, [frame?.imagePath])

  return (
    <div className="flex flex-1 flex-col min-h-0">
      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-lg bg-black/40">
        {frame ? (
          src ? (
            <img
              src={src}
              alt="screen frame"
              onClick={() => setExpanded(true)}
              className="max-h-full max-w-full cursor-pointer object-contain"
            />
          ) : (
            <div className="text-white/40 text-sm">Loading…</div>
          )
        ) : (
          <div className="text-white/50 text-sm">
            {frames.length === 0
              ? 'No frames yet — enable Rewind capture in Settings.'
              : 'No screenshot at this moment.'}
          </div>
        )}
      </div>
      {frame && onDelete && <FrameMeta frame={frame} onDelete={onDelete} />}
      {expanded && src && (
        <div
          onClick={() => setExpanded(false)}
          className="fixed inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/90 p-6"
        >
          <img src={src} alt="screen frame" className="max-h-full max-w-full object-contain" />
        </div>
      )}
    </div>
  )
}

/** Time + app/window context for the frame under the cursor. */
function FrameMeta({ frame, onDelete }: { frame: RewindFrame; onDelete: () => void }): React.JSX.Element {
  const now = Date.now()
  const when = isSameDay(frame.ts, now)
    ? new Date(frame.ts).toLocaleTimeString()
    : new Date(frame.ts).toLocaleString()
  const { app, title } = parseWindowTitle(frame.windowTitle, frame.app || 'Unknown app')
  const [deleting, setDeleting] = useState(false)
  const [watermark, setWatermark] = useState<number>(0)

  useEffect(() => {
    window.omi.screenSynthGetState()
      .then((s) => setWatermark(s.watermarkTs || 0))
      .catch(() => {})
  }, [frame.ts])

  const handleDelete = async () => {
    if (!frame.id) return
    if (!window.confirm('Delete this snapshot from local storage?')) return
    setDeleting(true)
    try {
      const ok = await window.omi.rewindDeleteFrame(frame.id)
      if (ok) {
        onDelete()
      }
    } catch (e) {
      console.error(e)
    } finally {
      setDeleting(false)
    }
  }

  const isShared = frame.ts <= watermark

  return (
    <div className="flex items-start justify-between shrink-0 py-2 text-sm leading-snug">
      <div className="min-w-0 flex-1">
        <div className="text-white/90 flex flex-wrap items-center gap-1.5">
          <span className="font-medium">{relativeTime(frame.ts, now)}</span>
          <span className="text-white/50">·</span>
          <span className="text-white/70">{when}</span>
          <span className="text-white/50">·</span>
          {isShared ? (
            <span className="inline-flex items-center rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-400 border border-emerald-500/20">
              Shared with AI
            </span>
          ) : (
            <span className="inline-flex items-center rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-white/40 border border-white/10">
              Pending AI
            </span>
          )}
        </div>
        <div className="text-white/80 mt-1">{app}</div>
        {title && <div className="truncate text-white/50">{title}</div>}
      </div>
      <button
        onClick={handleDelete}
        disabled={deleting}
        title="Delete this snapshot"
        className="rounded-lg p-2 text-white/40 hover:text-red-400 hover:bg-white/5 transition-colors disabled:opacity-40"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  )
}
