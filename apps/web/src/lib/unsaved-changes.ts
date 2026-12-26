// The link between forms and the "unsaved changes" guard (components/leave-guard.tsx).

import { createContext, use, useEffect, useId, useRef } from 'react'
import { useNavigate } from 'react-router'

export interface Entry {
  dirty: boolean
  /** Saves the changes. Returns false when they could not be saved (the form shows why). */
  save: () => Promise<boolean>
}

export interface Guard {
  register: (id: string, entry: Entry | null) => void
  /** The next navigation is allowed even with changes (e.g. right after saving). */
  allowLeave: () => void
  /** Goes to `to`, then runs `action` – only if the user really leaves. */
  leaveThen: (to: string, action: () => void) => void
}

export const GuardContext = createContext<Guard | null>(null)

/**
 * Tells the guard this form's state. `save` must return true when it saved.
 * Returns allowLeave(): call it just before navigating away after a save.
 */
export function useUnsavedChanges(dirty: boolean, save: () => Promise<boolean>) {
  const guard = use(GuardContext)
  const id = useId()
  const latestSave = useRef(save)
  useEffect(() => {
    latestSave.current = save
  })
  useEffect(() => {
    guard?.register(id, { dirty, save: () => latestSave.current() })
  }, [guard, id, dirty])
  useEffect(() => () => guard?.register(id, null), [guard, id])
  return { allowLeave: () => guard?.allowLeave() }
}

/** For the company switcher: leave the page first (asking if needed), then switch. */
export function useLeaveThen() {
  const guard = use(GuardContext)
  const navigate = useNavigate()
  return (to: string, action: () => void) => {
    if (guard) guard.leaveThen(to, action)
    else {
      action()
      navigate(to)
    }
  }
}
