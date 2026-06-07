import { requireSession } from '@/lib/auth/session'
import { sql } from '@/lib/db/client'
import { ensureTables } from '@/lib/db/migrate'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { session, error } = await requireSession()
  if (error) return error

  await ensureTables()

  const { searchParams } = new URL(request.url)
  const status = searchParams.get('status')
  const date = searchParams.get('date')

  let rows
  if (status && date) {
    const result = await sql`SELECT * FROM tasks WHERE user_id = ${session!.user.id} AND status = ${status} AND scheduled_for = ${date}::date ORDER BY created_at DESC`
    rows = result.rows
  } else if (status) {
    const result = await sql`SELECT * FROM tasks WHERE user_id = ${session!.user.id} AND status = ${status} ORDER BY created_at DESC`
    rows = result.rows
  } else {
    const result = await sql`SELECT * FROM tasks WHERE user_id = ${session!.user.id} ORDER BY created_at DESC`
    rows = result.rows
  }

  return NextResponse.json({ tasks: rows })
}

export async function POST(request: Request) {
  const { session, error } = await requireSession()
  if (error) return error

  await ensureTables()

  const body = await request.json()
  const { rows } = await sql`
    INSERT INTO tasks (user_id, title, type, estimated_minutes, energy_level, priority, deadline, entities, linked_task_ids)
    VALUES (
      ${session!.user.id},
      ${body.title},
      ${body.type},
      ${body.estimated_minutes},
      ${body.energy_level},
      ${body.priority},
      ${body.deadline ?? null},
      ${body.entities ?? []},
      ${body.linked_task_ids ?? []}
    )
    RETURNING *
  `
  return NextResponse.json({ task: rows[0] }, { status: 201 })
}
