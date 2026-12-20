import { Loader2, Lock, UserPlus } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { APP_NAME } from '@/lib/brand'
import { FormError } from '@/components/form-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { api, ROLE_LABELS, type Member, type MemberRole } from '@/lib/api'
import { useSession } from '@/lib/auth-context'
import { initials } from '@/lib/format'

const ROLE_BADGE: Record<MemberRole, string> = {
  SUPER_ADMIN: 'border-transparent bg-primary/20 text-link',
  ADMIN: 'border-transparent bg-success/12 text-success',
  MEMBER: 'border-transparent bg-secondary text-foreground',
  CLIENT: 'border-border bg-transparent text-muted-foreground',
}

export function TeamPage() {
  const { activeOrganization } = useSession()
  const role = activeOrganization?.role
  const canView = role === 'SUPER_ADMIN' || role === 'ADMIN'
  const canAdd = role === 'SUPER_ADMIN'
  const [members, setMembers] = useState<Member[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  const load = useCallback(async () => {
    if (!activeOrganization || !canView) return
    try {
      setMembers(await api<Member[]>(`/organizations/${activeOrganization.id}/members`))
      setError(null)
    } catch (err) {
      setError((err as Error).message)
    }
  }, [activeOrganization, canView])

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-[1.45rem] font-semibold text-foreground">Team</h1>
          <p className="text-sm text-muted-foreground">
            People who can log in to {activeOrganization?.name}.
          </p>
        </div>
        {canAdd ? (
          <Button onClick={() => setAdding(true)} className="h-9">
            <UserPlus />
            Add member
          </Button>
        ) : null}
      </header>

      {!canView ? (
        <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-5">
          <Lock className="mt-0.5 size-4 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            Only super admins and admins can see the team list.
          </p>
        </div>
      ) : (
        <section className="overflow-hidden rounded-xl border border-border bg-card">
          <FormError message={error} />

          {/* Phones: one card per member, no sideways scrolling. */}
          <ul className="divide-y divide-border md:hidden">
            {members === null && !error
              ? Array.from({ length: 3 }, (_, i) => (
                  <li key={i} className="px-4 py-3">
                    <Skeleton className="h-12 w-full" />
                  </li>
                ))
              : members?.map((member) => (
                  <li key={member.id} className="flex items-start gap-3 px-4 py-3.5">
                    <MemberAvatar name={member.user.name} />
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <div className="flex min-w-0 flex-col">
                        <span className="truncate font-medium text-foreground">{member.user.name}</span>
                        <span className="truncate text-xs text-muted-foreground">{member.user.email}</span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                        <Badge variant="outline" className={ROLE_BADGE[member.role]}>
                          {ROLE_LABELS[member.role]}
                        </Badge>
                        <span className={member.status === 'ACTIVE' ? 'text-foreground' : undefined}>
                          {member.status === 'ACTIVE' ? 'Active' : 'Disabled'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">Added {formatAdded(member.createdAt)}</span>
                      </div>
                    </div>
                  </li>
                ))}
          </ul>

          {/* Tablets and desktops: the full table. */}
          <div className="hidden overflow-x-auto md:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[46%] px-4 text-[0.7rem] tracking-wider text-muted-foreground uppercase">Name</TableHead>
                  <TableHead className="w-[18%] text-[0.7rem] tracking-wider text-muted-foreground uppercase">Role</TableHead>
                  <TableHead className="w-[16%] text-[0.7rem] tracking-wider text-muted-foreground uppercase">Status</TableHead>
                  <TableHead className="w-[20%] px-4 text-right text-[0.7rem] tracking-wider text-muted-foreground uppercase">Added</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {members === null && !error
                  ? Array.from({ length: 3 }, (_, i) => (
                      <TableRow key={i}>
                        <TableCell className="px-4 py-3" colSpan={4}>
                          <Skeleton className="h-8 w-full" />
                        </TableCell>
                      </TableRow>
                    ))
                  : members?.map((member) => (
                      <TableRow key={member.id}>
                        <TableCell className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <MemberAvatar name={member.user.name} />
                            <div className="flex min-w-0 flex-col">
                              <span className="truncate font-medium text-foreground">{member.user.name}</span>
                              <span className="truncate text-xs text-muted-foreground">{member.user.email}</span>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={ROLE_BADGE[member.role]}>
                            {ROLE_LABELS[member.role]}
                          </Badge>
                        </TableCell>
                        <TableCell className={member.status === 'ACTIVE' ? 'text-foreground' : 'text-muted-foreground'}>
                          {member.status === 'ACTIVE' ? 'Active' : 'Disabled'}
                        </TableCell>
                        <TableCell className="px-4 text-right text-muted-foreground tabular-nums">
                          {formatAdded(member.createdAt)}
                        </TableCell>
                      </TableRow>
                    ))}
              </TableBody>
            </Table>
          </div>
        </section>
      )}

      {canAdd && activeOrganization ? (
        <AddMemberDialog
          organizationId={activeOrganization.id}
          open={adding}
          onOpenChange={setAdding}
          onAdded={load}
        />
      ) : null}
    </div>
  )
}

const ADDED_DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

function formatAdded(createdAt: string) {
  return ADDED_DATE.format(new Date(createdAt))
}

function MemberAvatar({ name }: { name: string }) {
  return (
    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-semibold">
      {initials(name)}
    </span>
  )
}

function AddMemberDialog({
  organizationId,
  open,
  onOpenChange,
  onAdded,
}: {
  organizationId: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onAdded: () => Promise<void>
}) {
  const empty = { name: '', email: '', role: 'ADMIN' as Exclude<MemberRole, 'SUPER_ADMIN'>, temporaryPassword: '' }
  const [form, setForm] = useState(empty)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const result = await api<{ member: Member; linkedExistingAccount: boolean }>(
        `/organizations/${organizationId}/members`,
        {
          body: {
            name: form.name,
            email: form.email,
            role: form.role,
            ...(form.temporaryPassword ? { temporaryPassword: form.temporaryPassword } : {}),
          },
        },
      )
      toast.success(
        result.linkedExistingAccount
          ? `${result.member.user.name} already had a ${APP_NAME} account and can now open this company.`
          : `Account created. Share the temporary password with ${result.member.user.name}.`,
      )
      setForm(empty)
      onOpenChange(false)
      await onAdded()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>Add member</DialogTitle>
            <DialogDescription>
              They log in with their email. If they already use {APP_NAME} with another company,
              they keep their own password.
            </DialogDescription>
          </DialogHeader>
          <FormError message={error} />
          <div className="flex flex-col gap-2">
            <Label htmlFor="member-name">Name</Label>
            <Input id="member-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="member-email">Email</Label>
            <Input id="member-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="member-role">Role</Label>
            <Select value={form.role} onValueChange={(role) => setForm({ ...form, role: role as typeof form.role })}>
              <SelectTrigger id="member-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ADMIN">Admin</SelectItem>
                <SelectItem value="MEMBER">Member</SelectItem>
                <SelectItem value="CLIENT">Client</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="member-password">Temporary password</Label>
            <Input
              id="member-password"
              type="text"
              autoComplete="off"
              value={form.temporaryPassword}
              onChange={(e) => setForm({ ...form, temporaryPassword: e.target.value })}
              aria-describedby="member-password-hint"
            />
            <p id="member-password-hint" className="text-xs text-muted-foreground">
              At least 8 characters. They will be asked to change it. Not needed if they already
              have an account.
            </p>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : <UserPlus />}
              Add member
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
