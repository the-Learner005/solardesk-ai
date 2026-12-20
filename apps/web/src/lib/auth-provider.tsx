import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  api,
  setUnauthorizedHandler,
  tokenStore,
  type OrganizationSummary,
  type Session,
  type User,
} from './api'
import { AuthContext, type AuthContextValue, type AuthState } from './auth-context'

const ACTIVE_ORG_KEY = 'solardesk.activeOrganization'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() =>
    tokenStore.get() ? { status: 'loading' } : { status: 'anonymous' },
  )
  const [activeOrgId, setActiveOrgId] = useState(() => localStorage.getItem(ACTIVE_ORG_KEY))

  const logout = useCallback(() => {
    tokenStore.clear()
    setState({ status: 'anonymous' })
  }, [])

  const applySession = useCallback((session: Session, remember?: boolean) => {
    if (remember === undefined) tokenStore.replace(session.accessToken)
    else tokenStore.set(session.accessToken, remember)
    setState({
      status: 'authenticated',
      user: session.user,
      organizations: session.organizations,
    })
  }, [])

  const refresh = useCallback(async () => {
    const me = await api<{ user: User; organizations: OrganizationSummary[] }>('/auth/me')
    setState({ status: 'authenticated', user: me.user, organizations: me.organizations })
  }, [])

  // On page load: if there is a saved token, check it and load the user.
  useEffect(() => {
    setUnauthorizedHandler(logout)
    if (tokenStore.get()) refresh().catch(logout)
  }, [logout, refresh])

  const organizations = state.status === 'authenticated' ? state.organizations : []
  const activeOrganization =
    organizations.find((org) => org.id === activeOrgId) ?? organizations[0]

  const selectOrganization = useCallback((organizationId: string) => {
    localStorage.setItem(ACTIVE_ORG_KEY, organizationId)
    setActiveOrgId(organizationId)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      activeOrganization,
      selectOrganization,
      logout,
      async login(email, password, remember) {
        applySession(await api<Session>('/auth/login', { body: { email, password } }), remember)
      },
      async signup(input) {
        return api<{ email: string }>('/auth/signup', { body: input })
      },
      async verifyEmail(email, code) {
        applySession(await api<Session>('/auth/verify-email', { body: { email, code } }), true)
      },
      async verifyEmailLink(token, password) {
        applySession(
          await api<Session>('/auth/verify-email-link', { body: { token, password } }),
          true,
        )
      },
      async resendCode(email) {
        await api('/auth/resend-code', { body: { email } })
      },
      async forgotPassword(email) {
        await api('/auth/forgot-password', { body: { email } })
      },
      async resetPassword(token, newPassword) {
        applySession(
          await api<Session>('/auth/reset-password', { body: { token, newPassword } }),
          true,
        )
      },
      async changePassword(currentPassword, newPassword) {
        applySession(
          await api<Session>('/auth/change-password', {
            body: { currentPassword, newPassword },
          }),
        )
      },
      async createOrganization(name) {
        const created = await api<OrganizationSummary>('/organizations', { body: { name } })
        await refresh()
        selectOrganization(created.id)
      },
    }),
    [state, activeOrganization, selectOrganization, logout, applySession, refresh],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
