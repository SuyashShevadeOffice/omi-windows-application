import { useState, useEffect } from 'react'
import { MessagesSquare, Rocket, Sparkles, Key, Cpu, Eye, EyeOff, Sun } from 'lucide-react'
import { getPreferences, setPreferences } from '../../../lib/preferences'
import { SettingRow } from '../SettingRow'

export function GeneralTab(): React.JSX.Element {
  const [chatHistoryMode, setChatHistoryMode] = useState(getPreferences().chatHistoryMode)
  const [startupEnabled, setStartupEnabled] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => getPreferences().theme ?? 'dark')
  const [chatProvider, setChatProvider] = useState<'omi' | 'gemini'>(
    () => getPreferences().chatProvider ?? 'omi'
  )
  const [geminiApiKey, setGeminiApiKey] = useState(() => getPreferences().geminiApiKey ?? '')
  const [geminiModel, setGeminiModel] = useState(
    () => getPreferences().geminiModel ?? 'gemini-2.5-flash'
  )
  const [showApiKey, setShowApiKey] = useState(false)

  useEffect(() => {
    void window.omi.getStartupSettings().then(setStartupEnabled)
  }, [])

  const changeTheme = (next: 'light' | 'dark'): void => {
    setTheme(next)
    setPreferences({ theme: next })
  }

  return (
    <div className="space-y-6">
      <SettingRow
        icon={Sun}
        title="Appearance"
        subtitle="Switch between Dark Mode and Light Mode."
        keywords="theme appearance dark light mode"
        control={
          <select
            value={theme}
            onChange={(e) => changeTheme(e.target.value as 'light' | 'dark')}
            className="rounded-md bg-white/10 px-2 py-1.5 text-sm text-white focus:outline-none"
          >
            <option value="dark" className="bg-neutral-900">
              Dark Mode (Default)
            </option>
            <option value="light" className="bg-neutral-900">
              Light Mode
            </option>
          </select>
        }
      />

      <SettingRow
        icon={MessagesSquare}
        title="Chat history"
        subtitle="By default, one ongoing conversation (shared with the floating bar) that persists across launches — scroll up in chat to load older messages. Or start a fresh conversation each launch."
        keywords="conversation thread floating bar history infinite"
        control={
          <select
            value={chatHistoryMode}
            onChange={(e) => {
              const v = e.target.value as 'per-launch' | 'infinite'
              setChatHistoryMode(v)
              setPreferences({ chatHistoryMode: v })
            }}
            className="rounded-md bg-white/10 px-2 py-1.5 text-sm text-white focus:outline-none"
          >
            <option value="infinite" className="bg-neutral-900">
              One ongoing conversation (default)
            </option>
            <option value="per-launch" className="bg-neutral-900">
              New conversation each launch
            </option>
          </select>
        }
      />

      <SettingRow
        icon={Sparkles}
        title="AI Chat Provider"
        subtitle="Choose whether to route your chat messages through Omi's default assistant or call Gemini directly."
        keywords="ai chat provider model omi gemini"
        control={
          <select
            value={chatProvider}
            onChange={(e) => {
              const v = e.target.value as 'omi' | 'gemini'
              setChatProvider(v)
              setPreferences({ chatProvider: v })
            }}
            className="rounded-md bg-white/10 px-2 py-1.5 text-sm text-white focus:outline-none"
          >
            <option value="omi" className="bg-neutral-900">
              Omi Assistant (Default)
            </option>
            <option value="gemini" className="bg-neutral-900">
              Gemini AI Chat
            </option>
          </select>
        }
      />

      {chatProvider === 'gemini' && (
        <>
          <SettingRow
            icon={Key}
            title="Gemini API Key"
            subtitle="Optional. Enter a custom Gemini API key from Google AI Studio to run directly on your own quota. If left blank, requests route through Omi's backend proxy."
            keywords="gemini api key google studio"
          >
            <div className="flex items-center gap-2">
              <input
                type={showApiKey ? 'text' : 'password'}
                value={geminiApiKey}
                onChange={(e) => {
                  const val = e.target.value.trim()
                  setGeminiApiKey(val)
                  setPreferences({ geminiApiKey: val || undefined })
                }}
                placeholder="Enter Gemini API Key..."
                className="flex-1 rounded-lg bg-white/10 px-3 py-2 text-sm text-text-secondary focus:outline-none"
              />
              <button
                onClick={() => setShowApiKey(!showApiKey)}
                className="rounded-xl border border-white/10 bg-white/5 p-2.5 text-text-secondary hover:text-text-primary hover:bg-white/10 transition-colors"
                title={showApiKey ? 'Hide Key' : 'Show Key'}
              >
                {showApiKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </SettingRow>

          <SettingRow
            icon={Cpu}
            title="Gemini Model"
            subtitle="Select which Gemini model to use for chat."
            keywords="gemini model model-selection flash pro"
            control={
              <select
                value={geminiModel}
                onChange={(e) => {
                  const v = e.target.value
                  setGeminiModel(v)
                  setPreferences({ geminiModel: v })
                }}
                className="rounded-md bg-white/10 px-2 py-1.5 text-sm text-white focus:outline-none"
              >
                <option value="gemini-2.5-flash" className="bg-neutral-900">
                  Gemini 2.5 Flash (Recommended)
                </option>
                <option value="gemini-2.5-pro" className="bg-neutral-900">
                  Gemini 2.5 Pro
                </option>
              </select>
            }
          />
        </>
      )}

      <SettingRow
        icon={Rocket}
        title="Run on Startup"
        subtitle="Automatically launch the application when you log in to Windows so screen capturing and recording stay active."
        keywords="startup launch login boot automatic"
        control={
          <input
            type="checkbox"
            checked={startupEnabled}
            onChange={async (e) => {
              const enabled = e.target.checked
              const nextVal = await window.omi.setStartupSettings(enabled)
              setStartupEnabled(nextVal)
            }}
            className="h-4 w-4 rounded border-gray-300 bg-white/10 text-primary-600 focus:ring-primary-500"
          />
        }
      />
    </div>
  )
}
