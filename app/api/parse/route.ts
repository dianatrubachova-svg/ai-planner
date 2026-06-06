import Anthropic from '@anthropic-ai/sdk'
import { NextResponse } from 'next/server'

const SYSTEM_PROMPT = `You are a task parser. Extract structured tasks from unstructured text (Ukrainian, Russian, or English).

Return a JSON array of tasks. Each task must have:
- title: string (clear, actionable, in the same language as input)
- type: "call" | "focus" | "operational" | "quick"
  call = phone/video calls, meetings
  focus = deep work requiring concentration
  operational = admin, logistics, booking, emails
  quick = under 10 minutes, simple action
- estimated_minutes: integer
- energy_level: "high" | "medium" | "low"
- priority: "must" | "nice"
- deadline: ISO date "YYYY-MM-DD" or null
- entities: string[] (people and project names)

Return ONLY a valid JSON array. No markdown, no explanation.`

export async function POST(request: Request) {
  const { text } = await request.json()
  if (!text?.trim()) return NextResponse.json({ tasks: [] })

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

  try {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2000,
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: text }],
    })

    const raw = response.content[0].type === 'text' ? response.content[0].text : '[]'
    try {
      const tasks = JSON.parse(raw)
      return NextResponse.json({ tasks })
    } catch {
      return NextResponse.json({ tasks: [] })
    }
  } catch {
    return NextResponse.json({ error: 'Failed to parse tasks' }, { status: 502 })
  }
}
