import { ArrowDown, ArrowRight, Check, Phone } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from '@/components/logo'
import { SolarScene } from '@/components/solar-scene'
import { APP_NAME } from '@/lib/brand'
import { applyHour, clock, energySoFar } from '@/lib/daylight'
import './home-page.css'

const BEFORE_SUNRISE = 5
const SUNRISE_MS = 3200

/**
 * The public homepage: one working day at a solar company. The sun rises when
 * the page opens; scrolling then moves the day on, so each chapter is read in
 * its own light. Every section says its time in data-hour.
 */
export function HomePage() {
  const page = useRef<HTMLDivElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const time = useRef<HTMLSpanElement>(null)
  const energy = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const sections = [...(page.current?.querySelectorAll<HTMLElement>('[data-hour]') ?? [])]
    let frame = 0

    const show = (hour: number) => {
      if (scene.current) applyHour(scene.current, hour)
      if (time.current) time.current.textContent = clock(hour)
      if (energy.current) energy.current.textContent = energySoFar(hour).toFixed(1)
    }

    /** The hour for the scroll position: blends between the two nearest sections. */
    const hourAtScroll = () => {
      const middle = window.innerHeight / 2
      const stops = sections.map((el) => {
        const box = el.getBoundingClientRect()
        return { at: box.top + box.height / 2, hour: Number(el.dataset.hour) }
      })
      const next = stops.findIndex((stop) => stop.at >= middle)
      if (next === 0) return stops[0].hour
      if (next === -1) return stops[stops.length - 1].hour
      const a = stops[next - 1]
      const b = stops[next]
      return a.hour + ((b.hour - a.hour) * (middle - a.at)) / (b.at - a.at)
    }

    // The opening sunrise. It ends at the scroll position's hour, so scrolling
    // during the animation never makes the sky jump.
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const start = performance.now()
    let rising = !still
    const rise = (now: number) => {
      const t = Math.min(1, (now - start) / SUNRISE_MS)
      const eased = 1 - (1 - t) ** 3
      show(BEFORE_SUNRISE + (hourAtScroll() - BEFORE_SUNRISE) * eased)
      if (t < 1) frame = requestAnimationFrame(rise)
      else rising = false
    }

    const onScroll = () => {
      if (rising) return
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => show(hourAtScroll()))
    }

    show(still ? hourAtScroll() : BEFORE_SUNRISE)
    if (rising) frame = requestAnimationFrame(rise)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <div ref={page} className="relative bg-night">
      <div className="sticky top-0 h-svh">
        <SolarScene ref={scene} className="home-scene h-full" />
        <p
          aria-hidden="true"
          className="absolute right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] rounded-full bg-night/75 px-4 py-2 text-sm text-white tabular-nums sm:right-8"
        >
          <span ref={time} className="font-heading font-semibold" />
          <span className="text-white/75">
            {' '}
            · a 10 kW roof has made <span ref={energy} /> kWh
          </span>
        </p>
      </div>

      <div className="relative -mt-[100svh]">
        <header className="absolute inset-x-0 top-0 z-10">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-4 sm:px-10">
            <Logo className="text-white" />
            <Link
              to="/login"
              className="flex h-11 items-center rounded-full px-4 font-medium text-white hover:bg-white/15"
            >
              Sign in
            </Link>
          </div>
        </header>

        <main>
          <section data-hour="6.4" className="mx-auto flex min-h-svh max-w-7xl flex-col px-5 pt-28 sm:px-10 sm:pt-[17svh]">
            <h1 className="home-rise max-w-[13ch] text-[clamp(2.6rem,6.4vw,5.4rem)] leading-[1.02] font-medium tracking-tight text-balance text-white">
              A good day on the roof starts here
            </h1>
            <p className="home-rise mt-5 max-w-[40ch] text-lg text-white [animation-delay:120ms]">
              {APP_NAME} keeps your customers, quotations, installations and payments in one place,
              from the first call to the last rupee.
            </p>
            <div className="home-rise mt-8 flex flex-wrap items-center gap-3 [animation-delay:240ms]">
              <PrimaryLink />
              <a
                href="#morning"
                className="hidden h-12 items-center gap-2 rounded-full px-4 font-medium text-white sm:flex hover:bg-white/15"
              >
                See the day <ArrowDown className="size-4" />
              </a>
            </div>
          </section>

          <Chapter
            id="morning"
            hour={8.5}
            title="A customer calls"
            text="Save their name, number and address while you talk. Give them to someone on your team, so nobody is forgotten."
          >
            <div className="flex items-center gap-3">
              <span className="flex size-10 items-center justify-center rounded-full bg-primary/25">
                <Phone className="size-4.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-semibold">Kamran Malik</p>
                <p className="text-sm text-muted-foreground">Wants 10 kW for his house</p>
              </div>
              <span className="rounded-full bg-secondary px-3 py-1 text-sm">For Ali</span>
            </div>
          </Chapter>

          <Chapter
            hour={11}
            title="The quotation goes out"
            text="Pick the panels, inverter and structure from your own price list. The totals are worked out for you, and the PDF is ready to send."
          >
            <dl className="flex flex-col gap-2 text-sm">
              <Line label="Solar panels, 18 × 585 W" value="Rs 421,200" />
              <Line label="Hybrid inverter, 10 kW" value="Rs 385,000" />
              <Line label="Raised structure and wiring" value="Rs 236,000" />
              <div className="mt-1 border-t border-border pt-3 text-base font-semibold">
                <Line label="Total" value="Rs 1,042,200" strong />
              </div>
            </dl>
          </Chapter>

          <Chapter
            hour={14}
            title="Your crew is on the roof"
            text="Follow each installation step by step. The office knows what is done without calling the site."
          >
            <ol className="grid grid-cols-4 gap-2 text-xs sm:text-sm">
              {['Structure', 'Panels', 'Inverter', 'Net meter'].map((step, i) => (
                <li key={step} className="flex flex-col gap-2">
                  <span className={i < 2 ? 'h-2 rounded-full bg-primary' : 'h-2 rounded-full bg-secondary'} />
                  <span className={i < 2 ? 'font-semibold' : 'text-muted-foreground'}>{step}</span>
                </li>
              ))}
            </ol>
          </Chapter>

          <Chapter
            hour={17.4}
            title="A payment comes in"
            text="Record cash or bank transfers, even part payments. You always know who still owes you, and how much."
          >
            <div className="flex items-end justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Received
                <span className="block font-heading text-2xl font-semibold text-success">Rs 600,000</span>
              </p>
              <p className="text-right text-sm text-muted-foreground">
                Still to come
                <span className="block font-heading text-lg font-medium text-foreground">Rs 442,200</span>
              </p>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
              <div className="h-full w-[58%] rounded-full bg-success" />
            </div>
          </Chapter>

          <Chapter
            ready
            hour={18.9}
            title="Everyone sees only their part"
            text="Give each person their own login and role. If you run more than one company, switch between them with one account."
          >
            <ul className="flex flex-col gap-2.5 text-sm">
              {['Your own company space', 'A login and role for each person', 'Other companies never see your data'].map((item) => (
                <li key={item} className="flex items-center gap-2.5">
                  <Check className="size-4 shrink-0 text-success" />
                  {item}
                </li>
              ))}
            </ul>
          </Chapter>

          <section
            data-hour="20.2"
            className="mx-auto flex min-h-svh max-w-7xl flex-col items-start px-5 pt-[16svh] sm:px-10"
          >
            <h2 className="max-w-[14ch] text-[clamp(2.2rem,5vw,4.2rem)] leading-[1.05] font-medium tracking-tight text-balance text-white">
              The sun is back in a few hours
            </h2>
            <p className="mt-4 mb-8 max-w-[38ch] text-lg text-white/85">
              Set up your company tonight and start tomorrow organised.
            </p>
            <PrimaryLink />
          </section>
        </main>
      </div>
    </div>
  )
}

function PrimaryLink() {
  return (
    <Link
      to="/signup"
      className="group flex h-12 items-center gap-2 rounded-full bg-primary px-6 font-semibold text-primary-foreground transition-colors hover:bg-[#ffc65c]"
    >
      Create your workspace
      <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
    </Link>
  )
}

function Chapter({
  id,
  hour,
  title,
  text,
  ready,
  children,
}: {
  id?: string
  hour: number
  title: string
  text: string
  /** True when this part of the app already works. */
  ready?: boolean
  children: ReactNode
}) {
  return (
    <section
      id={id}
      data-hour={hour}
      className="mx-auto flex min-h-[115svh] max-w-7xl flex-col justify-start px-4 pt-[14svh] sm:px-10 md:justify-center md:pt-0"
    >
      <article className="home-card w-full max-w-md rounded-3xl bg-card p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3 text-sm">
          <span className="font-heading font-semibold text-link tabular-nums">{clock(hour)}</span>
          <span className={ready ? 'font-medium text-success' : 'text-muted-foreground'}>
            {ready ? 'Ready to use' : 'Coming soon'}
          </span>
        </div>
        <h2 className="mt-3 text-3xl leading-tight font-medium tracking-tight">{title}</h2>
        <p className="mt-3 text-muted-foreground">{text}</p>
        <div className="mt-6 rounded-2xl bg-background p-4">{children}</div>
      </article>
    </section>
  )
}

function Line({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className={strong ? undefined : 'text-muted-foreground'}>{label}</dt>
      <dd className="shrink-0 tabular-nums">{value}</dd>
    </div>
  )
}
