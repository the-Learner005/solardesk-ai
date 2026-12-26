// Talks to the NestJS API. In development Vite forwards /api to localhost:3000.

import { t, type MessageKey } from '@/i18n'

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
  options: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown } = {},
): Promise<T> {
  const response = await send(path, options)
  const data: unknown = await response.json().catch(() => null)
  if (!response.ok) throw failure(response, data)
  return data as T
}

/** A file from the API (a PDF, an image) instead of JSON. */
export async function apiFile(path: string): Promise<Blob> {
  const response = await send(path, {})
  if (!response.ok) throw failure(response, await response.json().catch(() => null))
  return response.blob()
}

/** The request itself. A FormData body (file upload) is sent as it is, not as JSON. */
async function send(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: unknown },
): Promise<Response> {
  const token = tokenStore.get()
  const headers: Record<string, string> = {}
  const isForm = options.body instanceof FormData
  if (options.body !== undefined && !isForm) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  try {
    return await fetch(`/api${path}`, {
      method: options.method ?? (options.body === undefined ? 'GET' : 'POST'),
      headers,
      body: options.body === undefined ? undefined : isForm ? (options.body as FormData) : JSON.stringify(options.body),
    })
  } catch {
    throw new ApiError(0, t('errors.offline'))
  }
}

function failure(response: Response, data: unknown): ApiError {
  if (response.status === 401 && tokenStore.get()) onUnauthorized?.()
  const code = (data as { error?: unknown } | null)?.error
  return new ApiError(response.status, errorMessage(response.status, data), typeof code === 'string' ? code : undefined)
}

function errorMessage(status: number, data: unknown): string {
  if (status === 429) return t('errors.tooMany')
  const message = (data as { message?: unknown } | null)?.message
  if (Array.isArray(message)) return capitalize(message.join('. '))
  if (typeof message === 'string') return message
  return t('errors.unknown')
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

const ROLES: MemberRole[] = ['SUPER_ADMIN', 'ADMIN', 'MEMBER', 'CLIENT']

export const ROLE_LABELS = Object.fromEntries(
  ROLES.map((role) => [role, t(`roles.${role}` satisfies MessageKey)]),
) as Record<MemberRole, string>
