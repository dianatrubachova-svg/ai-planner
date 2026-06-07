import { requireSession } from '@/lib/auth/session'
import { sql } from '@/lib/db/client'
import { NextResponse } from 'next/server'

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireSession()
  if (error) return error
  const { id } = await params
  const body = await request.json()

  const allowed = ['title','type','estimated_minutes','energy_level','priority','deadline',
    'status','scheduled_for','calendar_event_id','actual_minutes','time_feedback',
    'linked_task_ids','entities']

  const updates: string[] = []
  const values: unknown[] = []
  let i = 1
  for (const key of allowed) {
    if (key in body) {
      updates.push(`${key} = $${i}`)
      values.push(body[key])
      i++
    }
  }
  if (!updates.length) return NextResponse.json({ error: 'No fields to update' }, { status: 400 })

  values.push(id, session!.user.id)
  const query = `UPDATE tasks SET ${updates.join(', ')} WHERE id = $${i} AND user_id = $${i + 1} RETURNING *`

  const { rows } = await sql.query(query, values)
  if (!rows.length) return NextResponse.json({ error: 'Not found' }, { status: 404 })
  return NextResponse.json({ task: rows[0] })
}

export async function DELETE(
  _: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { session, error } = await requireSession()
  if (error) return error
  const { id } = await params
  await sql`DELETE FROM tasks WHERE id = ${id} AND user_id = ${session!.user.id}`
  return new NextResponse(null, { status: 204 })
}
