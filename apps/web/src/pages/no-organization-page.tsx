import { AuthLayout } from '@/components/auth-layout'
import { Button } from '@/components/ui/button'
import { useSession } from '@/lib/auth-context'

/** Shown when the user is not (or no longer) a member of any company. */
export function NoOrganizationPage() {
  const { user, logout } = useSession()
  return (
    <AuthLayout>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold text-foreground">No company yet</h1>
        <p className="text-sm text-muted-foreground">
          {user.name}, you are not a member of any company. Ask your company's super admin to add{' '}
          <span className="font-medium break-all text-foreground">{user.email}</span>.
        </p>
      </div>
      <Button size="lg" className="mt-7 h-11 w-full font-semibold" onClick={logout}>
        Log out
      </Button>
    </AuthLayout>
  )
}
