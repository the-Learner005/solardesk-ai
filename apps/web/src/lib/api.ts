// Talks to the NestJS API. In development Vite forwards /api to localhost:3000.

export type MemberRole = 'SUPER_ADMIN' | 'ADMIN' | 'MEMBER' | 'CLIENT'

export interface User {
  id: string
  name: string
  email: string
  mustChangePassword: boolean
}

export interface OrganizationSummary {
  id: string
  name: string
  role: MemberRole
}

export interface Session {
  accessToken: string
  user: User
  organizations: OrganizationSummary[]
}

export interface Member {
  id: string
  role: MemberRole
  status: 'ACTIVE' | 'DISABLED'
  createdAt: string
  user: { id: string; name: string; email: string }
}

export class ApiError extends Error {
  readonly status: number
  /** A machine-readable reason from the API, e.g. 'EMAIL_NOT_VERIFIED'. */
  readonly code: string | undefined

  constructor(status: number, message: string, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

// "Keep me signed in" keeps the token in localStorage (survives closing the
// browser); otherwise sessionStorage (cleared when the tab closes).
const TOKEN_KEY = 'solardesk.token'

export const tokenStore = {
  get(): string | null {
    return localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY)
  },
  set(token: string, remember: boolean) {
    this.clear()
    ;(remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token)
  },
  /** Replaces the token wherever it is stored now. */
  replace(token: string) {
    this.set(token, localStorage.getItem(TOKEN_KEY) !== null)
  },
  clear() {
    localStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(TOKEN_KEY)
  },
}

let onUnauthorized: (() => void) | undefined

/** Called when a request with a token gets 401 (expired or logged out elsewhere). */
export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

export async function api<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown } = {},
): Promise<T> {
  const token = tokenStore.get()
  const headers: Record<string, string> = {}
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Check your connection and try again.')
  }

  const data: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 401 && token) onUnauthorized?.()
    const code = (data as { error?: unknown } | null)?.error
    throw new ApiError(
      response.status,
      errorMessage(response.status, data),
      typeof code === 'string' ? code : undefined,
    )
  }
  return data as T
}

function errorMessage(status: number, data: unknown): string {
  if (status === 429) return 'Too many attempts. Please wait a minute and try again.'
  const message = (data as { message?: unknown } | null)?.message
  if (Array.isArray(message)) return capitalize(message.join('. '))
  if (typeof message === 'string') return message
  return 'Something went wrong. Please try again.'
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export const ROLE_LABELS: Record<MemberRole, string> = {
  SUPER_ADMIN: 'Super admin',
  ADMIN: 'Admin',
  MEMBER: 'Member',
  CLIENT: 'Client',
}
