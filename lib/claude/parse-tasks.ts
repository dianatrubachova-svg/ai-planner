import Anthropic from '@anthropic-ai/sdk'
import type { CalibrationByType } from '@/lib/supabase/types'

let _client: Anthropic | undefined
function getClient(): Anthropic {
  if (!_client) _client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  return _client
}

export interface ParsedTask {
  title: string
  type: 'call' | 'focus' | 'operational' | 'quick'
  estimated_minutes: number
  energy_level: 'high' | 'medium' | 'low'
  priority: 'must' | 'nice'
  deadline: string | null
  entities: string[]
  linked_titles: string[]
}

const SYSTEM_PROMPT = `You are a task parser. Extract structured tasks from unstructured text (Ukrainian, Russian, or English).

Return a JSON array of tasks. Each task must have:
- title: string (clear, actionable, in the same language as input)
- type: "call" | "focus" | "operational" | "quick"
  call = phone/video calls, meetings
  focus = deep work requiring concentration (writing, coding, designing, preparing presentations)
  operational = admin, logistics, booking, sending emails
  quick = under 10 minutes, simple single action
- estimated_minutes: integer (realistic estimate × calibration coefficient for that type)
- energy_level: "high" | "medium" | "low"
  high = requires fresh mind, creativity, complex thinking
  medium = moderate concentration
  low = routine, mechanical, can be done when tired
- priority: "must" | "nice"
  must = has a deadline or blocks something else
  nice = good to do but not urgent
- deadline: ISO date "YYYY-MM-DD" or null
- entities: string[] (people names and project names mentioned)
- linked_titles: string[] (titles of OTHER tasks in this list that are related)

Return ONLY a valid JSON array. No markdown fences, no explanation.`

export async function parseBrainDump(
  text: string,
  calibration: CalibrationByType
): Promise<ParsedTask[]> {
  if (!text.trim()) return []

  const calibrationNote = `Calibration coefficients (multiply base estimates by these):
call=${calibration.call.toFixed(2)}, focus=${calibration.focus.toFixed(2)}, operational=${calibration.operational.toFixed(2)}, quick=${calibration.quick.toFixed(2)}`

  const response = await getClient().messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2000,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: `${calibrationNote}\n\nText to parse:\n${text}` }],
  })

  const raw = response.content[0].type === 'text' ? response.content[0].text : '[]'
  try {
    return JSON.parse(raw) as ParsedTask[]
  } catch {
    return []
  }
}
