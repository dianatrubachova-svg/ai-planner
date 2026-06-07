export interface TimeSlot {
  start: string
  end: string
}

const DAY_START_HOUR = 9
const DAY_END_HOUR = 18

/**
 * Returns free time slots for the given date by querying the Google Calendar
 * freebusy API and subtracting busy intervals from the working window
 * (09:00–18:00 UTC).
 */
export async function getFreeSlots(accessToken: string, date: string): Promise<TimeSlot[]> {
  const dayStart = new Date(`${date}T${String(DAY_START_HOUR).padStart(2, '0')}:00:00Z`)
  const dayEnd = new Date(`${date}T${String(DAY_END_HOUR).padStart(2, '0')}:00:00Z`)

  const res = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      timeMin: dayStart.toISOString(),
      timeMax: dayEnd.toISOString(),
      items: [{ id: 'primary' }],
    }),
  })

  if (!res.ok) {
    throw new Error(`freeBusy request failed: ${res.status}`)
  }

  const data = await res.json()
  const busy: TimeSlot[] = data?.calendars?.primary?.busy ?? []

  // Sort busy intervals and subtract them from the working window.
  const sorted = [...busy]
    .map((b) => ({ start: new Date(b.start), end: new Date(b.end) }))
    .sort((a, b) => a.start.getTime() - b.start.getTime())

  const free: TimeSlot[] = []
  let cursor = dayStart

  for (const interval of sorted) {
    const bStart = interval.start < dayStart ? dayStart : interval.start
    const bEnd = interval.end > dayEnd ? dayEnd : interval.end
    if (bStart > cursor) {
      free.push({ start: cursor.toISOString(), end: bStart.toISOString() })
    }
    if (bEnd > cursor) cursor = bEnd
  }

  if (cursor < dayEnd) {
    free.push({ start: cursor.toISOString(), end: dayEnd.toISOString() })
  }

  return free
}
