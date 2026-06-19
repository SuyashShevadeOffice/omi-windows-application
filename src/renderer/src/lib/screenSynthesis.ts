// src/renderer/src/lib/screenSynthesis.ts
import { omiApi } from './apiClient'
import { generate } from './geminiClient'
import { redact, isPrivateWindow, isDeniedContext } from './screenRedact'
import { groupFrames, budgetSegments } from './screenGrouping'
import {
  buildScreenPrompt,
  parseScreenResponse,
  selectWritableCandidates,
  normalizeForDedupe,
  SCREEN_RESPONSE_SCHEMA
} from './screenSynthesisPrompt'
import { SCREEN_TAG } from './screenTag'
import { maybeBuildLocalGraph } from './kgSynthesis'
import type { ScreenFrameLite } from '../../../shared/types'

import { getPreferences } from './preferences'

const MODEL = (import.meta.env.VITE_GEMINI_MODEL as string) || 'gemini-2.5-flash'
const INTERVAL_MS = 10 * 60 * 1000 // 10 min — matches macOS MemoryExtraction extractionInterval
const PROMPT_BUDGET_CHARS = 12_000
const CONFIDENCE_THRESHOLD = 0.7
const PER_RUN_CAP = 10

// Dedupe screen facts created this session (defense vs. re-emitting the same fact
// across adjacent batches; the confidence gate + watermark handle the rest).
const seenThisSession = new Set<string>()
let running = false
let scheduled = false

function filterFrames(frames: ScreenFrameLite[]): ScreenFrameLite[] {
  return frames.filter((f) => {
    if (isPrivateWindow(f.windowTitle)) return false
    if (isDeniedContext({ app: f.app, windowTitle: f.windowTitle, processName: f.processName }))
      return false
    return true
  })
}

// Helper to process one batch of screen synthesis. Returns count of written memories, or -1 if no more frames to process.
async function processNextBatch(model: string, apiKey?: string): Promise<number> {
  const state = await window.omi.screenSynthGetState()
  if (!state.enabled) return -1

  const frames = await window.omi.screenSynthFramesSince()
  if (frames.length === 0) return -1
  const maxTs = frames[frames.length - 1].ts

  const allowed = filterFrames(frames)
  if (allowed.length === 0) {
    // Nothing synthesizable, but these frames are handled — advance past them.
    await window.omi.screenSynthAdvanceWatermark(maxTs)
    return 0
  }

  // Redact on-device BEFORE building the prompt (nothing un-redacted leaves).
  const redacted = allowed.map((f) => ({ ...f, ocrText: redact(f.ocrText) }))
  const allSegments = groupFrames(redacted)
  const segments = budgetSegments(allSegments, PROMPT_BUDGET_CHARS)
  if (segments.length === 0) {
    await window.omi.screenSynthAdvanceWatermark(maxTs)
    return 0
  }

  // The last segment in segments has maxTs. We only advance the watermark to that timestamp!
  const lastSegment = segments[segments.length - 1]
  const processedTs = lastSegment.maxTs ?? maxTs

  const raw = await generate({
    model,
    parts: [{ text: buildScreenPrompt(segments) }],
    responseSchema: SCREEN_RESPONSE_SCHEMA as unknown as Record<string, unknown>
  }, apiKey)
  
  const candidates = parseScreenResponse(raw)
  const writable = selectWritableCandidates(candidates, {
    threshold: CONFIDENCE_THRESHOLD,
    cap: PER_RUN_CAP,
    seen: seenThisSession
  })

  let written = 0
  for (const c of writable) {
    try {
      await omiApi.post('/v3/memories', { content: c.text, tags: [SCREEN_TAG] })
      written++
    } catch {
      // On a write failure, roll back its dedupe entry so a retry can write it.
      seenThisSession.delete(normalizeForDedupe(c.text))
    }
  }

  // Advance only after a successful batch (writes attempted).
  await window.omi.screenSynthAdvanceWatermark(processedTs)
  await window.omi.screenSynthRecordRun({ lastRunAt: Date.now(), lastCount: written })
  if (written > 0) void maybeBuildLocalGraph() // debounced inside (staleness-gated)
  return written
}

// One synthesis pass. Best-effort: any failure is swallowed. Returns memories written.
export async function runScreenSynthesisOnce(isAuto = false): Promise<number> {
  if (running) return 0
  running = true
  try {
    const prefs = getPreferences()
    const sched = prefs.processSnapshotSchedule ?? 'free-time'

    // If auto-triggered and scheduling is manual, don't run.
    if (isAuto && sched === 'manual') {
      return 0
    }

    const state = await window.omi.screenSynthGetState()
    if (!state.enabled) return 0

    // If auto-triggered and scheduling is scheduled time, check if the current time is close to it.
    if (isAuto && sched === 'scheduled') {
      const timeStr = prefs.scheduledTime ?? '02:00'
      const [schedHour, schedMin] = timeStr.split(':').map(Number)
      const now = new Date()
      const currentHour = now.getHours()
      const currentMin = now.getMinutes()

      const scheduledMinutes = schedHour * 60 + schedMin
      const currentMinutes = currentHour * 60 + currentMin

      const isInWindow = Math.abs(currentMinutes - scheduledMinutes) <= 10
      const hasRunRecently = state.lastRunAt && (Date.now() - state.lastRunAt < 12 * 60 * 60 * 1000)

      if (!isInWindow || hasRunRecently) {
        return 0
      }
    }

    const apiKey = prefs.geminiApiKey

    let totalWritten = 0
    if (isAuto) {
      // Auto run does exactly one batch to avoid hogging background resources
      const written = await processNextBatch(MODEL, apiKey)
      return written > 0 ? written : 0
    } else {
      // Manual run ("Process now") processes all remaining frames in a loop
      let loopCount = 0
      const maxLoops = 10
      while (loopCount < maxLoops) {
        const written = await processNextBatch(MODEL, apiKey)
        if (written === -1) break // no more frames to process
        totalWritten += written
        loopCount++
        // Small delay between API requests
        await new Promise((r) => setTimeout(r, 1000))
      }
      return totalWritten
    }
  } catch (e) {
    console.warn('[screen-synth] run failed', e)
    return 0
  } finally {
    running = false
  }
}

// Start the 15-min scheduler once (idempotent). Gated on the enabled flag at run
// time, so toggling the setting takes effect on the next tick without a restart.
export function maybeStartScreenSynthesis(): void {
  if (scheduled) return
  scheduled = true
  // First pass shortly after launch, then on the interval.
  window.setTimeout(() => void runScreenSynthesisOnce(true), 30_000)
  window.setInterval(() => void runScreenSynthesisOnce(true), INTERVAL_MS)
}
