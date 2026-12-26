import { createContext, useContext } from 'react'
import type { OrganizationSummary, User } from './api'

export type AuthState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'authenticated'; user: User; organizations: OrganizationSummary[] }

export interface AuthContextValue {
  state: AuthState
  /** The company the user is working in now (the first one by default). */
  activeOrganization: OrganizationSummary | undefined
  selectOrganization: (organizationId: string) => void
  /** Loads the user and company names again, e.g. after a rename. */
  refreshSession: () => Promise<void>
  login: (email: string, password: string, remember: boolean) => Promise<void>
  /** Creates the account (still locked) and emails a link and a 6-digit code. */
  signup: (input: {
    organizationName: string
    city: string
    address: string
    name: string
    email: string
    password: string
  }) => Promise<{ email: string }>
  /** Enters the emailed code: unlocks the account and logs in. */
  verifyEmail: (email: string, code: string) => Promise<void>
  /** Confirms the email from the emailed link, with the password, and logs in. */
  verifyEmailLink: (token: string, password: string) => Promise<void>
  resendCode: (email: string) => Promise<void>
  /** Emails a reset link if the email has an account. */
  forgotPassword: (email: string) => Promise<void>
  /** Sets a new password from a reset link and logs in. */
  resetPassword: (token: string, newPassword: string) => Promise<void>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}

/** For screens that are only shown when logged in. */
export function useSession() {
  const auth = useAuth()
  if (auth.state.status !== 'authenticated') {
    throw new Error('useSession used outside a logged-in screen')
  }
  return { ...auth, user: auth.state.user, organizations: auth.state.organizations }
}
