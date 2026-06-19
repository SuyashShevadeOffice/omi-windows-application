import { auth } from './firebase'

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } }

export type GeminiContent = {
  role: 'user' | 'model'
  parts: GeminiPart[]
}

export type GenerateArgs = {
  model: string
  parts?: GeminiPart[]
  contents?: GeminiContent[]
  systemPrompt?: string
  responseSchema?: Record<string, unknown>
  thinkingBudget?: number
}

const DEFAULT_MODEL = (import.meta.env.VITE_GEMINI_MODEL as string) || 'gemini-2.5-flash'
const MAX_RETRIES = 2

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms))
}

/**
 * Generate text from Gemini. If customApiKey is provided, it calls Gemini directly.
 * Otherwise, it goes via Omi's desktop-backend proxy.
 */
export async function generate(args: GenerateArgs, customApiKey?: string): Promise<string> {
  const model = args.model || DEFAULT_MODEL

  let url: string
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }

  if (customApiKey) {
    url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${customApiKey}`
  } else {
    const base = import.meta.env.VITE_OMI_DESKTOP_API_BASE as string
    url = `${base}/v1/proxy/gemini/models/${model}:generateContent`
    const token = (await auth.currentUser?.getIdToken()) ?? ''
    headers['Authorization'] = `Bearer ${token}`
  }

  const contents = args.contents ?? [{ role: 'user', parts: args.parts ?? [] }]
  const body: Record<string, unknown> = {
    contents
  }
  if (args.systemPrompt) {
    body.systemInstruction = { parts: [{ text: args.systemPrompt }] }
  }
  const genConfig: Record<string, unknown> = {}
  if (args.responseSchema) {
    genConfig.responseMimeType = 'application/json'
    genConfig.responseSchema = args.responseSchema
  }
  if (typeof args.thinkingBudget === 'number') {
    genConfig.thinkingConfig = { thinkingBudget: args.thinkingBudget }
  }
  if (Object.keys(genConfig).length) body.generationConfig = genConfig

  let lastError = ''
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 20000) // 20s timeout

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: controller.signal
      })
      clearTimeout(timeoutId)

      if (res.ok) {
        const json = (await res.json().catch(() => null)) as {
          candidates?: {
            content?: { parts?: { text?: string }[] }
            finishReason?: string
          }[]
          promptFeedback?: {
            blockReason?: string
          }
        } | null

        if (!json) {
          throw new Error('Received invalid JSON response from Gemini API')
        }

        if (json.promptFeedback?.blockReason) {
          throw new Error(`Request blocked by safety policy: ${json.promptFeedback.blockReason}`)
        }

        const candidate = json.candidates?.[0]
        if (candidate) {
          if (candidate.finishReason && candidate.finishReason !== 'STOP') {
            throw new Error(`Gemini finished with abnormal status: ${candidate.finishReason}`)
          }
          const text = candidate.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
          return text.trim()
        }

        throw new Error('Gemini API returned empty response (no candidates)')
      }

      if (res.status === 429 || res.status === 503) {
        lastError = `status ${res.status}`
        await sleep(400 * (attempt + 1))
        continue
      }

      const errText = await res.text().catch(() => '')
      throw new Error(
        `Gemini API request failed (status ${res.status}): ${errText || 'Unknown error'}`
      )
    } catch (e) {
      clearTimeout(timeoutId)
      const err = e as Error

      // If it is an abort or safety error or key error, don't retry, just throw immediately
      if (err.name === 'AbortError') {
        throw new Error('Gemini API request timed out (20s)')
      }

      if (
        err.message &&
        (err.message.includes('safety') ||
          err.message.includes('status 400') ||
          err.message.includes('invalid-api-key') ||
          err.message.includes('API_KEY_INVALID'))
      ) {
        throw err
      }

      if (attempt === MAX_RETRIES) {
        throw err
      }

      lastError = err.message
      await sleep(400 * (attempt + 1))
    }
  }
  throw new Error(`Gemini API request failed after retries (${lastError})`)
}
