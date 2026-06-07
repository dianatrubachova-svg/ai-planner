import { requireSession } from '@/lib/auth/session'
import { getFreeSlots } from '@/lib/google-calendar/get-free-slots'
import { getGoogleAccessToken } from '@/lib/google-calendar/client'
import { NextResponse } from 'next/server'

export async function GET(request: Request) {
  const { session, error } = await requireSession()
  if (error) return error

  const accessToken = getGoogleAccessToken(session!.accessToken)
  if (!accessToken) return NextResponse.json({ error: 'No Google token' }, { status: 400 })

  const { searchParams } = new URL(request.url)
  const date = searchParams.get('date') ?? new Date().toISOString().split('T')[0]

  const slots = await getFreeSlots(accessToken, date)
  return NextResponse.json({ slots })
}
