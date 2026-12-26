// Quick checks before sending a form, for friendly messages. The API checks
// everything again; it never trusts the browser.

import { appConfig } from '@/config/app-config'
import { t } from '@/i18n'

const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/

export function emailProblem(email: string): string | null {
  const value = email.trim()
  if (!value) return t('validation.emailMissing')
  if (!EMAIL.test(value)) return t('validation.emailInvalid')
  return null
}

export function newPasswordProblem(password: string, confirm: string): string | null {
  if (password.length < appConfig.auth.passwordMin) return t('validation.passwordShort', { min: appConfig.auth.passwordMin })
  if (password !== confirm) return t('validation.passwordMismatch')
  return null
}

/** City and address of a company. */
export function locationProblem(city: string, address: string): string | null {
  if (city.trim().length < 2) return t('validation.city')
  if (address.trim().length < 5) return t('validation.address')
  return null
}
