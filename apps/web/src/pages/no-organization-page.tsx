import { Building2 } from 'lucide-react'
import { useState } from 'react'
import { AuthLayout } from '@/components/auth-layout'
import { CreateOrganizationDialog } from '@/components/create-organization-dialog'
import { Button } from '@/components/ui/button'
import { useSession } from '@/lib/auth-context'

/** Shown when the user is not (or no longer) a member of any company. */
export function NoOrganizationPage() {
  const { user, logout } = useSession()
  const [creating, setCreating] = useState(false)
  return (
    <AuthLayout>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold text-foreground">No company yet</h1>
        <p className="text-sm text-muted-foreground">
          {user.name}, you are not a member of any company. Ask your company's super admin to add
          you, or create your own company.
        </p>
      </div>
      <div className="mt-7 flex flex-col gap-2">
        <Button size="lg" className="h-11 font-semibold" onClick={() => setCreating(true)}>
          <Building2 />
          Create a company
        </Button>
        <Button variant="ghost" onClick={logout}>
          Log out
        </Button>
      </div>
      <CreateOrganizationDialog open={creating} onOpenChange={setCreating} />
    </AuthLayout>
  )
}
