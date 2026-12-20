import { lightAt } from './daylight'
import { FRAGMENT, VERTEX } from './solar-field-shader'

const FLIGHT_SPEED = 1.5 // metres per second
const MIN_QUALITY = 0.6

export type SolarField = {
  /** Time of day, and how far the camera has risen (0 to 1). */
  set: (hour: number, lift?: number) => void
  stop: () => void
}

/**
 * Draws a solar farm on a canvas, seen from a drone that flies slowly over the
 * rows. The graphics card works out every pixel, so there are no image files.
 * Returns null when the browser cannot do this.
 */
export function startSolarField(canvas: HTMLCanvasElement, hour: number): SolarField | null {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' })
  if (!gl) return null

  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.error('Solar scene:', gl.getProgramInfoLog(program))
    return null
  }
  gl.useProgram(program)

  const places = new Map<string, WebGLUniformLocation | null>()
  const at = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name))
    return places.get(name) ?? null
  }
  const number = (name: string, value: number) => gl.uniform1f(at(name), value)
  const color = (name: string, c: number[], k = 1) =>
    gl.uniform3f(at(name), c[0] ** 2.2 * k, c[1] ** 2.2 * k, c[2] ** 2.2 * k)

  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const target = { hour, lift: 0, look: 0 }
  const now = { ...target }
  let quality = 1
  let seconds = 0
  let last = 0
  let slow = 0
  let frame = 0
  let visible = true

  const draw = () => {
    const ratio = Math.min(window.devicePixelRatio, 1.5) * quality
    const width = Math.max(1, Math.round(canvas.clientWidth * ratio))
    const height = Math.max(1, Math.round(canvas.clientHeight * ratio))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    gl.viewport(0, 0, width, height)

    const light = lightAt(now.hour)
    const aspect = width / height
    const focal = aspect > 2.6 ? 2.1 : aspect < 0.8 ? 1.15 : 1.25
    // On phones the sun stays at the right, clear of the words and the button.
    const side = ((aspect < 0.8 ? Math.max(light.side, 0.72) : light.side) * aspect) / 2 / focal
    const flat = Math.cos(light.elevation) / Math.hypot(side, 1)
    gl.uniform3f(at('uSun'), side * flat, Math.sin(light.elevation), flat)
    gl.uniform2f(at('uSize'), width, height)
    number('uFocal', focal)
    // Where the horizon sits, from the bottom. Lower on phones: the words need the sky.
    number('uHorizon', aspect < 0.8 ? 0.34 : 0.4)
    number('uHeight', 4.6 + now.lift * 4.5)
    number('uLook', now.look)
    number('uTravel', seconds * FLIGHT_SPEED)
    number('uTime', seconds)
    number('uStrength', light.strength)
    number('uAmbient', light.ambient)
    number('uStars', light.stars)
    number('uClouds', light.clouds)
    number('uMoon', light.moon ? 1 : 0)
    color('uTop', light.top)
    color('uMiddle', light.middle)
    color('uLow', light.horizon)
    color('uGlow', light.glow)
    color('uDirect', light.direct)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  const loop = (time: number) => {
    const delta = last ? (time - last) / 1000 : 0
    last = time
    seconds += Math.min(delta, 0.1)
    // Glide towards the target instead of jumping to it.
    const ease = 1 - Math.exp(-Math.min(delta, 0.1) * 7)
    now.hour += (target.hour - now.hour) * ease
    now.lift += (target.lift - now.lift) * ease
    now.look += (target.look - now.look) * ease * 0.35
    // On a slow computer, draw fewer pixels rather than stutter. The first
    // seconds do not count: every page is busy while it loads.
    const late = delta > 0.026 && delta < 1 && seconds > 2
    slow = late ? slow + 1 : Math.max(0, slow - 1)
    if (slow > 40 && quality > MIN_QUALITY) {
      quality = Math.max(MIN_QUALITY, quality * 0.8)
      slow = 0
    }
    draw()
    frame = requestAnimationFrame(loop)
  }

  const wake = () => {
    cancelAnimationFrame(frame)
    last = 0
    if (!visible) return
    if (still) {
      Object.assign(now, target)
      frame = requestAnimationFrame(draw)
    } else frame = requestAnimationFrame(loop)
  }

  // No work while the scene is off the screen.
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    wake()
  })
  watcher.observe(canvas)
  const resizer = new ResizeObserver(() => still && wake())
  resizer.observe(canvas)
  const onMove = (event: PointerEvent) => {
    if (!still && event.pointerType === 'mouse') target.look = event.clientX / window.innerWidth - 0.5
  }
  window.addEventListener('pointermove', onMove, { passive: true })

  return {
    set(nextHour, lift = 0) {
      target.hour = nextHour
      target.lift = lift
      if (still) wake()
    },
    stop() {
      cancelAnimationFrame(frame)
      watcher.disconnect()
      resizer.disconnect()
      window.removeEventListener('pointermove', onMove)
      gl.deleteProgram(program)
    },
  }
}
