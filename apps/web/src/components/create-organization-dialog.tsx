import { Loader2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { AddressField, CityField } from '@/components/company-location-fields'
import { FormError } from '@/components/form-error'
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
import { useAuth } from '@/lib/auth-context'
import { locationProblem } from '@/lib/validation'

export function CreateOrganizationDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { createOrganization } = useAuth()
  const [name, setName] = useState('')
  const [city, setCity] = useState('')
  const [address, setAddress] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)
    const problem =
      name.trim().length < 2 ? 'Enter the company name.' : locationProblem(city, address)
    if (problem) return setError(problem)
    setSubmitting(true)
    try {
      await createOrganization({ name, city, address })
      toast.success(`${name.trim()} is ready. You are its super admin.`)
      setName('')
      setCity('')
      setAddress('')
      onOpenChange(false)
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
          <DialogHeader>
            <DialogTitle>New company</DialogTitle>
            <DialogDescription>
              Create another company workspace. Its data stays separate from your other companies.
            </DialogDescription>
          </DialogHeader>
          <FormError message={error} />
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-org-name">Company name</Label>
            <Input id="new-org-name" className="h-10" value={name} onChange={(e) => setName(e.target.value)} placeholder="BH Solar" required />
          </div>
          <CityField value={city} onChange={setCity} />
          <AddressField value={address} onChange={setAddress} />
          <DialogFooter>
            <Button type="submit" disabled={submitting}>
              {submitting ? <Loader2 className="animate-spin" /> : null}
              Create company
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
