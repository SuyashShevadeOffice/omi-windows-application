import { useEffect, useState } from 'react'
import {
  Monitor,
  Clock,
  CalendarClock,
  Ban,
  Brain,
  Lightbulb,
  X,
  Mic,
  Trash2,
  Eye,
  AlertTriangle
} from 'lucide-react'
import { runScreenSynthesisOnce } from '../../../lib/screenSynthesis'
import { BUILT_IN_EXCLUDED_APPS } from '../../../../../shared/rewindExclusions'
import { SettingRow } from '../SettingRow'
import { Toggle } from '../Toggle'
import { getPreferences, setPreferences } from '../../../lib/preferences'
import { toast } from '../../../lib/toast'
import { Spinner } from '../../ui/Spinner'
import type { RewindSettings, ScreenSynthState, InsightSettings } from '../../../../../shared/types'

// Preset cadences offered for proactive insights (minutes). Each run is a Gemini
// call via Omi's proxy, so longer intervals mean less backend cost.
const INSIGHT_INTERVALS = [15, 20, 30, 60]

export function RewindTab(): React.JSX.Element {
  const [rewind, setRewind] = useState<RewindSettings | null>(null)
  const [screenSynth, setScreenSynth] = useState<ScreenSynthState | null>(null)
  const [insight, setInsight] = useState<InsightSettings | null>(null)
  const [newExcluded, setNewExcluded] = useState('')
  const [continuousRec, setContinuousRec] = useState<boolean>(
    () => !!getPreferences().continuousRecording
  )
  const toggleContinuous = (): void => {
    const next = !continuousRec
    setContinuousRec(next)
    setPreferences({ continuousRecording: next })
  }
  const [retention, setRetention] = useState<'off' | 'dry-run' | 'live'>(
    () => getPreferences().retentionMode ?? 'dry-run'
  )
  const changeRetention = (mode: 'off' | 'dry-run' | 'live'): void => {
    setRetention(mode)
    setPreferences({ retentionMode: mode })
  }

  const [approveScreen, setApproveScreen] = useState<boolean>(
    () => getPreferences().approveScreenContext ?? true
  )
  const toggleApproveScreen = (): void => {
    const next = !approveScreen
    setApproveScreen(next)
    setPreferences({ approveScreenContext: next })
  }

  const [sched, setSched] = useState<'free-time' | 'scheduled' | 'manual'>(
    () => getPreferences().processSnapshotSchedule ?? 'free-time'
  )
  const [schedTime, setSchedTime] = useState<string>(
    () => getPreferences().scheduledTime ?? '02:00'
  )
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [synthesizing, setSynthesizing] = useState(false)

  const [confirmDelete, setConfirmDelete] = useState<'1h' | '24h' | 'all' | 'custom' | null>(null)

  const handleDeleteTimeline = async (mode: '1h' | '24h' | 'all' | 'custom') => {
    if (confirmDelete !== mode) {
      setConfirmDelete(mode)
      return
    }
    setConfirmDelete(null)
    if (mode === 'all') {
      await window.omi.rewindClearData()
      toast('Cleared all history', { tone: 'success' })
    } else if (mode === 'custom') {
      const fromTs = new Date(customFrom).getTime()
      const toTs = new Date(customTo).getTime()
      if (Number.isNaN(fromTs) || Number.isNaN(toTs)) {
        toast('Please select valid start and end times', { tone: 'warn' })
        return
      }
      if (fromTs >= toTs) {
        toast('Start time must be before end time', { tone: 'warn' })
        return
      }
      const count = await window.omi.rewindDeleteFrameRange(fromTs, toTs)
      toast(`Deleted ${count} snapshots`, { tone: 'success' })
      setCustomFrom('')
      setCustomTo('')
    } else {
      const duration = mode === '1h' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000
      const cutoff = Date.now() - duration
      const count = await window.omi.rewindDeleteFrameRange(cutoff, Date.now())
      toast(`Deleted ${count} snapshots`, { tone: 'success' })
    }
  }

  // Clear delete confirmation after 3 seconds if not clicked again
  useEffect(() => {
    if (!confirmDelete) return
    const t = setTimeout(() => setConfirmDelete(null), 3000)
    return () => clearTimeout(t)
  }, [confirmDelete])

  useEffect(() => {
    void window.omi.rewindGetSettings().then(setRewind)
    void window.omi.screenSynthGetState().then(setScreenSynth)
    void window.omi.insightGetSettings().then(setInsight)
  }, [])

  const saveRewind = (next: RewindSettings): void => {
    setRewind(next) // optimistic
    void window.omi.rewindSetSettings(next).then(setRewind)
  }
  const addExcludedApp = (): void => {
    const name = newExcluded.trim()
    if (!rewind || !name) return
    setNewExcluded('')
    if (rewind.excludedApps.some((a) => a.toLowerCase() === name.toLowerCase())) return
    saveRewind({ ...rewind, excludedApps: [...rewind.excludedApps, name] })
  }
  const removeExcludedApp = (app: string): void => {
    if (!rewind) return
    saveRewind({ ...rewind, excludedApps: rewind.excludedApps.filter((a) => a !== app) })
  }
  const patchScreenSynth = async (patch: Partial<ScreenSynthState>): Promise<void> => {
    setScreenSynth(await window.omi.screenSynthSetState(patch))
  }
  const synthesizeNow = async (): Promise<void> => {
    if (synthesizing) return
    setSynthesizing(true)
    toast('Synthesizing screen activity into memories...', { tone: 'info' })
    try {
      const written = await runScreenSynthesisOnce(false)
      setScreenSynth(await window.omi.screenSynthGetState())
      toast(`Synthesis completed. Created ${written} memories.`, { tone: 'success' })
    } catch {
      toast('Synthesis failed', { tone: 'error' })
    } finally {
      setSynthesizing(false)
    }
  }
  const patchInsight = async (patch: Partial<InsightSettings>): Promise<void> => {
    setInsight(await window.omi.insightSetSettings(patch))
  }

  // Snap any legacy / out-of-range interval (e.g. an old 1- or 10-min value) to a
  // valid preset, so the picker (15/20/30/60) and the engine stay in agreement.
  useEffect(() => {
    if (insight && !INSIGHT_INTERVALS.includes(insight.intervalMin)) {
      void patchInsight({ intervalMin: 15 })
    }
  }, [insight])

  return (
    <>
      <SettingRow
        icon={Mic}
        dot={continuousRec ? 'on' : 'off'}
        title="Continuous recording"
        subtitle="Always-on microphone. Omi turns what you hear into conversations automatically."
        keywords="continuous recording microphone audio always-on"
        control={
          <Toggle on={continuousRec} onChange={toggleContinuous} label="Continuous recording" />
        }
      />
      <SettingRow
        icon={Trash2}
        title="Auto-cleanup"
        subtitle="Remove empty conversations and junk memories. Preview logs what it would delete; switch to Delete to apply."
        keywords="retention cleanup delete conversations memories sweep"
      >
        <div className="flex gap-1">
          {(['off', 'dry-run', 'live'] as const).map((m) => (
            <button
              key={m}
              onClick={() => changeRetention(m)}
              className={
                retention === m
                  ? 'rounded-md bg-white/15 px-2.5 py-1 text-xs text-white'
                  : 'rounded-md px-2.5 py-1 text-xs text-white/50 hover:text-white/80'
              }
            >
              {m === 'off' ? 'Off' : m === 'dry-run' ? 'Preview' : 'Delete'}
            </button>
          ))}
        </div>
      </SettingRow>
      <SettingRow
        icon={Monitor}
        dot={rewind?.captureEnabled ? 'on' : 'off'}
        title="Capture my screen"
        subtitle="A local, searchable timeline stored only on this PC — never uploaded."
        keywords="rewind screen capture record"
        control={
          <Toggle
            on={!!rewind?.captureEnabled}
            onChange={(on) => rewind && saveRewind({ ...rewind, captureEnabled: on })}
            disabled={!rewind}
            label="Capture my screen"
          />
        }
      />
      <SettingRow
        icon={Eye}
        title="Approve screen context"
        subtitle="Confirm or edit screen snapshots and text before they are sent to the AI in chat."
        keywords="approve screen context confirm edit review privacy"
        control={
          <Toggle
            on={approveScreen}
            onChange={toggleApproveScreen}
            label="Approve screen context"
          />
        }
      />
      <SettingRow
        icon={Clock}
        title="Capture interval"
        subtitle="How often a frame is sampled."
        keywords="rewind frequency seconds"
        control={
          <select
            value={rewind?.intervalMs ?? 1000}
            onChange={(e) =>
              rewind && saveRewind({ ...rewind, intervalMs: Number(e.target.value) })
            }
            disabled={!rewind}
            className="rounded-md bg-white/10 px-2 py-1.5 text-sm text-white focus:outline-none disabled:opacity-40"
          >
            <option value={1000} className="bg-neutral-900">
              Every 1s
            </option>
            <option value={2000} className="bg-neutral-900">
              Every 2s
            </option>
            <option value={5000} className="bg-neutral-900">
              Every 5s
            </option>
            <option value={10000} className="bg-neutral-900">
              Every 10s
            </option>
          </select>
        }
      />
      <SettingRow
        icon={CalendarClock}
        title="Keep history for"
        subtitle="Older frames are pruned automatically."
        keywords="rewind retention days delete"
        control={
          <div className="flex items-center gap-2 text-sm text-text-secondary">
            <input
              type="number"
              min={1}
              value={rewind?.retentionDays ?? 14}
              onChange={(e) => {
                const days = Number(e.target.value)
                if (rewind && Number.isFinite(days) && days >= 1)
                  saveRewind({ ...rewind, retentionDays: days })
              }}
              disabled={!rewind}
              className="w-16 rounded-md bg-white/10 px-2 py-1.5 text-white focus:outline-none disabled:opacity-40"
            />
            days
          </div>
        }
      />
      <SettingRow
        icon={Ban}
        title="Excluded apps"
        subtitle="Rewind never screenshots while one of these apps is in focus. Matched loosely (e.g. “chrome” covers Google Chrome)."
        keywords="rewind exclude block private app capture"
      >
        <div className="space-y-3">
          <div className="flex gap-2">
            <input
              value={newExcluded}
              onChange={(e) => setNewExcluded(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addExcludedApp()
                }
              }}
              placeholder="App name (e.g. Banking)"
              className="flex-1 rounded-lg bg-white/10 px-3 py-2 text-sm text-text-secondary focus:outline-none"
            />
            <button
              onClick={addExcludedApp}
              disabled={!newExcluded.trim()}
              className="btn-ghost disabled:opacity-40"
            >
              Add
            </button>
          </div>
          {/* User additions — removable. */}
          {rewind && rewind.excludedApps.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {rewind.excludedApps.map((app) => (
                <li
                  key={app}
                  className="flex items-center gap-1.5 rounded-full bg-white/10 py-1 pl-3 pr-1.5 text-sm text-text-secondary"
                >
                  <span className="max-w-[16rem] truncate">{app}</span>
                  <button
                    onClick={() => removeExcludedApp(app)}
                    aria-label={`Remove ${app}`}
                    className="rounded-full p-0.5 text-white/50 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {/* Built-in, always-on exclusions (not removable). */}
          <div className="rounded-lg bg-white/[0.04] px-3 py-2 text-xs leading-relaxed text-text-tertiary">
            <span className="text-text-secondary">Always excluded:</span>{' '}
            {['Omi', ...BUILT_IN_EXCLUDED_APPS].join(' · ')}.
            <span className="mt-1 block">
              Login, password, and private-browsing screens are skipped automatically (by window
              title).
            </span>
          </div>
        </div>
      </SettingRow>

      <SettingRow
        icon={Brain}
        dot={screenSynth?.enabled ? 'on' : 'off'}
        title="Screen activity → memories"
        subtitle="Turns recent on-screen text (from Rewind) into memories. On-device redaction first; skips private/incognito windows. Off by default — writes to your Omi account."
        keywords="synthesis screen memories gemini"
        control={
          <Toggle
            on={!!screenSynth?.enabled}
            onChange={(on) => void patchScreenSynth({ enabled: on })}
            disabled={!screenSynth}
            label="Screen activity to memories"
          />
        }
      >
        {screenSynth && (
          <div className="space-y-2">
            <textarea
              rows={2}
              placeholder="Denylist — one app/site keyword per line (e.g. therapy, salary)"
              defaultValue={screenSynth.denylist.join('\n')}
              onBlur={(e) =>
                void patchScreenSynth({
                  denylist: e.target.value
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean)
                })
              }
              className="w-full rounded-lg bg-white/10 px-3 py-2 text-sm text-text-secondary focus:outline-none"
            />
            <div className="flex flex-col gap-2.5 rounded-lg bg-white/5 p-3 border border-white/5 mt-2">
              <label className="flex items-center justify-between text-xs text-text-secondary">
                <span>Snapshot Processing Schedule</span>
                <select
                  value={sched}
                  onChange={(e) => {
                    const val = e.target.value as 'free-time' | 'scheduled' | 'manual'
                    setSched(val)
                    setPreferences({ processSnapshotSchedule: val })
                  }}
                  className="rounded bg-neutral-900 px-2 py-1 text-xs text-white focus:outline-none border border-white/10"
                >
                  <option value="free-time">Optimize & Free Time</option>
                  <option value="scheduled">Scheduled Time</option>
                  <option value="manual">Manual Only</option>
                </select>
              </label>

              {sched === 'scheduled' && (
                <label className="flex items-center justify-between text-xs text-text-secondary">
                  <span>Scheduled Time</span>
                  <input
                    type="time"
                    value={schedTime}
                    onChange={(e) => {
                      const val = e.target.value
                      setSchedTime(val)
                      setPreferences({ scheduledTime: val })
                    }}
                    className="rounded bg-neutral-900 px-2 py-1 text-xs text-white focus:outline-none border border-white/10"
                  />
                </label>
              )}
            </div>

            <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5">
              <span className="text-xs text-text-tertiary">
                {screenSynth.lastRunAt
                  ? `Last run ${new Date(screenSynth.lastRunAt).toLocaleString()} — ${screenSynth.lastCount} memories`
                  : 'Not run yet'}
              </span>
              <button
                onClick={() => void synthesizeNow()}
                disabled={synthesizing}
                className="btn-ghost disabled:opacity-50 flex items-center gap-1.5"
              >
                {synthesizing && <Spinner className="h-3.5 w-3.5" />}
                {synthesizing ? 'Processing...' : 'Process now'}
              </button>
            </div>
          </div>
        )}
      </SettingRow>

      <SettingRow
        icon={Lightbulb}
        dot={insight?.enabled ? 'on' : 'off'}
        title="Proactive insights"
        subtitle="Periodically reviews recent screen activity and surfaces a single useful insight (choose the style below). On by default — requires screen capture to be on."
        keywords="notifications toast gemini suggestion"
        control={
          <Toggle
            on={!!insight?.enabled}
            onChange={(on) => void patchInsight({ enabled: on })}
            disabled={!insight}
            label="Proactive insights"
          />
        }
      >
        {insight && (
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm text-text-secondary">
              Check every
              <select
                value={INSIGHT_INTERVALS.includes(insight.intervalMin) ? insight.intervalMin : 15}
                onChange={(e) => void patchInsight({ intervalMin: Number(e.target.value) })}
                className="rounded-md bg-white/10 px-2 py-1.5 text-white focus:outline-none"
              >
                {INSIGHT_INTERVALS.map((m) => (
                  <option key={m} value={m} className="bg-neutral-900">
                    {m} minutes
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2 text-sm text-text-secondary">
              Notification style
              <select
                value={insight.notificationStyle}
                onChange={(e) =>
                  void patchInsight({
                    notificationStyle: e.target.value as 'omi' | 'native'
                  })
                }
                className="rounded-md bg-white/10 px-2 py-1.5 text-white focus:outline-none"
              >
                <option value="omi" className="bg-neutral-900">
                  Omi notification
                </option>
                <option value="native" className="bg-neutral-900">
                  Windows notification
                </option>
              </select>
            </label>
            <button onClick={() => window.omi.insightTest()} className="btn-ghost self-start">
              Send a test notification
            </button>
            <textarea
              rows={2}
              placeholder="Denylist — one app/site keyword per line (e.g. therapy, salary)"
              defaultValue={insight.denylist.join('\n')}
              onBlur={(e) =>
                void patchInsight({
                  denylist: e.target.value
                    .split('\n')
                    .map((s) => s.trim())
                    .filter(Boolean)
                })
              }
              className="w-full rounded-lg bg-white/10 px-3 py-2 text-sm text-text-secondary focus:outline-none"
            />
          </div>
        )}
      </SettingRow>

      <div className="mt-8 rounded-2xl border border-red-500/10 bg-red-500/[0.02] p-5">
        <h4 className="flex items-center gap-2 font-display text-base font-semibold text-red-400 mb-2">
          <AlertTriangle className="h-4 w-4" /> Danger Zone
        </h4>
        <p className="text-xs text-text-secondary mb-4 leading-relaxed">
          Wiping your timeline deletes recorded screenshots and OCR text stored locally. This action
          is irreversible.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => handleDeleteTimeline('1h')}
            className="rounded-xl border border-red-500/20 bg-red-500/5 hover:bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-400 transition-colors"
          >
            {confirmDelete === '1h' ? 'Click again to confirm' : 'Clear last 1 hour'}
          </button>
          <button
            onClick={() => handleDeleteTimeline('24h')}
            className="rounded-xl border border-red-500/20 bg-red-500/5 hover:bg-red-500/10 px-3.5 py-2 text-xs font-semibold text-red-400 transition-colors"
          >
            {confirmDelete === '24h' ? 'Click again to confirm' : 'Clear last 24 hours'}
          </button>
          <button
            onClick={() => handleDeleteTimeline('all')}
            className="rounded-xl bg-red-500/10 hover:bg-red-500/20 px-3.5 py-2 text-xs font-semibold text-red-400 transition-colors"
          >
            {confirmDelete === 'all' ? 'Click again to confirm' : 'Clear all history'}
          </button>
        </div>

        <div className="mt-4 border-t border-red-500/10 pt-4">
          <span className="text-xs font-semibold text-red-400 block mb-2">Clear Custom Range</span>
          <div className="flex flex-col sm:flex-row items-end gap-2.5">
            <div className="flex-1 flex flex-col gap-1">
              <span className="text-[10px] text-text-tertiary">From</span>
              <input
                type="datetime-local"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-red-500/30"
              />
            </div>
            <div className="flex-1 flex flex-col gap-1">
              <span className="text-[10px] text-text-tertiary">To</span>
              <input
                type="datetime-local"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="w-full rounded-lg bg-white/5 border border-white/10 px-3 py-1.5 text-xs text-white focus:outline-none focus:border-red-500/30"
              />
            </div>
            <button
              onClick={() => handleDeleteTimeline('custom')}
              className="rounded-xl border border-red-500/30 bg-red-500/10 hover:bg-red-500/20 px-4 py-2 text-xs font-semibold text-red-400 transition-colors shrink-0 font-medium"
            >
              {confirmDelete === 'custom' ? 'Click again to confirm' : 'Clear Range'}
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
