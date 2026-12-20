import { useEffect, useImperativeHandle, useRef, type Ref } from 'react'
import { startSolarField, type SolarField } from '@/lib/solar-field'
import { cn } from '@/lib/utils'

export type SolarSceneHandle = Pick<SolarField, 'set'>

/**
 * A flight over a solar farm at any time of day. The parent can move the time
 * through the ref, which never re-renders React. If the browser cannot draw it,
 * the plain sunrise behind the canvas is shown.
 */
export function SolarScene({
  hour,
  className,
  ref,
}: {
  /** Time of day when the scene opens, e.g. 6.5 = 06:30. */
  hour: number
  className?: string
  ref?: Ref<SolarSceneHandle>
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const field = useRef<SolarField | null>(null)

  useEffect(() => {
    if (canvas.current) field.current = startSolarField(canvas.current, hour)
    return () => {
      field.current?.stop()
      field.current = null
    }
    // The opening hour only; later changes go through set() below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => field.current?.set(hour), [hour])

  useImperativeHandle(ref, () => ({ set: (next, lift) => field.current?.set(next, lift) }), [])

  return (
    <div
      aria-hidden="true"
      className={cn('overflow-hidden bg-linear-to-b from-[#1f3f68] via-[#5f7f9f] to-[#d9a273]', className)}
    >
      <canvas ref={canvas} className="block size-full" />
    </div>
  )
}
