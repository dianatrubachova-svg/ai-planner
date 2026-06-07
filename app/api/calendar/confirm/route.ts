import { requireSession } from '@/lib/auth/session'
import { createCalendarEvent } from '@/lib/google-calendar/create-event'
import { getGoogleAccessToken } from '@/lib/google-calendar/client'
import { sql } from '@/lib/db/client'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const { session, error } = await requireSession()
  if (error) return error

  const accessToken = getGoogleAccessToken(session!.accessToken)
  if (!accessToken) return NextResponse.json({ error: 'No Google token' }, { status: 400 })

  const { task_id, title, start_time, end_time } = await request.json()
  const eventId = await createCalendarEvent(accessToken, title, start_time, end_time)
  await sql`UPDATE tasks SET calendar_event_id = ${eventId} WHERE id = ${task_id} AND user_id = ${session!.user.id}`
  return NextResponse.json({ event_id: eventId })
}
