import { newPasswordProblem } from '@/lib/validation'
import { t } from '@/i18n'
import { KeyRound, Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { AuthLayout } from '@/components/auth-layout'
import { FormError } from '@/components/form-error'
import { PasswordInput } from '@/components/password-input'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { useSession } from '@/lib/auth-context'

export function ChangePasswordPage() {
  const { user, changePassword, logout } = useSession()
  const navigate = useNavigate()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const problem = newPasswordProblem(next, confirm)
    if (problem) return setError(problem)
    setSubmitting(true)
    try {
      await changePassword(current, next)
      toast.success(t('changePassword.done'))
      navigate('/', { replace: true })
    } catch (err) {
      setError((err as Error).message)
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold text-foreground">
          {user.mustChangePassword ? t('changePassword.titleFirst') : t('changePassword.title')}
        </h1>
        <p className="text-sm text-muted-foreground">
          {user.mustChangePassword
            ? t('changePassword.textFirst')
            : t('changePassword.text')}
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-7 flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="current">{user.mustChangePassword ? t('changePassword.temporary') : t('changePassword.current')}</Label>
          <PasswordInput id="current" autoComplete="current-password" className="h-10" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="new">{t('reset.newPassword')}</Label>
          <PasswordInput id="new" autoComplete="new-password" className="h-10" value={next} onChange={(e) => setNext(e.target.value)} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="confirm">{t('reset.repeat')}</Label>
          <PasswordInput id="confirm" autoComplete="new-password" className="h-10" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        </div>
        <Button type="submit" size="lg" className="mt-1 h-11 font-semibold" disabled={submitting}>
          {submitting ? <Loader2 className="animate-spin" /> : <KeyRound />}
          {t('reset.submit')}
        </Button>
        {user.mustChangePassword ? (
          <Button type="button" variant="ghost" onClick={logout}>
            {t('common.logOut')}
          </Button>
        ) : (
          <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
            {t('common.cancel')}
          </Button>
        )}
      </form>
    </AuthLayout>
  )
}
