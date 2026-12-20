// Quick checks before sending a form, for friendly messages. The API checks
// everything again; it never trusts the browser.

const EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/

export function emailProblem(email: string): string | null {
  const value = email.trim()
  if (!value) return 'Enter your email.'
  if (!EMAIL.test(value)) return 'This email does not look right. Example: anosh@company.com'
  return null
}

export function newPasswordProblem(password: string, confirm: string): string | null {
  if (password.length < 8) return 'Password must be at least 8 characters.'
  if (password !== confirm) return 'The two passwords do not match.'
  return null
}

/** City and address of a company. */
export function locationProblem(city: string, address: string): string | null {
  if (city.trim().length < 2) return 'Enter the city of your company.'
  if (address.trim().length < 5) return 'Enter the full address of your company.'
  return null
}
