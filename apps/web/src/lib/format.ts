import { locale, t } from '@/i18n'

/** "Anosh Khan" -> "AK" for avatar circles. */
export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function greeting(date: Date): string {
  const hour = date.getHours()
  if (hour < 12) return t('dashboard.morning')
  if (hour < 17) return t('dashboard.afternoon')
  return t('dashboard.evening')
}

const DAY = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

/** A calendar day: "2026-12-21" -> "21 Dec 2026", the same in every time zone. */
export function formatDay(day: string): string {
  return DAY.format(new Date(day))
}

/** A moment, like a creation time, as a day on this device. */
export function formatDate(moment: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(moment))
}

/** "+923001234567" -> "0300 1234567"; other countries stay as they are. */
export function formatPhone(phone: string): string {
  const mobile = /^\+92(3\d{2})(\d{7})$/.exec(phone)
  if (mobile) return `0${mobile[1]} ${mobile[2]}`
  return phone.replace(/^\+92/, '0')
}

/** "21 Dec 2026 by Anosh" for records that remember who added them. */
export function addedLine(record: { createdAt: string; createdBy: { user: { name: string } } | null }): string {
  const date = formatDate(record.createdAt)
  return record.createdBy ? t('common.addedBy', { date, name: record.createdBy.user.name }) : date
}
