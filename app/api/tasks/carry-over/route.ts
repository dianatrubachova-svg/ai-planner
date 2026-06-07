import { requireSession } from '@/lib/auth/session'
import { sql } from '@/lib/db/client'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const { session, error } = await requireSession()
  if (error) return error
  const { date } = await request.json()
  await sql`
    UPDATE tasks SET status = 'carry_over'
    WHERE user_id = ${session!.user.id} AND status = 'scheduled' AND scheduled_for = ${date}::date
  `
  return NextResponse.json({ ok: true })
}
