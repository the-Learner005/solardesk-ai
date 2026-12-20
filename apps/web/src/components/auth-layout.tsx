import type { ReactNode } from 'react'
import { Outlet } from 'react-router'
import { DayStory } from './day-story'
import { Logo } from './logo'

/**
 * The first screen of the app. The form stays still while the day plays beside
 * it (above it on phones). Used as a route, moving between sign in and sign up
 * changes only the form.
 */
export function AuthLayout({ children }: { children?: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-night lg:h-svh lg:flex-row">
      <section className="relative min-h-60 flex-1">
        <DayStory>
          <Logo className="text-white" />
        </DayStory>
      </section>

      <main className="relative -mt-4 flex shrink-0 flex-col rounded-t-2xl bg-card px-6 pt-7 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:items-center lg:mt-0 lg:w-[clamp(26rem,36vw,34rem)] lg:overflow-y-auto lg:rounded-none lg:py-8">
        <div className="w-full max-w-sm lg:my-auto">{children ?? <Outlet />}</div>
      </main>
    </div>
  )
}
