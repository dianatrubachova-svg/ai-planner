/**
 * Creates an event on the user's primary Google Calendar and returns the
 * created event id.
 */
export async function createCalendarEvent(
  accessToken: string,
  title: string,
  startTime: string,
  endTime: string
): Promise<string> {
  const res = await fetch(
    'https://www.googleapis.com/calendar/v3/calendars/primary/events',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary: title,
        start: { dateTime: startTime },
        end: { dateTime: endTime },
      }),
    }
  )

  if (!res.ok) {
    throw new Error(`Calendar event creation failed: ${res.status}`)
  }

  const data = await res.json()
  return data.id as string
}
