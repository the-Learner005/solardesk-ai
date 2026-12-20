import { ArrowRight, Loader2 } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AddressField, CityField } from '@/components/company-location-fields'
import { FormError } from '@/components/form-error'
import { PasswordInput } from '@/components/password-input'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth-context'
import { emailProblem, locationProblem, newPasswordProblem } from '@/lib/validation'

export function SignupPage() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    organizationName: '',
    city: '',
    address: '',
    name: '',
    email: '',
    password: '',
  })
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const set = (field: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.value }))

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const problem =
      (form.organizationName.trim().length < 2 ? 'Enter your company name.' : null) ??
      locationProblem(form.city, form.address) ??
      (form.name.trim() ? null : 'Enter your name.') ??
      emailProblem(form.email) ??
      newPasswordProblem(form.password, confirm)
    if (problem) return setError(problem)
    setSubmitting(true)
    try {
      const { email } = await signup(form)
      // The account is locked until the emailed link or code is used.
      navigate('/verify-email', { replace: true, state: { email } })
    } catch (err) {
      setError((err as Error).message)
      setSubmitting(false)
    }
  }

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold text-foreground">Create your workspace</h1>
        <p className="text-sm text-muted-foreground">
          Set up your company. You will be its super admin.
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-5 flex flex-col gap-3.5 lg:mt-6" noValidate>
        <FormError message={error} />
        <div className="grid grid-cols-[3fr_2fr] gap-3">
          <div className="flex min-w-0 flex-col gap-2">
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
          <CityField value={form.city} onChange={(city) => setForm((f) => ({ ...f, city }))} />
        </div>
        <AddressField
          value={form.address}
          onChange={(address) => setForm((f) => ({ ...f, address }))}
        />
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
        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          <div className="flex min-w-0 flex-col gap-2">
            <Label htmlFor="password">Password</Label>
            <PasswordInput
              id="password"
              autoComplete="new-password"
              value={form.password}
              onChange={set('password')}
              aria-describedby="password-hint"
              required
            />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <Label htmlFor="confirm">Confirm password</Label>
            <PasswordInput
              id="confirm"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              aria-invalid={confirm !== '' && !form.password.startsWith(confirm)}
              required
            />
          </div>
          <p id="password-hint" className="col-span-2 text-xs text-muted-foreground">
            At least 8 characters.
          </p>
        </div>
        <Button type="submit" size="lg" className="mt-1 h-11 font-semibold" disabled={submitting}>
          {submitting ? <Loader2 className="animate-spin" /> : null}
          Create workspace
          {submitting ? null : <ArrowRight />}
        </Button>
      </form>

      <div className="my-5 h-px bg-border lg:my-7" />
      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-link hover:underline">
          Sign in
        </Link>
      </p>
    </>
  )
}
