import { requireSession } from '@/lib/auth/session'
import { proposeSchedule } from '@/lib/claude/schedule'
import { getFreeSlots } from '@/lib/google-calendar/get-free-slots'
import { getCalibration, getGoogleAccessToken } from '@/lib/google-calendar/client'
import { sql } from '@/lib/db/client'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const { session, error } = await requireSession()
  if (error) return error

  const { date } = await request.json()
  const targetDate = date ?? new Date().toISOString().split('T')[0]

  const { rows: tasks } = await sql`
    SELECT * FROM tasks
    WHERE user_id = ${session!.user.id} AND status = 'scheduled' AND scheduled_for = ${targetDate}::date
  `
  if (!tasks.length) return NextResponse.json({ assignments: [] })

  const accessToken = getGoogleAccessToken(session!.accessToken)
  const fallbackSlots = [{ start: `${targetDate}T09:00:00Z`, end: `${targetDate}T18:00:00Z` }]

  const [freeSlots, calibration] = await Promise.all([
    accessToken ? getFreeSlots(accessToken, targetDate).catch(() => fallbackSlots) : Promise.resolve(fallbackSlots),
    getCalibration(session!.user.id),
  ])

  const assignments = await proposeSchedule(tasks as never, freeSlots, calibration)
  return NextResponse.json({ assignments })
}
