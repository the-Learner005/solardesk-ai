import { t } from '@/i18n'
import { ArrowRight, Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { FormError } from '@/components/form-error'
import { PasswordInput } from '@/components/password-input'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ApiError } from '@/lib/api'
import { useAuth } from '@/lib/auth-context'
import { emailProblem } from '@/lib/validation'

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const problem = emailProblem(email) ?? (password ? null : t('validation.passwordMissing'))
    if (problem) return setError(problem)
    setSubmitting(true)
    try {
      await login(email, password, remember)
      const from = (location.state as { from?: string } | null)?.from
      navigate(from ?? '/', { replace: true })
    } catch (err) {
      // Right password, but the email is not verified yet: the API has sent
      // a code, so go to the code screen.
      if (err instanceof ApiError && err.code === 'EMAIL_NOT_VERIFIED') {
        navigate('/verify-email', {
          state: { email: email.trim().toLowerCase(), notice: err.message },
        })
        return
      }
      setError((err as Error).message)
      setSubmitting(false)
    }
  }

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold text-foreground">{t('login.title')}</h1>
        <p className="text-sm text-muted-foreground">{t('login.text')}</p>
      </div>

      <form onSubmit={onSubmit} className="mt-5 lg:mt-7 flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="email">{t('fields.email')}</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder={t('fields.emailPlaceholder')}
            dir="ltr"
            className="h-10"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="password">{t('fields.password')}</Label>
            <Link
              to="/forgot-password"
              className="-my-2 py-2 text-sm text-link hover:underline"
            >
              {t('login.forgot')}
            </Link>
          </div>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            className="h-10"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <div className="flex items-center gap-2">
          <Checkbox
            id="remember"
            checked={remember}
            onCheckedChange={(checked) => setRemember(checked === true)}
          />
          <Label htmlFor="remember" className="font-normal text-muted-foreground">
            {t('login.remember')}
          </Label>
        </div>
        <Button type="submit" size="lg" className="mt-1 h-11 font-semibold" disabled={submitting}>
          {submitting ? <Loader2 className="animate-spin" /> : null}
          {t('login.submit')}
          {submitting ? null : <ArrowRight className="rtl:rotate-180" />}
        </Button>
      </form>

      <div className="my-5 h-px bg-border lg:my-7" />
      <p className="text-center text-sm text-muted-foreground">
        {t('login.newCompany')}{' '}
        <Link to="/signup" className="font-medium text-link hover:underline">
          {t('login.createWorkspace')}
        </Link>
      </p>
    </>
  )
}
