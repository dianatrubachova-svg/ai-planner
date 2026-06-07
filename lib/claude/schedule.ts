import Anthropic from '@anthropic-ai/sdk'
import type { CalibrationByType, Task } from '@/lib/supabase/types'
import type { TimeSlot } from '@/lib/google-calendar/get-free-slots'

let _client: Anthropic | undefined
function getClient(): Anthropic {
  if (!_client) _client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  return _client
}

export interface ScheduleAssignment {
  task_id: string
  start_time: string
  end_time: string
}

const SYSTEM_PROMPT = `You are a day scheduler. Given a list of tasks and the available free time slots in a person's calendar, assign each task a concrete start and end time inside the free slots.

Rules:
- Schedule high-energy tasks earlier in the day when possible.
- "must" priority tasks come before "nice" ones.
- Do not overlap tasks; each task occupies a contiguous block equal to its estimated_minutes.
- Only place tasks inside the provided free slots. If a task does not fit, omit it.
- Keep times within the free slots exactly (ISO 8601, same timezone as the slots).

Return ONLY a valid JSON array of objects with this shape:
[{ "task_id": string, "start_time": ISO8601, "end_time": ISO8601 }]
No markdown, no explanation.`

export async function proposeSchedule(
  tasks: Task[],
  freeSlots: TimeSlot[],
  calibration: CalibrationByType
): Promise<ScheduleAssignment[]> {
  if (!tasks.length || !freeSlots.length) return []

  const payload = {
    free_slots: freeSlots,
    calibration,
    tasks: tasks.map((t) => ({
      id: t.id,
      title: t.title,
      type: t.type,
      estimated_minutes: t.estimated_minutes,
      energy_level: t.energy_level,
      priority: t.priority,
    })),
  }

  try {
    const response = await getClient().messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2000,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: JSON.stringify(payload) }],
    })

    const raw = response.content[0].type === 'text' ? response.content[0].text : '[]'
    return JSON.parse(raw) as ScheduleAssignment[]
  } catch {
    return []
  }
}
