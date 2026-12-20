import { useId } from 'react'
import { APP_NAME } from '@/lib/brand'
import { cn } from '@/lib/utils'

/** The sun coming up over a solar panel. */
export function SunMark({ className }: { className?: string }) {
  const id = useId()
  return (
    <svg aria-hidden="true" viewBox="0 0 28 28" className={cn('size-8', className)}>
      <defs>
        <linearGradient id={`${id}sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#33408f" />
          <stop offset=".6" stopColor="#b4557f" />
          <stop offset="1" stopColor="#ff9d6b" />
        </linearGradient>
        <clipPath id={`${id}tile`}>
          <rect width="28" height="28" rx="7" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}tile)`}>
        <rect width="28" height="28" fill={`url(#${id}sky)`} />
        <circle cx="14" cy="16" r="6" fill="#ffd466" />
        <path d="M0 19h28v9H0z" fill="#17153b" />
        <path d="M9 21.5h10M6.5 24.8h15M14 19v9" stroke="#8f9be0" strokeWidth="1.1" />
      </g>
    </svg>
  )
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn('flex items-center gap-2.5 text-foreground', className)}>
      <SunMark />
      <span className="font-heading text-lg font-semibold">{APP_NAME}</span>
    </span>
  )
}
