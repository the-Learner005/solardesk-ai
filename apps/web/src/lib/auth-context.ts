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
  login: (email: string, password: string, remember: boolean) => Promise<void>
  signup: (input: {
    organizationName: string
    name: string
    email: string
    password: string
  }) => Promise<void>
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>
  createOrganization: (name: string) => Promise<void>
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
