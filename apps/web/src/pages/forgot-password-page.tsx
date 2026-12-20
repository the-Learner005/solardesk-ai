import { ArrowLeft, Loader2, MailCheck, Send } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { APP_NAME } from '@/lib/brand'
import { FormError } from '@/components/form-error'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth-context'
import { emailProblem } from '@/lib/validation'

export function ForgotPasswordPage() {
  const { forgotPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const problem = emailProblem(email)
    if (problem) return setError(problem)
    setSubmitting(true)
    try {
      await forgotPassword(email)
      setSentTo(email.trim())
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  if (sentTo) {
    // The same message whether or not the email has an account, so this
    // page cannot be used to find out who uses the app.
    return (
      <>
        <span className="flex size-11 items-center justify-center rounded-xl bg-primary/20 text-link">
          <MailCheck className="size-5" />
        </span>
        <div className="mt-5 flex flex-col gap-1.5">
          <h1 className="text-2xl font-semibold text-foreground">Check your email</h1>
          <p className="text-sm text-muted-foreground">
            If <span className="font-medium break-all text-foreground">{sentTo}</span> has a{' '}
            {APP_NAME} account, we&apos;ve sent a link to choose a new password. It works once, for
            30 minutes.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Nothing arrived? Check your spam folder, or try again in a minute.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="mt-7 h-11 w-full"
          onClick={() => setSentTo(null)}
        >
          Use a different email
        </Button>
        <BackToSignIn />
      </>
    )
  }

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold text-foreground">Forgot your password?</h1>
        <p className="text-sm text-muted-foreground">
          Enter your email and we&apos;ll send you a link to choose a new one.
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-5 lg:mt-7 flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="anosh@company.com"
            className="h-11"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <Button type="submit" size="lg" className="mt-1 h-11 font-semibold" disabled={submitting}>
          {submitting ? <Loader2 className="animate-spin" /> : <Send />}
          Send reset link
        </Button>
      </form>

      <BackToSignIn />
    </>
  )
}

function BackToSignIn() {
  return (
    <>
      <div className="my-5 h-px bg-border lg:my-7" />
      <p className="text-center text-sm">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 py-2 font-medium text-link hover:underline"
        >
          <ArrowLeft className="size-4" />
          Back to sign in
        </Link>
      </p>
    </>
  )
}
