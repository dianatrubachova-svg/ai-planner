import { requireSession } from '@/lib/auth/session'
import { sql } from '@/lib/db/client'
import { NextResponse } from 'next/server'

const FEEDBACK_MULTIPLIER = { less: 0.7, same: 1.0, more: 1.4 }

export async function POST(request: Request) {
  const { session, error } = await requireSession()
  if (error) return error

  const { task_id, feedback } = await request.json()
  const { rows } = await sql`SELECT type, estimated_minutes FROM tasks WHERE id = ${task_id} AND user_id = ${session!.user.id}`
  if (!rows.length) return NextResponse.json({ error: 'Not found' }, { status: 404 })

  const task = rows[0]
  const multiplier = FEEDBACK_MULTIPLIER[feedback as keyof typeof FEEDBACK_MULTIPLIER] ?? 1
  const actual_minutes = Math.round(task.estimated_minutes * multiplier)

  await sql`INSERT INTO time_logs (user_id, task_type, estimated_minutes, actual_minutes) VALUES (${session!.user.id}, ${task.type}, ${task.estimated_minutes}, ${actual_minutes})`
  return NextResponse.json({ ok: true })
}
