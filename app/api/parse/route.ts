import { requireSession } from '@/lib/auth/session'
import { parseBrainDump } from '@/lib/claude/parse-tasks'
import { getCalibration } from '@/lib/google-calendar/client'
import { sql } from '@/lib/db/client'
import { ensureTables } from '@/lib/db/migrate'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const { session, error } = await requireSession()
  if (error) return error

  const { text } = await request.json()
  if (!text?.trim()) return NextResponse.json({ tasks: [] })

  await ensureTables()

  const calibration = await getCalibration(session!.user.id)
  let tasks
  try {
    tasks = await parseBrainDump(text, calibration)
  } catch {
    return NextResponse.json({ error: 'Failed to parse tasks' }, { status: 502 })
  }

  try {
    await sql`INSERT INTO brain_dumps (user_id, raw_text) VALUES (${session!.user.id}, ${text})`
  } catch (e) {
    console.error('brain_dumps insert failed:', e)
  }

  return NextResponse.json({ tasks })
}
