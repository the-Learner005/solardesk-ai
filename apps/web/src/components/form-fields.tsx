import { Loader2 } from 'lucide-react'
import { useId, useState, type ChangeEvent, type ComponentProps, type FormEvent, type ReactNode } from 'react'
import { FormError } from '@/components/form-error'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { t } from '@/i18n'
import { cleanNumberInput, cleanPhoneInput, type NumberRule } from '@/lib/input-filters'
import { cn } from '@/lib/utils'

type FieldProps = { label: string; hint?: string; className?: string }
type InputProps = Omit<ComponentProps<'input'>, 'onChange' | 'value'>

function Field({ id, label, hint, className, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function TextField({
  label,
  hint,
  className,
  value,
  onChange,
  ...input
}: FieldProps & InputProps & { value: string; onChange: (value: string) => void }) {
  const id = useId()
  return (
    <Field id={id} label={label} hint={hint} className={className}>
      <Input
        id={id}
        className="h-12 md:h-9"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...input}
      />
    </Field>
  )
}

/**
 * Runs a filter on what was typed or pasted. When it removes characters, the
 * cursor stays where the person was typing, so deleting from either side or
 * editing the middle works normally.
 */
function filtered(clean: (text: string) => string, onChange: (value: string) => void) {
  return (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target
    const typed = input.value
    const next = clean(typed)
    if (next !== typed) {
      const caret = clean(typed.slice(0, input.selectionStart ?? typed.length)).length
      input.value = next
      input.setSelectionRange(caret, caret)
    }
    onChange(next)
  }
}

/**
 * Money, quantities and sizes. Only digits and one decimal point, always left
 * to right (also in Urdu), with the number keyboard on phones. Text is kept as
 * text, so "10.50" is never rounded on the way.
 */
export function NumberField({
  label,
  hint,
  className,
  value,
  onChange,
  rule,
  ...input
}: FieldProps & InputProps & { value: string; onChange: (value: string) => void; rule: NumberRule }) {
  const id = useId()
  return (
    <Field id={id} label={label} hint={hint} className={className}>
      <Input
        id={id}
        type="text"
        inputMode={rule.decimals > 0 ? 'decimal' : 'numeric'}
        dir="ltr"
        autoComplete="off"
        className="h-12 text-end tabular-nums md:h-9"
        value={value}
        onChange={filtered((text) => cleanNumberInput(text, rule), onChange)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...input}
      />
    </Field>
  )
}

/** Digits, +, spaces, dashes and brackets. The API stores one standard format. */
export function PhoneField({
  label,
  hint,
  className,
  value,
  onChange,
  ...input
}: FieldProps & InputProps & { value: string; onChange: (value: string) => void }) {
  const id = useId()
  return (
    <Field id={id} label={label} hint={hint} className={className}>
      <Input
        id={id}
        type="tel"
        inputMode="tel"
        dir="ltr"
        autoComplete="off"
        className="h-12 md:h-9"
        value={value}
        onChange={filtered(cleanPhoneInput, onChange)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...input}
      />
    </Field>
  )
}

export function TextAreaField({
  label,
  hint,
  className,
  value,
  onChange,
  ...input
}: FieldProps &
  Omit<ComponentProps<'textarea'>, 'onChange' | 'value'> & { value: string; onChange: (value: string) => void }) {
  const id = useId()
  return (
    <Field id={id} label={label} hint={hint} className={className}>
      <Textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-describedby={hint ? `${id}-hint` : undefined}
        {...input}
      />
    </Field>
  )
}

export function SelectField<T extends string>({
  label,
  className,
  value,
  options,
  onChange,
}: Omit<FieldProps, 'hint'> & { value: T; options: Record<T, string>; onChange: (value: T) => void }) {
  const id = useId()
  return (
    <Field id={id} label={label} className={className}>
      <Select value={value} onValueChange={(next) => onChange(next as T)}>
        <SelectTrigger id={id} className="w-full data-[size=default]:h-12 md:data-[size=default]:h-9">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          {(Object.entries(options) as [T, string][]).map(([key, text]) => (
            <SelectItem key={key} value={key} className="min-h-12 md:min-h-8">
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  )
}

/** A form in a dialog: shows errors, blocks double clicks. */
export function FormDialog({
  title,
  description,
  submitLabel,
  onSubmit,
  onClose,
  children,
}: {
  title: string
  description?: string
  submitLabel: string
  /** Throw an error to keep the dialog open and show its message. */
  onSubmit: () => Promise<void>
  onClose: () => void
  children?: ReactNode
}) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setError(null)
    setBusy(true)
    try {
      await onSubmit()
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent
        className="sm:max-w-lg"
        // A tap outside by mistake must not throw away what was typed: close with Cancel.
        onInteractOutside={(event) => event.preventDefault()}
        {...(description ? {} : { 'aria-describedby': undefined })}
      >
        <form onSubmit={submit} className="flex min-w-0 flex-col gap-4" noValidate>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            {description ? <DialogDescription>{description}</DialogDescription> : null}
          </DialogHeader>
          <FormError message={error} />
          {children}
          <DialogFooter>
            <Button type="button" variant="outline" className="h-12 md:h-9" onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" className="h-12 md:h-9" disabled={busy}>
              {busy ? <Loader2 className="animate-spin" /> : null}
              {submitLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
