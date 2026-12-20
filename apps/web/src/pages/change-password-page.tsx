import { KeyRound, Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { AuthLayout } from '@/components/auth-layout'
import { FormError } from '@/components/form-error'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
    if (next.length < 8) return setError('The new password must be at least 8 characters.')
    if (next !== confirm) return setError('The two new passwords do not match.')
    setSubmitting(true)
    try {
      await changePassword(current, next)
      toast.success('Password changed. Other devices have been signed out.')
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
          {user.mustChangePassword ? 'Choose your own password' : 'Change password'}
        </h1>
        <p className="text-sm text-muted-foreground">
          {user.mustChangePassword
            ? 'Your admin gave you a temporary password. Choose a new one to continue.'
            : 'You will stay signed in here; other devices will be signed out.'}
        </p>
      </div>

      <form onSubmit={onSubmit} className="mt-7 flex flex-col gap-4" noValidate>
        <FormError message={error} />
        <div className="flex flex-col gap-2">
          <Label htmlFor="current">{user.mustChangePassword ? 'Temporary password' : 'Current password'}</Label>
          <Input id="current" type="password" autoComplete="current-password" className="h-10" value={current} onChange={(e) => setCurrent(e.target.value)} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="new">New password</Label>
          <Input id="new" type="password" autoComplete="new-password" className="h-10" value={next} onChange={(e) => setNext(e.target.value)} required />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="confirm">Repeat new password</Label>
          <Input id="confirm" type="password" autoComplete="new-password" className="h-10" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
        </div>
        <Button type="submit" size="lg" className="mt-1 h-11 font-semibold" disabled={submitting}>
          {submitting ? <Loader2 className="animate-spin" /> : <KeyRound />}
          Save new password
        </Button>
        {user.mustChangePassword ? (
          <Button type="button" variant="ghost" onClick={logout}>
            Log out
          </Button>
        ) : (
          <Button type="button" variant="ghost" onClick={() => navigate(-1)}>
            Cancel
          </Button>
        )}
      </form>
    </AuthLayout>
  )
}
