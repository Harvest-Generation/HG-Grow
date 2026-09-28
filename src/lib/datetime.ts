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
