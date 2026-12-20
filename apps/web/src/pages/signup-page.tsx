import { ArrowRight, Loader2 } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AuthLayout } from '@/components/auth-layout'
import { FormError } from '@/components/form-error'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth-context'

export function SignupPage() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ organizationName: '', name: '', email: '', password: '' })
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (field: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }))

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }
    setSubmitting(true)
    try {
      const { email } = await signup(form)
      // The account is locked until the emailed code is entered.
      navigate(`/verify-email?email=${encodeURIComponent(email)}`, { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold text-[#f2f2ec]">Create your workspace</h1>
        <p className="text-sm text-muted-foreground">
          Set up your company. You will be its super admin.
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-7 flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="organizationName">Company name</Label>
          <Input
            id="organizationName"
            autoComplete="organization"
            placeholder="Solar Scholar"
            className="h-10"
            value={form.organizationName}
            onChange={set('organizationName')}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="name">Your name</Label>
          <Input
            id="name"
            autoComplete="name"
            placeholder="Anosh"
            className="h-10"
            value={form.name}
            onChange={set('name')}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="anosh@company.com"
            className="h-10"
            value={form.email}
            onChange={set('email')}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            className="h-10"
            value={form.password}
            onChange={set('password')}
            aria-describedby="password-hint"
            required
          />
          <p id="password-hint" className="text-xs text-muted-foreground">
            At least 8 characters.
          </p>
        </div>
        <Button type="submit" size="lg" className="mt-1 h-11 font-semibold" disabled={submitting}>
          {submitting ? <Loader2 className="animate-spin" /> : null}
          Create workspace
          {submitting ? null : <ArrowRight />}
        </Button>
      </form>

      <div className="my-7 h-px bg-border" />
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
