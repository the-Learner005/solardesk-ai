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

// The API sends at most one email per minute; the button waits the same time.
const RESEND_WAIT_SECONDS = 60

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
  const [waitSeconds, setWaitSeconds] = useState(RESEND_WAIT_SECONDS)

  useEffect(() => {
    if (waitSeconds <= 0) return
    const timer = setTimeout(() => setWaitSeconds((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [waitSeconds])

  if (!email) return <Navigate to="/login" replace />

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6 digits from the email.')
      return
    }
    setSubmitting(true)
    try {
      await verifyEmail(email, code)
      toast.success(`Email verified. Welcome to ${APP_NAME}!`)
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
      toast.success(`If ${email} still needs confirming, a new email is on its way.`)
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
        <h1 className="text-2xl font-semibold text-foreground">Check your email</h1>
        <p className="text-sm text-muted-foreground">
          We sent a link and a 6-digit code to{' '}
          <span className="font-medium break-all text-foreground">{email}</span>. Enter the code
          here within 15 minutes, or open the link any time in the next 24 hours.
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
          <Label htmlFor="code">Verification code</Label>
          <Input
            id="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            maxLength={6}
            placeholder="000000"
            className="h-14 text-center font-heading text-2xl tracking-[0.5em] tabular-nums"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            required
          />
        </div>
        <Button type="submit" size="lg" className="mt-1 h-11 font-semibold" disabled={submitting}>
          {submitting ? <Loader2 className="animate-spin" /> : null}
          Verify and continue
          {submitting ? null : <ArrowRight />}
        </Button>
      </form>

      <div className="mt-6 flex flex-col items-center gap-1 text-sm text-muted-foreground">
        <p>Didn&apos;t get it? Check your spam folder, or</p>
        <Button
          type="button"
          variant="link"
          className="h-11 px-2"
          disabled={waitSeconds > 0}
          onClick={onResend}
        >
          {waitSeconds > 0 ? `send a new email in ${waitSeconds}s` : 'send a new email'}
        </Button>
      </div>

      <div className="my-6 h-px bg-border" />
      <p className="text-center text-sm text-muted-foreground">
        Wrong email?{' '}
        <Link to="/signup" className="font-medium text-link hover:underline">
          Sign up again
        </Link>
        {' · '}
        <Link to="/login" className="font-medium text-link hover:underline">
          Sign in
        </Link>
      </p>
    </>
  )
}
