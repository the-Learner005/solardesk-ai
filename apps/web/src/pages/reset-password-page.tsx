import { ArrowRight, Loader2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { AuthLayout } from '@/components/auth-layout'
import { FormError } from '@/components/form-error'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth-context'

/** Opened from the link in the "reset your password" email. */
export function ResetPasswordPage() {
  const { resetPassword } = useAuth()
  const navigate = useNavigate()
  // The secret comes after the '#', which browsers never send to a server.
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get('token') ?? '')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Take the secret out of the address bar and the browser history.
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname)
  }, [])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    if (password !== confirm) {
      setError('The two passwords do not match.')
      return
    }
    setSubmitting(true)
    try {
      await resetPassword(token, password)
      toast.success('Password changed. You are signed in, and other devices were signed out.')
      navigate('/', { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setSubmitting(false)
    }
  }

  if (!token) {
    return (
      <AuthLayout>
        <h1 className="text-2xl font-semibold text-foreground">This link is not complete</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Open the link from the email again, or ask for a new one.
        </p>
        <Link
          to="/forgot-password"
          className="mt-7 inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary font-semibold text-primary-foreground"
        >
          Get a new link
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold text-foreground">Choose a new password</h1>
        <p className="text-sm text-muted-foreground">
          After this, every other device signed in to your account is signed out.
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-7 flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="new-password">New password</Label>
          <Input
            id="new-password"
            type="password"
            autoComplete="new-password"
            autoFocus
            className="h-11"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-describedby="new-password-hint"
            required
          />
          <p id="new-password-hint" className="text-xs text-muted-foreground">
            At least 8 characters.
          </p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="confirm-password">Repeat new password</Label>
          <Input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            className="h-11"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
        </div>
        <Button type="submit" size="lg" className="mt-1 h-11 font-semibold" disabled={submitting}>
          {submitting ? <Loader2 className="animate-spin" /> : null}
          Save new password
          {submitting ? null : <ArrowRight />}
        </Button>
      </form>

      <div className="my-7 h-px bg-border" />
      <p className="text-center text-sm text-muted-foreground">
        Link expired?{' '}
        <Link to="/forgot-password" className="font-medium text-link hover:underline">
          Get a new one
        </Link>
      </p>
    </AuthLayout>
  )
}
