// The light at each time of day. lightAt() blends between the two nearest
// entries; solar-field.ts turns the result into the 3D scene.

// Colours: top of the sky, middle, horizon, glow around the sun, sunlight (or moonlight).
// prettier-ignore
const LIGHT: { hour: number; colors: string[]; sun: number; ambient: number; stars: number; clouds: number }[] = [
  { hour: 4.8,  sun: 0,    ambient: 0.10, stars: 1,   clouds: 0.35, colors: ['#060b18', '#0d1a30', '#24344d', '#5a4a4a', '#ff9a5c'] },
  { hour: 5.6,  sun: 0.05, ambient: 0.22, stars: 0.4, clouds: 0.5,  colors: ['#12233f', '#33496a', '#b9785a', '#e07a3f', '#ff9a5c'] },
  { hour: 6.4,  sun: 0.75, ambient: 0.42, stars: 0,   clouds: 0.6,  colors: ['#1f3f68', '#5f7f9f', '#eab27c', '#ff9d4d', '#ffb777'] },
  { hour: 8.5,  sun: 1.5,  ambient: 0.75, stars: 0,   clouds: 0.6,  colors: ['#1f5590', '#6299c8', '#c9dae3', '#ffdca6', '#ffe6c4'] },
  { hour: 12,   sun: 2.0,  ambient: 0.95, stars: 0,   clouds: 0.65, colors: ['#17508f', '#4f90c9', '#b9d3e4', '#fff3dc', '#fff6e8'] },
  { hour: 15,   sun: 1.8,  ambient: 0.85, stars: 0,   clouds: 0.65, colors: ['#1d5491', '#6097c6', '#cfdbdd', '#ffe6bd', '#ffecd0'] },
  { hour: 17.6, sun: 1.0,  ambient: 0.5,  stars: 0,   clouds: 0.65, colors: ['#1f3f68', '#6d8299', '#f0b277', '#ff9442', '#ffb069'] },
  { hour: 18.8, sun: 0.1,  ambient: 0.26, stars: 0.2, clouds: 0.6,  colors: ['#111f3a', '#3d4a68', '#b9745f', '#d9683c', '#ff8a50'] },
  { hour: 19.4, sun: 0,    ambient: 0.7,  stars: 0.6, clouds: 0.45, colors: ['#0a1428', '#1d2c48', '#54465a', '#6a4a52', '#a9c0e6'] },
  { hour: 20.2, sun: 0.9,  ambient: 1.9,  stars: 1,   clouds: 0.35, colors: ['#050a16', '#0c182d', '#1f3049', '#31486b', '#a9c0e6'] },
  { hour: 26,   sun: 0.9,  ambient: 1.9,  stars: 1,   clouds: 0.35, colors: ['#050a16', '#0c182d', '#1f3049', '#31486b', '#a9c0e6'] },
  { hour: 27.6, sun: 0,    ambient: 1.1,  stars: 1,   clouds: 0.35, colors: ['#050a16', '#0c182d', '#1f3049', '#0c182d', '#a9c0e6'] },
  { hour: 28.8, sun: 0,    ambient: 0.10, stars: 1,   clouds: 0.35, colors: ['#060b18', '#0d1a30', '#24344d', '#5a4a4a', '#ff9a5c'] },
]

const SUNRISE = 5.7
const SUNSET = 18.9
const MOONRISE = 19.4
const MOONSET = 27.6 // 03:36 the next day
const FIRST = LIGHT[0].hour

const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** '#rrggbb' to three numbers from 0 to 1. */
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)

/** What the sky looks like at this hour (6.5 = 06:30; 30.5 is 06:30 the next day). */
export function lightAt(hour: number) {
  // Hours after midnight belong to the night before: 02:00 is 26.
  let h = hour % 24
  if (h < FIRST) h += 24
  const next = Math.max(1, LIGHT.findIndex((entry) => entry.hour >= h))
  const a = LIGHT[next - 1]
  const b = LIGHT[next]
  const t = (h - a.hour) / (b.hour - a.hour)
  const colors = a.colors.map((color, i) => {
    const from = rgb(color)
    const to = rgb(b.colors[i])
    return from.map((value, c) => mix(value, to[c], t))
  })

  // The sun climbs from the horizon, peaks at midday and sets further right.
  const day = (h - SUNRISE) / (SUNSET - SUNRISE)
  const moon = h >= MOONRISE && h < MOONSET
  return {
    top: colors[0],
    middle: colors[1],
    horizon: colors[2],
    glow: colors[3],
    direct: colors[4],
    strength: mix(a.sun, b.sun, t),
    ambient: mix(a.ambient, b.ambient, t),
    stars: mix(a.stars, b.stars, t),
    clouds: mix(a.clouds, b.clouds, t),
    moon,
    /** Height above the horizon in radians. */
    elevation: moon ? 0.24 : Math.sin(day * Math.PI) * 0.95 - 0.015,
    /** Left to right position: 0 is the middle of the picture, 1 the right edge. */
    side: moon ? 0.8 : mix(0.2, 0.62, Math.min(1, Math.max(0, day))),
  }
}

export type Light = ReturnType<typeof lightAt>

/** 6.5 -> "06:30" */
export function clock(hour: number) {
  const minutes = Math.round(hour * 60)
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}
