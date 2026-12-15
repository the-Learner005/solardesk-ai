import type { ReactNode } from 'react'
import { Logo } from './logo'

const YEAR = new Date().getFullYear()

/** Split screen for sign-in pages: brand panel on wide screens, form alone on phones. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-wrap">
      <section className="relative hidden flex-[1_1_520px] flex-col justify-between overflow-hidden border-r border-border bg-[#101312] px-14 py-12 lg:flex">
        <SunRings className="pointer-events-none absolute -top-40 -right-44 size-[560px] opacity-60" />
        <Logo className="relative" />
        <div className="relative flex max-w-md flex-col gap-4">
          <p className="text-xs font-semibold tracking-[0.16em] text-success uppercase">
            For solar companies
          </p>
          <p className="font-heading text-[2.1rem] leading-tight font-medium text-[#f2f2ec]">
            Clients, quotations and invoices. One calm place to run every installation.
          </p>
          <ul className="mt-2 flex flex-col gap-2.5 text-sm text-[#a3a8a3]">
            <Point>Quotations built from your own product catalogue</Point>
            <Point>Projects tracked from first call to net metering</Point>
            <Point green>Payments recorded, balances always exact</Point>
          </ul>
        </div>
        <p className="relative text-xs text-muted-foreground">© {YEAR} SolarDesk AI</p>
      </section>

      <main className="flex flex-[1_1_420px] flex-col px-6 py-10 sm:items-center sm:justify-center">
        <Logo className="mb-14 lg:hidden" />
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  )
}

function Point({ children, green }: { children: ReactNode; green?: boolean }) {
  return (
    <li className="flex items-center gap-2.5">
      <span className={green ? 'size-1.5 rounded-full bg-success' : 'size-1.5 rounded-full bg-primary'} />
      {children}
    </li>
  )
}

function SunRings({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 560 560" className={className}>
      <circle cx="280" cy="280" r="90" fill="none" stroke="#f5b400" strokeWidth="1.2" />
      <circle cx="280" cy="280" r="150" fill="none" stroke="#2a302d" />
      <circle cx="280" cy="280" r="215" fill="none" stroke="#1f2422" />
      <circle cx="280" cy="280" r="275" fill="none" stroke="#1a1e1c" />
      <circle cx="280" cy="280" r="36" fill="#f5b400" />
    </svg>
  )
}
