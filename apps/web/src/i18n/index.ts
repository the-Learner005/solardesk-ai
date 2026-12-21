// Translations without a library. Every word on screen comes from a language
// file through t('section.key'). To add a language:
//   1. copy en.ts to ur.ts (for example) and translate the values;
//   2. add it to LANGUAGES below.
// TypeScript then reports any sentence the new file is missing.

import { appConfig } from '@/config/app-config'
import { en, type Language } from './en'

const LANGUAGES: Record<string, Language> = { en }

const STORAGE_KEY = 'solardesk.language'

function chooseLanguage(): Language {
  const saved = typeof localStorage === 'undefined' ? null : localStorage.getItem(STORAGE_KEY)
  return LANGUAGES[saved ?? ''] ?? LANGUAGES[appConfig.defaultLanguage] ?? en
}

const current = chooseLanguage()
const plural = new Intl.PluralRules(current.meta.locale)

/** For dates and numbers, e.g. "en-GB". */
export const locale = current.meta.locale

/** Sets the page language and reading direction (Urdu and Arabic read right to left). */
export function applyLanguage() {
  document.documentElement.lang = current.meta.code
  document.documentElement.dir = current.meta.dir
}

export function languages() {
  return Object.values(LANGUAGES).map((language) => language.meta)
}

/** Remembers the choice and reloads, so every screen is drawn in the new language. */
export function setLanguage(code: string) {
  localStorage.setItem(STORAGE_KEY, code)
  window.location.reload()
}

// 'clients.title' | 'clients.count' | ... worked out from en.ts.
type Keys<T, Prefix extends string = ''> = {
  [K in keyof T & string]: T[K] extends string | PluralText ? `${Prefix}${K}` : Keys<T[K], `${Prefix}${K}.`>
}[keyof T & string]

interface PluralText {
  one: string
  other: string
}

export type MessageKey = Keys<Language['messages']>
type Vars = Record<string, string | number>

function lookup(messages: unknown, key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], messages)
}

/**
 * The sentence for a key, with {placeholders} filled in.
 * t('clients.projectCount', { count: 2 }) -> "2 projects"
 */
export function t(key: MessageKey, vars: Vars = {}): string {
  let text = lookup(current.messages, key) ?? lookup(en.messages, key)
  if (text && typeof text === 'object') {
    const forms = text as PluralText & Record<string, string>
    text = forms[plural.select(Number(vars.count ?? 0))] ?? forms.other
  }
  if (typeof text !== 'string') return key
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in vars ? String(vars[name]) : match))
}
