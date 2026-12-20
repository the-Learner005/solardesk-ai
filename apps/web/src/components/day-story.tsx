import { Check, Pause, Phone, Play } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { SolarScene, type SolarSceneHandle } from '@/components/solar-scene'
import { clock } from '@/lib/daylight'
import { cn } from '@/lib/utils'
import './day-story.css'

/** One working day at a solar company. Each step plays from its hour to the next one's. */
const STEPS: {
  from: number
  seconds: number
  title: string
  text: string
  /** True when this part of the app already works. */
  ready?: boolean
  example: ReactNode
}[] = [
  {
    from: 5.4,
    seconds: 8,
    title: 'A customer calls',
    text: 'Save their name, number and address, and give them to someone on your team.',
    example: (
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-full bg-primary/25">
          <Phone className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">Kamran Malik</p>
          <p className="text-sm text-muted-foreground">Wants 10 kW for his house</p>
        </div>
        <span className="shrink-0 rounded-full bg-secondary px-3 py-1 text-sm">For Ali</span>
      </div>
    ),
  },
  {
    from: 9.5,
    seconds: 8,
    title: 'The quotation goes out',
    text: 'Pick items from your own price list. The totals are worked out for you.',
    example: (
      <dl className="flex flex-col gap-2 text-sm">
        <Line label="Solar panels, 18 × 585 W" value="Rs 421,200" />
        <Line label="Hybrid inverter, 10 kW" value="Rs 385,000" />
        <Line label="Structure and wiring" value="Rs 236,000" />
        <div className="border-t border-border pt-2 text-base font-semibold">
          <Line label="Total" value="Rs 1,042,200" strong />
        </div>
      </dl>
    ),
  },
  {
    from: 12.5,
    seconds: 8,
    title: 'Your crew is on the roof',
    text: 'The office sees what is done without calling the site.',
    example: (
      <ol className="grid grid-cols-4 gap-2 text-sm">
        {['Structure', 'Panels', 'Inverter', 'Net meter'].map((step, i) => (
          <li key={step} className="flex flex-col gap-2">
            <span className="h-2 overflow-hidden rounded-full bg-secondary">
              {i < 2 && <span className="story-fill block h-full rounded-full bg-primary" />}
            </span>
            <span className={i < 2 ? 'font-semibold' : 'text-muted-foreground'}>{step}</span>
          </li>
        ))}
      </ol>
    ),
  },
  {
    from: 15.5,
    seconds: 8,
    title: 'A payment comes in',
    text: 'You always know who still owes you, and how much.',
    example: (
      <>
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
          <div className="story-fill h-full w-[58%] rounded-full bg-success" />
        </div>
      </>
    ),
  },
  {
    from: 18,
    seconds: 12,
    ready: true,
    title: 'Everyone sees only their part',
    text: 'Each person gets their own login and role.',
    example: (
      <ul className="flex flex-col gap-2 text-sm">
        {['Your own company space', 'A login and role for each person', 'Other companies never see your data'].map((item) => (
          <li key={item} className="flex items-center gap-2.5">
            <Check className="size-4 shrink-0 text-success" />
            {item}
          </li>
        ))}
      </ul>
    ),
  },
]
const DAY_START = STEPS[0].from
/** Choosing a step by hand starts it here, in the light that suits it. */
const CHOSEN_AT = 0.35

/**
 * The solar farm with a card that changes by itself as the day passes. Fills
 * its parent. Visitors can pause it or choose a card.
 */
export function DayStory({ children }: { children?: ReactNode }) {
  const scene = useRef<SolarSceneHandle>(null)
  const root = useRef<HTMLDivElement>(null)
  // The exact position lives outside React: it changes on every frame.
  const position = useRef({ day: 0, step: 0, progress: 0 })
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(
    () => !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  function show() {
    const { day, step: i, progress } = position.current
    const from = STEPS[i].from
    const to = STEPS[i + 1]?.from ?? DAY_START + 24
    const hour = from + (to - from) * progress
    // Days keep counting up, so the sky never runs backwards at midnight.
    const lift = 0.3 * (1 - Math.cos(((hour - DAY_START) / 24) * Math.PI * 2))
    scene.current?.set(day * 24 + hour, lift)
    root.current?.style.setProperty('--progress', String(progress))
    root.current?.querySelectorAll('[data-clock]').forEach((el) => {
      el.textContent = clock(hour % 24)
    })
  }

  useEffect(() => {
    if (!playing) {
      if (position.current.progress === 0) position.current.progress = CHOSEN_AT
      show()
      return
    }
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const at = position.current
      at.progress += Math.min(now - last, 100) / 1000 / STEPS[at.step].seconds
      last = now
      if (at.progress >= 1) {
        at.progress = 0
        at.step = (at.step + 1) % STEPS.length
        if (at.step === 0) at.day += 1
        setStep(at.step)
      }
      show()
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [playing])

  function choose(next: number) {
    position.current = { ...position.current, step: next, progress: CHOSEN_AT }
    setStep(next)
    show()
  }

  return (
    <div ref={root} className="absolute inset-0">
      <SolarScene ref={scene} hour={DAY_START} className="absolute inset-0" />
      {/* Darkens the sky behind the headline, and the ground behind the phone text. */}
      <div className="absolute inset-0 bg-linear-to-t from-night/85 via-night/35 to-night/30 lg:bg-linear-to-b lg:from-night/55 lg:via-night/10 lg:to-transparent" />

      <div className="relative flex h-full flex-col p-5 pb-9 text-white lg:p-[clamp(1.5rem,5svh,3rem)]">
        {children}
        <p className="mt-[5svh] hidden max-w-[16ch] font-heading text-[clamp(2.1rem,6.4svh,3.7rem)] leading-[1.05] font-medium tracking-tight text-balance lg:block">
          Run your solar business from one place
        </p>

        <div className="mt-auto grid lg:mt-[4svh] lg:max-w-md">
          {STEPS.map((item, i) => (
            <article
              key={item.title}
              data-active={i === step}
              aria-hidden={i !== step}
              className="story-step self-end lg:self-start lg:rounded-2xl lg:bg-card lg:p-6 lg:text-card-foreground lg:shadow-2xl lg:shadow-night/40"
            >
              <div className="flex items-center justify-between gap-3 text-sm">
                <span data-clock className="font-heading font-semibold text-primary tabular-nums lg:text-link" />
                <span className={cn('hidden lg:inline', item.ready ? 'font-medium text-success' : 'text-muted-foreground')}>
                  {item.ready ? 'Ready to use' : 'Coming soon'}
                </span>
              </div>
              <h2 className="mt-1 text-xl font-medium tracking-tight lg:mt-2 lg:text-2xl">{item.title}</h2>
              <p className="mt-1 text-sm text-white/90 lg:mt-2 lg:text-base lg:text-muted-foreground">{item.text}</p>
              <div className="mt-4 hidden rounded-xl bg-background p-4 lg:block">{item.example}</div>
            </article>
          ))}
        </div>

        <div className="mt-2 -mb-2 flex w-fit items-center gap-1 lg:mt-4 lg:rounded-full lg:bg-night/55 lg:pr-1 lg:pl-3">
          {STEPS.map((item, i) => (
            <button
              key={item.title}
              type="button"
              onClick={() => choose(i)}
              aria-label={item.title}
              aria-current={i === step}
              className="flex h-8 items-center rounded px-1 outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <span className={cn('h-1 overflow-hidden rounded-full bg-white/45 transition-[width] duration-500', i === step ? 'w-9' : 'w-4')}>
                {i === step && <span className="story-progress block h-full rounded-full bg-primary" />}
              </span>
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPlaying((on) => !on)}
            aria-label={playing ? 'Pause the day' : 'Play the day'}
            className="ml-1 flex size-8 items-center justify-center rounded-full text-white outline-none hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white"
          >
            {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          </button>
        </div>
      </div>
    </div>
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
