import { t } from '@/i18n'
import { rich } from '@/i18n/rich'
import { ArrowRight, Loader2, MailCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { FormError } from '@/components/form-error'
import { PasswordInput } from '@/components/password-input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth-context'
import { APP_NAME } from '@/lib/brand'
import { useLinkParams } from '@/lib/use-link-params'

/**
 * Opened from the "Confirm my email" link. It asks for the password, so nobody
 * can unlock an account that a stranger made with their address.
 */
export function ConfirmEmailPage() {
  const { verifyEmailLink } = useAuth()
  const navigate = useNavigate()
  const link = useLinkParams()
  const token = link.get('token') ?? ''
  const email = link.get('email') ?? ''
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (!password) {
      setError(t('validation.passwordMissing'))
      return
    }
    setSubmitting(true)
    try {
      await verifyEmailLink(token, password)
      toast.success(t('confirm.welcome', { app: APP_NAME }))
      navigate('/', { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setSubmitting(false)
    }
  }

  if (!token) {
    return (
      <>
        <h1 className="text-2xl font-semibold text-foreground">{t('confirm.brokenTitle')}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          {t('confirm.brokenText')}
        </p>
        <Link
          to="/login"
          className="mt-7 inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary font-semibold text-primary-foreground"
        >
          {t('common.signIn')}
        </Link>
      </>
    )
  }

  return (
    <>
      <span className="flex size-11 items-center justify-center rounded-xl bg-primary/20 text-link">
        <MailCheck className="size-5" />
      </span>
      <div className="mt-5 flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold text-foreground">{t('confirm.title')}</h1>
        <p className="text-sm text-muted-foreground">
          {email
            ? rich('confirm.textFor', { email: <span className="font-medium break-all text-foreground">{email}</span> })
            : t('confirm.text')}
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-4 lg:mt-7" noValidate>
        <FormError message={error} />
        {/* Hidden, so password managers know which account this is. */}
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="password">{t('fields.password')}</Label>
            <Link to="/forgot-password" className="-my-2 py-2 text-sm text-link hover:underline">
              {t('login.forgot')}
            </Link>
          </div>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            autoFocus
            className="h-10"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <Button type="submit" size="lg" className="mt-1 h-11 font-semibold" disabled={submitting}>
          {submitting ? <Loader2 className="animate-spin" /> : null}
          {t('confirm.submit')}
          {submitting ? null : <ArrowRight className="rtl:rotate-180" />}
        </Button>
      </form>

      <div className="my-5 h-px bg-border lg:my-7" />
      <p className="text-center text-sm text-muted-foreground">
        {t('confirm.already')}{' '}
        <Link to="/login" className="font-medium text-link hover:underline">
          {t('common.signIn')}
        </Link>
      </p>
    </>
  )
}
