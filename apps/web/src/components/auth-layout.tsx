import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from './logo'
import { SolarScene } from './solar-scene'

/** Sign-in pages: a sunrise beside the form, or as a strip above it on phones. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col lg:flex-row">
      <section className="relative h-44 shrink-0 sm:h-56 lg:sticky lg:top-0 lg:h-svh lg:flex-[1.15]">
        <SolarScene hour={6.4} className="scene-band scene-full-lg absolute inset-0" />
        <div className="relative flex flex-col gap-8 p-5 lg:gap-[12svh] lg:p-12">
          <Link to="/" className="w-fit rounded-lg">
            <Logo className="text-white" />
          </Link>
          <p className="hidden max-w-[15ch] font-heading text-5xl leading-[1.08] font-medium tracking-tight text-balance text-white lg:block">
            Your whole solar company, in one calm place
          </p>
        </div>
      </section>

      <main className="flex flex-1 flex-col bg-card px-6 py-9 sm:items-center sm:justify-center">
        <div className="w-full max-w-sm">{children}</div>
      </main>
    </div>
  )
}
