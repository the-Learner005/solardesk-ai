import { Loader2 } from 'lucide-react'
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router'
import { AppLayout } from '@/components/app-layout'
import { AuthLayout } from '@/components/auth-layout'
import { useAuth } from '@/lib/auth-context'
import { ChangePasswordPage } from '@/pages/change-password-page'
import { ConfirmEmailPage } from '@/pages/confirm-email-page'
import { DashboardPage } from '@/pages/dashboard-page'
import { ForgotPasswordPage } from '@/pages/forgot-password-page'
import { LoginPage } from '@/pages/login-page'
import { ResetPasswordPage } from '@/pages/reset-password-page'
import { SignupPage } from '@/pages/signup-page'
import { TeamPage } from '@/pages/team-page'
import { VerifyEmailPage } from '@/pages/verify-email-page'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<OnlyWhenLoggedOut />}>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          </Route>
        </Route>
        {/* Works signed in or out: the emailed link always wins. */}
        <Route element={<AuthLayout />}>
          <Route path="/confirm-email" element={<ConfirmEmailPage />} />
        </Route>
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route element={<OnlyWhenLoggedIn />}>
          <Route path="/change-password" element={<ChangePasswordPage />} />
          <Route element={<AppLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="/team" element={<TeamPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

function FullScreenLoader() {
  return (
    <div className="flex min-h-svh items-center justify-center" role="status" aria-label="Loading">
      <Loader2 className="size-6 animate-spin text-link" />
    </div>
  )
}

function OnlyWhenLoggedIn() {
  const { state } = useAuth()
  const location = useLocation()
  if (state.status === 'loading') return <FullScreenLoader />
  if (state.status === 'anonymous') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  // A temporary password set by an admin must be changed first.
  if (state.user.mustChangePassword && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />
  }
  return <Outlet />
}

function OnlyWhenLoggedOut() {
  const { state } = useAuth()
  if (state.status === 'loading') return <FullScreenLoader />
  if (state.status === 'authenticated') return <Navigate to="/" replace />
  return <Outlet />
}
