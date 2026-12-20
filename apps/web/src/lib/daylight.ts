// The light at each time of day. applyHour() blends between the two nearest
// entries and writes the result as CSS variables for SolarScene.

const COLORS = [
  '--sky-top', '--sky-mid', '--sky-low', '--hill-far', '--hill-mid', '--ground',
  '--wall', '--wall-shade', '--trim', '--door', '--glass', '--leaf', '--trunk',
  '--panel', '--panel-edge', '--sun',
] as const

// prettier-ignore
const LIGHT: { hour: number; colors: string[]; stars: number; lights: number; clouds: number; power: number }[] = [
  { hour: 4.8, stars: 1, lights: 0.5, clouds: 0, power: 0, colors: ['#0f1033', '#2b2256', '#5b3470', '#2a2456', '#1f1b48', '#151338', '#37305f', '#2c2650', '#211c44', '#1b173a', '#1a1a3d', '#1d2145', '#15132f', '#191a44', '#3f3d78', '#ff7a5a'] },
  { hour: 5.6, stars: 0.5, lights: 0.4, clouds: 0.08, power: 0, colors: ['#23256a', '#6a3f88', '#e8746f', '#4c3570', '#33295d', '#221d4a', '#6a4d80', '#553e70', '#39305f', '#2e2650', '#3a3566', '#2b2c58', '#221b3d', '#232560', '#5c58a0', '#ff8f5e'] },
  { hour: 6.4, stars: 0, lights: 0.15, clouds: 0.3, power: 0.25, colors: ['#33408f', '#a3568f', '#ffb27a', '#835a86', '#564a78', '#37335f', '#c98f95', '#a8758a', '#5d4b78', '#7a3f5e', '#8d7fa8', '#454a6c', '#3a2c48', '#2b3480', '#8f9be0', '#ffc766'] },
  { hour: 8.5, stars: 0, lights: 0, clouds: 0.65, power: 0.6, colors: ['#3567b4', '#8fb4de', '#ffe3b5', '#93a8bd', '#6b9184', '#487563', '#f3dfcb', '#dbc2b1', '#6d6689', '#b04a63', '#a9cbe4', '#4f8a5f', '#5b4538', '#27429a', '#b9c9f5', '#ffdc7c'] },
  { hour: 12, stars: 0, lights: 0, clouds: 0.85, power: 1, colors: ['#2b6cb8', '#7db4e2', '#dceef6', '#93b6c6', '#679c83', '#437a5f', '#fbf4ea', '#e2d6c8', '#706c90', '#b02a5c', '#b5dcf2', '#4d9560', '#644b39', '#234aa8', '#cddaff', '#fff0b8'] },
  { hour: 15, stars: 0, lights: 0, clouds: 0.75, power: 0.8, colors: ['#3069b2', '#8bb5dc', '#fbe6c2', '#9bb0bc', '#6f9a7d', '#4c785a', '#faecd9', '#e0ccb8', '#706a8c', '#b02a5c', '#b2d3ea', '#55905a', '#634937', '#2646a0', '#c4d2fb', '#ffe596'] },
  { hour: 17.6, stars: 0, lights: 0.2, clouds: 0.55, power: 0.35, colors: ['#3b4f9c', '#d98a86', '#ffcf83', '#a07b86', '#6f6270', '#4c4560', '#f0bf98', '#d19c86', '#65507a', '#94385c', '#d9a98f', '#5d6a58', '#4c3540', '#333c88', '#c6b0dd', '#ffc45e'] },
  { hour: 18.8, stars: 0.35, lights: 0.8, clouds: 0.2, power: 0.05, colors: ['#262562', '#93407a', '#ff8258', '#623a70', '#3f2e5c', '#292249', '#8a5a80', '#6d4770', '#3e3062', '#54294e', '#5a3d6c', '#37325a', '#2a1f3d', '#29296a', '#7d5f9f', '#ff8452'] },
  { hour: 20.2, stars: 1, lights: 1, clouds: 0, power: 0, colors: ['#0e1034', '#1f1d50', '#3d2c67', '#272254', '#1d1a48', '#141236', '#393264', '#2d2755', '#231e49', '#1d183d', '#1a1a3d', '#1d2046', '#15122f', '#1a1b48', '#403d7a', '#ff7a5a'] },
]

const SUNRISE = 5.7
const SUNSET = 18.9
const FIRST = LIGHT[0].hour
const LAST = LIGHT[LIGHT.length - 1].hour

function mix(a: number, b: number, t: number) {
  return a + (b - a) * t
}

function mixHex(a: string, b: string, t: number) {
  const channel = (i: number) =>
    Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t))
  return `rgb(${channel(1)} ${channel(3)} ${channel(5)})`
}

/** Paints a SolarScene as it looks at this hour (0 to 24, e.g. 6.5 = 06:30). */
export function applyHour(scene: HTMLElement, hour: number) {
  const h = Math.min(LAST, Math.max(FIRST, hour))
  const next = Math.max(1, LIGHT.findIndex((entry) => entry.hour >= h))
  const a = LIGHT[next - 1]
  const b = LIGHT[next]
  const t = (h - a.hour) / (b.hour - a.hour)
  const set = (name: string, value: string | number) => scene.style.setProperty(name, String(value))

  COLORS.forEach((name, i) => set(name, mixHex(a.colors[i], b.colors[i], t)))
  set('--stars', mix(a.stars, b.stars, t))
  set('--lights', mix(a.lights, b.lights, t))
  set('--clouds', mix(a.clouds, b.clouds, t))
  set('--power', mix(a.power, b.power, t))

  // The sun climbs from behind the hills, peaks at midday and sets on the right.
  const day = (h - SUNRISE) / (SUNSET - SUNRISE)
  set('--sun-x', `${46 + day * 44}%`)
  set('--sun-y', `${72 - Math.sin(day * Math.PI) * 56}%`)
  // Fades out once it is below the hills.
  set('--sun-on', Math.min(1, Math.max(0, 1 - Math.max(-day, day - 1) / 0.06)))
  set('--glint', `${day * 380}px`)
}

/** 6.5 -> "06:30" */
export function clock(hour: number) {
  const minutes = Math.round(hour * 60)
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

/** Example only: what a 10 kW roof has made by this hour on a clear day (45 kWh in total). */
export function energySoFar(hour: number) {
  const day = Math.min(1, Math.max(0, (hour - SUNRISE) / (SUNSET - SUNRISE)))
  return (45 * (1 - Math.cos(day * Math.PI))) / 2
}
