// "You have unsaved changes": stops the user from leaving a page with unsaved
// changes until they choose Save or Discard (or stay).
//
// One guard for the whole app frame (AppLayout). Each form tells it whether it
// has changes and how to save them, with useUnsavedChanges() (lib/unsaved-changes.ts).

import { Loader2, TriangleAlert, X } from 'lucide-react'
import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { useBlocker, useLocation, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { t } from '@/i18n'
import { GuardContext, type Entry, type Guard } from '@/lib/unsaved-changes'

export function LeaveGuard({ children }: { children: ReactNode }) {
  const entries = useRef(new Map<string, Entry>())
  const bypass = useRef(false)
  const pending = useRef<(() => void) | null>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  const anyDirty = () => [...entries.current.values()].some((entry) => entry.dirty)

  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    if (bypass.current) {
      bypass.current = false
      return false
    }
    return anyDirty() && currentLocation.pathname !== nextLocation.pathname
  })

  // Closing the tab or reloading: the browser shows its own question.
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (anyDirty()) event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [])

  // A "leave, then do this" waits for the page to really change.
  useEffect(() => {
    const action = pending.current
    if (!action) return
    pending.current = null
    action()
  }, [location.pathname])

  const guard = useMemo<Guard>(
    () => ({
      register: (id, entry) => {
        if (entry) entries.current.set(id, entry)
        else entries.current.delete(id)
      },
      allowLeave: () => {
        bypass.current = true
      },
      leaveThen: (to, action) => {
        if (!anyDirty() && location.pathname === to) {
          action()
          return
        }
        pending.current = action
        navigate(to)
      },
    }),
    [navigate, location.pathname],
  )

  const stay = useCallback(() => {
    pending.current = null
    setFailed(false)
    blocker.reset?.()
  }, [blocker])

  function discard() {
    setFailed(false)
    blocker.proceed?.()
  }

  async function save() {
    setSaving(true)
    setFailed(false)
    let ok = true
    for (const entry of entries.current.values()) {
      if (entry.dirty && !(await entry.save())) ok = false
    }
    setSaving(false)
    if (ok) blocker.proceed?.()
    else setFailed(true) // the form shows the problem; the user stays
  }

  return (
    <GuardContext value={guard}>
      {children}
      {blocker.state === 'blocked' ? (
        <UnsavedBar saving={saving} failed={failed} onSave={save} onDiscard={discard} onStay={stay} />
      ) : null}
    </GuardContext>
  )
}

/** The small black bar at the top. */
function UnsavedBar({
  saving,
  failed,
  onSave,
  onDiscard,
  onStay,
}: {
  saving: boolean
  failed: boolean
  onSave: () => void
  onDiscard: () => void
  onStay: () => void
}) {
  const save = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  // Old messages ("Logo saved.") would sit on top of the bar; clear them.
  useEffect(() => {
    toast.dismiss()
  }, [])

  useEffect(() => {
    save.current?.focus()
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onStay()
    }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [onStay])

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[1000000000] flex justify-center px-3 print:hidden">
      <div
        role="alertdialog"
        aria-labelledby={titleId}
        className="pointer-events-auto flex w-full max-w-md animate-in flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-neutral-950 py-2.5 ps-3.5 pe-2 text-sm text-white shadow-xl duration-200 fade-in slide-in-from-top-4 sm:w-auto sm:max-w-none sm:flex-nowrap"
      >
        <TriangleAlert className="size-4 shrink-0 text-amber-400" />
        <p id={titleId} className="min-w-0 flex-1 sm:flex-none">
          {failed ? t('unsaved.failed') : t('unsaved.title')}
        </p>
        <div className="flex w-full gap-1.5 sm:w-auto">
          <button
            type="button"
            onClick={onDiscard}
            disabled={saving}
            className="h-10 flex-1 rounded-lg px-3 font-medium text-white/85 hover:bg-white/10 disabled:opacity-50 sm:h-8 sm:flex-none"
          >
            {t('unsaved.discard')}
          </button>
          <button
            ref={save}
            type="button"
            onClick={onSave}
            disabled={saving}
            className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-white px-3 font-medium text-neutral-950 hover:bg-white/90 disabled:opacity-70 sm:h-8 sm:flex-none"
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            {t('unsaved.save')}
          </button>
          <button
            type="button"
            onClick={onStay}
            aria-label={t('unsaved.stay')}
            title={t('unsaved.stay')}
            className="flex size-10 shrink-0 items-center justify-center rounded-lg text-white/70 hover:bg-white/10 sm:size-8"
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
