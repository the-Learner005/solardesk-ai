import { t } from '@/i18n'
import { appConfig } from '@/config/app-config'
import { ArrowRight, Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { AuthLayout } from '@/components/auth-layout'
import { FormError } from '@/components/form-error'
import { PasswordInput } from '@/components/password-input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth-context'
import { useLinkParams } from '@/lib/use-link-params'
import { newPasswordProblem } from '@/lib/validation'

/** Opened from the link in the "reset your password" email. */
export function ResetPasswordPage() {
  const { resetPassword } = useAuth()
  const navigate = useNavigate()
  const token = useLinkParams().get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const problem = newPasswordProblem(password, confirm)
    if (problem) return setError(problem)
    setSubmitting(true)
    try {
      await resetPassword(token, password)
      toast.success(t('reset.done'))
      navigate('/', { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setSubmitting(false)
    }
  }

  if (!token) {
    return (
      <AuthLayout>
        <h1 className="text-2xl font-semibold text-foreground">{t('reset.brokenTitle')}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {t('reset.brokenText')}
        </p>
        <Link
          to="/forgot-password"
          className="mt-7 inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary font-semibold text-primary-foreground"
        >
          {t('reset.getNewLink')}
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold text-foreground">{t('reset.title')}</h1>
        <p className="text-sm text-muted-foreground">
          {t('reset.text')}
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-7 flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="new-password">{t('reset.newPassword')}</Label>
          <PasswordInput
            id="new-password"
            autoComplete="new-password"
            autoFocus
            className="h-11"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-describedby="new-password-hint"
            required
          />
          <p id="new-password-hint" className="text-xs text-muted-foreground">
            {t('fields.passwordHint', { min: appConfig.auth.passwordMin })}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="confirm-password">{t('reset.repeat')}</Label>
          <PasswordInput
            id="confirm-password"
            autoComplete="new-password"
            className="h-11"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
        </div>
        <Button type="submit" size="lg" className="mt-1 h-11 font-semibold" disabled={submitting}>
          {submitting ? <Loader2 className="animate-spin" /> : null}
          {t('reset.submit')}
          {submitting ? null : <ArrowRight className="rtl:rotate-180" />}
        </Button>
      </form>

      <div className="my-7 h-px bg-border" />
      <p className="text-center text-sm text-muted-foreground">
        {t('reset.expired')}{' '}
        <Link to="/forgot-password" className="font-medium text-link hover:underline">
          {t('reset.getNew')}
        </Link>
      </p>
    </AuthLayout>
  )
}
