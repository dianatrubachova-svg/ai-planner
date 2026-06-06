import { createClient } from '@/lib/supabase/server'
import { parseBrainDump } from '@/lib/claude/parse-tasks'
import { getCalibration } from '@/lib/google-calendar/client'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { text } = await request.json()
  if (!text?.trim()) return NextResponse.json({ tasks: [] })

  const calibration = await getCalibration(supabase, user.id)
  let tasks
  try {
    tasks = await parseBrainDump(text, calibration)
  } catch {
    return NextResponse.json({ error: 'Failed to parse tasks' }, { status: 502 })
  }
  const { error: insertError } = await supabase.from('brain_dumps').insert({ user_id: user.id, raw_text: text })
  if (insertError) console.error('brain_dumps insert failed:', insertError.message)
  return NextResponse.json({ tasks })
}
