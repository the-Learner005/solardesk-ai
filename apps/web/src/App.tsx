import { Loader2 } from 'lucide-react'
import {
  createBrowserRouter,
  createRoutesFromElements,
  Navigate,
  Outlet,
  Route,
  RouterProvider,
  useLocation,
} from 'react-router'
import { AppLayout } from '@/components/app-layout'
import { AuthLayout } from '@/components/auth-layout'
import { AssistantPage } from '@/pages/assistant-page'
import { useAuth } from '@/lib/auth-context'
import { ChangePasswordPage } from '@/pages/change-password-page'
import { ConfirmEmailPage } from '@/pages/confirm-email-page'
import { DashboardPage } from '@/pages/dashboard-page'
import { ForgotPasswordPage } from '@/pages/forgot-password-page'
import { LoginPage } from '@/pages/login-page'
import { ResetPasswordPage } from '@/pages/reset-password-page'
import { SignupPage } from '@/pages/signup-page'
import { TeamPage } from '@/pages/team-page'
import { ClientPage } from '@/pages/client-page'
import { ClientsPage } from '@/pages/clients-page'
import { CompanyPage } from '@/pages/company-page'
import { ProductsPage } from '@/pages/products-page'
import { ProjectPage } from '@/pages/project-page'
import { ProjectsPage } from '@/pages/projects-page'
import { EditQuotationPage, NewQuotationPage } from '@/pages/quotation-editor-page'
import { QuotationPage } from '@/pages/quotation-page'
import { QuotationsPage } from '@/pages/quotations-page'
import { appConfig } from '@/config/app-config'
import { t } from '@/i18n'
import { useCompany } from '@/lib/sales'
import { VerifyEmailPage } from '@/pages/verify-email-page'

// A "data router": needed so a page with unsaved changes can stop the user
// from leaving (useBlocker, see components/leave-guard.tsx).
const router = createBrowserRouter(
  createRoutesFromElements(
    <>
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
          {appConfig.features.team ? <Route path="/team" element={<TeamPage />} /> : null}
          {appConfig.features.company ? <Route path="/company" element={<CompanyPage />} /> : null}
          <Route element={<OnlyForStaff />}>
            {appConfig.features.assistant ? <Route path="/assistant" element={<AssistantPage />} /> : null}
            {appConfig.features.clients ? (
              <>
                <Route path="/clients" element={<ClientsPage />} />
                <Route path="/clients/:id" element={<ClientPage />} />
              </>
            ) : null}
            {appConfig.features.projects ? (
              <>
                <Route path="/projects" element={<ProjectsPage />} />
                <Route path="/projects/:id" element={<ProjectPage />} />
              </>
            ) : null}
            {appConfig.features.products ? <Route path="/products" element={<ProductsPage />} /> : null}
            {appConfig.features.quotations ? (
              <>
                <Route path="/quotations" element={<QuotationsPage />} />
                <Route path="/quotations/new" element={<NewQuotationPage />} />
                <Route path="/quotations/:id" element={<QuotationPage />} />
                <Route path="/quotations/:id/edit" element={<EditQuotationPage />} />
              </>
            ) : null}
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </>,
  ),
)

export default function App() {
  return <RouterProvider router={router} />
}

function FullScreenLoader() {
  return (
    <div className="flex min-h-svh items-center justify-center" role="status" aria-label={t('common.loading')}>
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

/** Client logins see only their dashboard for now. The API refuses them too. */
function OnlyForStaff() {
  const { isStaff } = useCompany()
  if (isStaff) return <Outlet />
  return (
    <p className="rounded-xl border border-border bg-card p-5 text-sm text-muted-foreground">
      {t('errors.staffOnly', { app: t('app.name') })}
    </p>
  )
}
