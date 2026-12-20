import { useLayoutEffect, useRef, type Ref } from 'react'
import { applyHour } from '@/lib/daylight'
import { cn } from '@/lib/utils'
import './solar-scene.css'

/**
 * A house with solar panels, drawn at any time of day. Every colour and the
 * sun's position come from CSS variables set by applyHour(), so changing the
 * time never re-renders React.
 */
export function SolarScene({
  hour,
  className,
  ref,
}: {
  /** Fixed time of day. Leave out when the parent calls applyHour itself. */
  hour?: number
  className?: string
  ref?: Ref<HTMLDivElement>
}) {
  const own = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    if (hour !== undefined && own.current) applyHour(own.current, hour)
  }, [hour])

  return (
    <div ref={ref ?? own} aria-hidden="true" className={cn('solar-scene relative', className)}>
      <div className="scene-stars" />
      <div className="scene-sun" />
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMaxYMax slice" className="scene-land">
        <defs>
          <pattern id="cells" width="22" height="22" patternUnits="userSpaceOnUse">
            <path d="M22 0H0V22" fill="none" stroke="#fff" strokeOpacity=".28" strokeWidth="1.4" />
          </pattern>
          <linearGradient id="glint">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset=".5" stopColor="#fff" stopOpacity=".75" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <clipPath id="panel-left">
            <path d="M1096 574 1126 500H1226L1204 574Z" />
          </clipPath>
          <clipPath id="panel-right">
            <path d="M1218 574 1240 500H1340L1326 574Z" />
          </clipPath>
        </defs>

        <g className="scene-clouds" fill="#fff">
          <path d="M1290 170a24 24 0 0 1 42-16 34 34 0 0 1 62 6 21 21 0 0 1 16 34h-108a18 18 0 0 1-12-24Z" />
          <path d="M900 130a30 30 0 0 1 52-20 42 42 0 0 1 78 8 26 26 0 0 1 20 42H916a22 22 0 0 1-16-30Z" />
          <path d="M720 290a20 20 0 0 1 35-13 28 28 0 0 1 52 5 17 17 0 0 1 13 28h-90a15 15 0 0 1-10-20Z" />
        </g>

        <Land fill="var(--hill-far)" d="M0 640c130-70 250-84 390-40s240 24 370-22 260-34 380 12 210 20 300-12v322H0Z" />
        <Land fill="var(--hill-mid)" d="M0 716c180-66 330-48 500-8s310 14 470-28 320-20 470 14v206H0Z" />

        {/* A small solar field on the left hill */}
        <g stroke="var(--panel-edge)" strokeWidth="2" fill="var(--panel)">
          {[0, 1, 2, 3, 4].map((i) => (
            <path key={i} d={`M${150 + i * 92} ${738 - i * 2}l16-34h64l-12 34Z`} />
          ))}
          {[0, 1, 2, 3].map((i) => (
            <path key={i} d={`M${206 + i * 112} 788l20-42h78l-15 42Z`} />
          ))}
        </g>

        <Land fill="var(--ground)" d="M0 812c240-26 460-20 700-6s500-34 740-20v114H0Z" />

        {/* Tree */}
        <g>
          <path d="M1003 800c4-40 2-62 0-92" stroke="var(--trunk)" strokeWidth="9" fill="none" strokeLinecap="round" />
          <g className="scene-tree" fill="var(--leaf)">
            <circle cx="1002" cy="680" r="42" />
            <circle cx="972" cy="706" r="30" />
            <circle cx="1034" cy="708" r="31" />
          </g>
        </g>

        {/* House */}
        <path fill="var(--wall)" d="M1080 628h270v178h-270Z" />
        <path fill="var(--wall-shade)" d="M1080 628h62v178h-62Z" />
        <path fill="var(--trim)" d="M1068 612h294v18h-294Z" />
        <g className="scene-windows">
          <rect x="1166" y="662" width="52" height="46" rx="3" />
          <rect x="1288" y="662" width="40" height="46" rx="3" />
          <rect x="1097" y="664" width="26" height="42" rx="3" />
        </g>
        <path d="M1192 662v46M1308 662v46M1110 664v42" stroke="var(--trim)" strokeWidth="3" />
        <path fill="var(--door)" d="M1236 700h36v106h-36Z" />
        <circle cx="1265" cy="756" r="2.6" fill="#ffd466" />

        {/* Raised panels on the flat roof */}
        <g stroke="var(--trim)" strokeWidth="5" strokeLinecap="round">
          <path d="M1112 574v38M1194 574v38M1232 574v38M1316 574v38M1150 520v92M1268 520v92" />
        </g>
        {[
          { id: 'panel-left', d: 'M1096 574 1126 500H1226L1204 574Z' },
          { id: 'panel-right', d: 'M1218 574 1240 500H1340L1326 574Z' },
        ].map((panel) => (
          <g key={panel.id}>
            <path d={panel.d} fill="var(--panel)" />
            <g clipPath={`url(#${panel.id})`}>
              <rect className="scene-glint" x="1000" y="490" width="90" height="100" fill="url(#glint)" />
              <rect x="1080" y="490" width="280" height="100" fill="url(#cells)" />
            </g>
            <path d={panel.d} fill="none" stroke="var(--panel-edge)" strokeWidth="4" strokeLinejoin="round" />
          </g>
        ))}

        {/* Power running from the roof to the meter */}
        <path className="scene-wire" d="M1338 574h24v120" />
        <rect x="1350" y="694" width="24" height="32" rx="4" fill="var(--trim)" />
        <circle className="scene-meter" cx="1362" cy="706" r="5" />
      </svg>
    </div>
  )
}

/** A hill, plus its mirror image to the left so very wide strips have no edge. */
function Land({ fill, d }: { fill: string; d: string }) {
  return (
    <g fill={fill}>
      <path d={d} />
      <path d={d} transform="translate(1 0) scale(-1 1)" />
    </g>
  )
}
