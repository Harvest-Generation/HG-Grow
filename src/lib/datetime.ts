// One application time zone for display and reporting, so server-rendered and
// client-rendered times agree (servers such as Vercel run in UTC).
// Set NEXT_PUBLIC_APP_TIME_ZONE to the organization's IANA zone, e.g. Asia/Kuala_Lumpur.
function resolveTimeZone(value: string | undefined) {
  if (!value) return 'UTC'
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return value
  } catch {
    return 'UTC'
  }
}

export const APP_TIME_ZONE = resolveTimeZone(process.env.NEXT_PUBLIC_APP_TIME_ZONE)

type Pattern = 'd MMM yyyy' | 'd MMM yyyy, HH:mm' | 'd MMM, HH:mm' | 'EEE d MMM yyyy, HH:mm' | 'EEE d MMM, HH:mm' | 'HH:mm' | 'MMM d'

/** date-fns-style patterns rendered in APP_TIME_ZONE (only the patterns the app uses). */
export function formatInAppZone(value: string | number | Date, pattern: Pattern, timeZone = APP_TIME_ZONE) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(value)).map(part => [part.type, part.value]))
  const time = `${parts.hour}:${parts.minute}`
  switch (pattern) {
    case 'd MMM yyyy': return `${parts.day} ${parts.month} ${parts.year}`
    case 'd MMM yyyy, HH:mm': return `${parts.day} ${parts.month} ${parts.year}, ${time}`
    case 'd MMM, HH:mm': return `${parts.day} ${parts.month}, ${time}`
    case 'EEE d MMM yyyy, HH:mm': return `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}, ${time}`
    case 'EEE d MMM, HH:mm': return `${parts.weekday} ${parts.day} ${parts.month}, ${time}`
    case 'HH:mm': return time
    case 'MMM d': return `${parts.month} ${parts.day}`
  }
}

/** Calendar date in the organization's time zone, suitable for a date input. */
export function appDate(value: string | Date, timeZone = APP_TIME_ZONE) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date(value)).map(part => [part.type, part.value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}

/** Midnight in an IANA zone, independent of the browser/server's local zone. */
export function dateStart(date: string, timeZone = APP_TIME_ZONE) {
  const wall = Date.parse(`${date}T00:00:00Z`)
  let instant = wall
  for (let i = 0; i < 4; i++) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(instant)).map(part => [part.type, part.value]))
    const represented = Date.parse(`${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}Z`)
    const adjustment = wall - represented
    if (!adjustment) break
    instant += adjustment
  }
  return new Date(instant).toISOString()
}

export function sessionDateBounds(startDate: string, endDate: string, timeZone = APP_TIME_ZONE) {
  const next = new Date(`${endDate}T00:00:00Z`)
  next.setUTCDate(next.getUTCDate() + 1)
  return {
    startsAt: dateStart(startDate, timeZone),
    endsAt: new Date(Date.parse(dateStart(next.toISOString().slice(0, 10), timeZone)) - 1).toISOString(),
  }
}
