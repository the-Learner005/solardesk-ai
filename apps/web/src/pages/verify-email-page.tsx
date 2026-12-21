import { t } from '@/i18n'
import { rich } from '@/i18n/rich'
import { appConfig } from '@/config/app-config'
import { ArrowRight, Loader2, MailCheck } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { APP_NAME } from '@/lib/brand'
import { FormError } from '@/components/form-error'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth-context'

const { codeDigits, resendWaitSeconds: RESEND_WAIT_SECONDS } = appConfig.auth
const CODE = new RegExp(`^\\d{${codeDigits}}$`)

/** Step 2 of sign-up (and first login of an added member): enter the emailed code. */
export function VerifyEmailPage() {
  const { verifyEmail, resendCode } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  // Comes with the navigation, not in the address: an email is personal, and
  // addresses end up in logs and browser history. It survives a refresh.
  const { email = '', notice } = (location.state ?? {}) as { email?: string; notice?: string }

  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [waitSeconds, setWaitSeconds] = useState<number>(RESEND_WAIT_SECONDS)

  useEffect(() => {
    if (waitSeconds <= 0) return
    const timer = setTimeout(() => setWaitSeconds((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [waitSeconds])

  if (!email) return <Navigate to="/login" replace />

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (!CODE.test(code)) {
      setError(t('validation.code', { digits: codeDigits }))
      return
    }
    setSubmitting(true)
    try {
      await verifyEmail(email, code)
      toast.success(t('verify.welcome', { app: APP_NAME }))
      navigate('/', { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setSubmitting(false)
    }
  }

  async function onResend() {
    setError(null)
    setWaitSeconds(RESEND_WAIT_SECONDS)
    try {
      await resendCode(email)
      setCode('')
      toast.success(t('verify.resent', { email }))
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <>
      <span className="flex size-11 items-center justify-center rounded-xl bg-primary/20 text-link">
        <MailCheck className="size-5" />
      </span>
      <div className="mt-5 flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold text-foreground">{t('verify.title')}</h1>
        <p className="text-sm text-muted-foreground">
          {rich('verify.text', {
            digits: codeDigits,
            email: <span className="font-medium break-all text-foreground">{email}</span>,
          })}
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-5 lg:mt-7 flex flex-col gap-4" noValidate>
        {notice && !error ? (
          <p className="rounded-lg border border-border bg-card px-3.5 py-2.5 text-sm text-muted-foreground">
            {notice}
          </p>
        ) : null}
        <FormError message={error} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="code">{t('verify.code')}</Label>
          <Input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={codeDigits}
            placeholder={'0'.repeat(codeDigits)}
            dir="ltr"
            className="h-14 text-center font-heading text-2xl tracking-[0.5em] tabular-nums"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, codeDigits))}
            required
          />
        </div>
        <Button type="submit" size="lg" className="mt-1 h-11 font-semibold" disabled={submitting}>
          {submitting ? <Loader2 className="animate-spin" /> : null}
          {t('verify.submit')}
          {submitting ? null : <ArrowRight className="rtl:rotate-180" />}
        </Button>
      </form>

      <div className="mt-6 flex flex-col items-center gap-1 text-sm text-muted-foreground">
        <p>{t('verify.notArrived')}</p>
        <Button
          type="button"
          variant="link"
          className="h-11 px-2"
          disabled={waitSeconds > 0}
          onClick={onResend}
        >
          {waitSeconds > 0 ? t('verify.resendIn', { seconds: waitSeconds }) : t('verify.resend')}
        </Button>
      </div>

      <div className="my-6 h-px bg-border" />
      <p className="text-center text-sm text-muted-foreground">
        {t('verify.wrongEmail')}{' '}
        <Link to="/signup" className="font-medium text-link hover:underline">
          {t('verify.signUpAgain')}
        </Link>
        {' · '}
        <Link to="/login" className="font-medium text-link hover:underline">
          {t('common.signIn')}
        </Link>
      </p>
    </>
  )
}
