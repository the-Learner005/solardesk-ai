import { createElement, Fragment, type ReactNode } from 'react'
import { t, type MessageKey } from '@/i18n'

/**
 * Like t(), but a {placeholder} can be filled with styled content, e.g. a bold
 * email address. The word order stays in the language file, so translators can
 * move the email to wherever their sentence needs it.
 */
export function rich(key: MessageKey, parts: Record<string, ReactNode>): ReactNode {
  // Keep the placeholders for this function; t() fills the others.
  const keep = Object.fromEntries(Object.keys(parts).map((name) => [name, `{${name}}`]))
  return t(key, keep)
    .split(/(\{\w+\})/)
    .map((piece, i) => {
      const name = /^\{(\w+)\}$/.exec(piece)?.[1]
      return createElement(Fragment, { key: i }, name && name in parts ? parts[name] : piece)
    })
}
