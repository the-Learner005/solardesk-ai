import { cn } from '@/lib/utils'

export function SunMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 28 28" className={cn('size-6', className)}>
      <circle cx="14" cy="14" r="6" fill="#f5b400" />
      <g stroke="#f5b400" strokeWidth="1.8" strokeLinecap="round">
        <path d="M14 2v3" />
        <path d="M14 23v3" />
        <path d="M2 14h3" />
        <path d="M23 14h3" />
        <path d="M5.5 5.5l2.1 2.1" />
        <path d="M20.4 20.4l2.1 2.1" />
        <path d="M5.5 22.5l2.1-2.1" />
        <path d="M20.4 7.6l2.1-2.1" />
      </g>
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5', className)}>
      <SunMark />
      <span className="font-heading text-base font-semibold tracking-wide text-foreground">
        SolarDesk
      </span>
    </span>
  )
}
