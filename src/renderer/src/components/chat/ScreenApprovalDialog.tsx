import React from 'react'
import { X, Eye, EyeOff, Trash2, Send } from 'lucide-react'

export type ChatApprovalState = {
  text: string
  frame: {
    id: number
    ts: number
    app: string
    windowTitle: string
    ocrText: string
    image: string | null
  }
  resolve: (choice: 'approve' | 'text-only' | 'delete-and-text-only' | 'cancel') => void
}

interface ScreenApprovalDialogProps {
  state: ChatApprovalState
}

export function ScreenApprovalDialog({ state }: ScreenApprovalDialogProps): React.JSX.Element {
  const { frame, resolve } = state

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6 backdrop-blur-md">
      <div
        className="glass w-full max-w-[680px] overflow-hidden rounded-2xl border border-white/10 p-6 shadow-2xl transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-xl font-bold text-text-primary">
              Approve Screen Context
            </h3>
            <p className="text-xs text-text-secondary mt-1">
              Confirm if you want to include your current screen context with this message.
            </p>
          </div>
          <button
            onClick={() => resolve('cancel')}
            className="rounded-xl border border-white/10 bg-white/5 p-2 text-text-tertiary transition-colors hover:bg-white/10 hover:text-text-primary"
            title="Cancel message"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content Layout */}
        <div className="grid gap-4 md:grid-cols-2 mb-6">
          {/* Screenshot Preview */}
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-text-secondary mb-2">
              Screenshot Preview
            </span>
            <div className="relative flex-1 min-h-[160px] rounded-xl border border-white/10 overflow-hidden bg-black/30 flex items-center justify-center">
              {frame.image ? (
                <img
                  src={frame.image}
                  alt="Current Screen"
                  className="w-full h-full object-contain max-h-[200px]"
                />
              ) : (
                <div className="text-xs text-text-tertiary">No image available</div>
              )}
            </div>
            {/* Metadata */}
            <div className="mt-2 text-xs space-y-1 bg-white/5 rounded-lg p-2.5 border border-white/5">
              <div className="truncate text-text-secondary">
                <span className="font-semibold text-text-primary">App:</span> {frame.app}
              </div>
              <div className="truncate text-text-secondary" title={frame.windowTitle}>
                <span className="font-semibold text-text-primary">Title:</span> {frame.windowTitle}
              </div>
              <div className="text-text-tertiary text-[10px]">
                Captured {new Date(frame.ts).toLocaleTimeString()}
              </div>
            </div>
          </div>

          {/* OCR / Extracted Text Preview */}
          <div className="flex flex-col">
            <span className="text-xs font-semibold text-text-secondary mb-2 flex items-center gap-1.5">
              <Eye className="h-3.5 w-3.5" /> Extracted Text
            </span>
            <div className="flex-1 max-h-[255px] overflow-y-auto rounded-xl border border-white/10 bg-black/30 p-3 font-mono text-[11px] text-text-secondary leading-relaxed whitespace-pre-wrap select-all">
              {frame.ocrText.trim() ? (
                frame.ocrText.trim()
              ) : (
                <span className="italic text-text-tertiary">No text detected on screen</span>
              )}
            </div>
          </div>
        </div>

        {/* Actions Grid */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            onClick={() => resolve('approve')}
            className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-[color:var(--accent)] py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 active:opacity-100 shadow-lg"
          >
            <Send className="h-4 w-4" />
            Approve & Send
          </button>

          <button
            onClick={() => resolve('text-only')}
            className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 py-2.5 text-sm font-semibold text-text-secondary transition-colors hover:bg-white/10 hover:text-text-primary"
          >
            <EyeOff className="h-4 w-4" />
            Send Text Only
          </button>

          <button
            onClick={() => resolve('delete-and-text-only')}
            className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-red-500/20 bg-red-500/10 py-2.5 text-sm font-semibold text-red-400 transition-colors hover:bg-red-500/20 hover:text-red-300"
            title="Delete this frame from local database and disk, then send message text only"
          >
            <Trash2 className="h-4 w-4" />
            Delete & Send Text Only
          </button>
        </div>
      </div>
    </div>
  )
}
