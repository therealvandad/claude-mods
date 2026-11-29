// The progress strip and card above the message box. Decides and draws without the engine.

import { safe } from './look'
import type { Picture } from './look'

export type Kind = 'read' | 'edit' | 'run' | 'test' | 'other'
export type Part = { kind: Kind; n: number }
export type Progress = {
  state: 'idle' | 'working' | 'done' | 'stopped'
  startedAt: number
  now: number
  stepAt: number
  actions: number
  isPlanned: boolean
  parts: Part[]
  files: number
  tests: Tests
}
export type Tests = 'passed' | 'failed' | 'none'
export type Step = { label: string; status: string }

export const IDLE: Progress = { state: 'idle', startedAt: 0, now: 0, stepAt: 0, actions: 0, isPlanned: false, parts: [], files: 0, tests: 'none' }
export const LINGER_MS = 20_000
const MOST_PARTS = 48

const KINDS: Record<Kind, { color: string; word: string; doing: string }> = {
  read: { color: '#6AA8FF', word: 'reading', doing: 'Reading' },
  edit: { color: '#C58BFF', word: 'editing', doing: 'Editing files' },
  run: { color: '#FFB86A', word: 'commands', doing: 'Running a command' },
  test: { color: '#4FF0C8', word: 'tests', doing: 'Running tests' },
  other: { color: '#8B93B8', word: 'other', doing: 'Using a tool' },
}

const FONT = 'font-family="-apple-system, Segoe UI, sans-serif"'
const READS = new Set(['Read', 'Grep', 'Glob', 'LS', 'WebFetch', 'WebSearch', 'ToolSearch'])

/** The tools that only move the task list, which are not work of their own. */
export const isPlanTool = (tool: string): boolean => tool === 'TodoWrite' || tool.startsWith('mcp__ccd_turn__')

export const kindOf = (tool: string, isTest: boolean): Kind =>
  READS.has(tool) ? 'read' : tool === 'Edit' || tool === 'Write' || tool === 'NotebookEdit' ? 'edit' : tool === 'Bash' || tool === 'PowerShell' ? (isTest ? 'test' : 'run') : 'other'

export const started = (now: number): Progress => ({ ...IDLE, state: 'working', startedAt: now, now, stepAt: now })

export const withAction = (p: Progress, kind: Kind): Progress => {
  const last = p.parts[p.parts.length - 1]
  let parts = last?.kind === kind ? [...p.parts.slice(0, -1), { kind, n: last.n + 1 }] : [...p.parts, { kind, n: 1 }]

  // a very long task folds its two oldest parts into one
  if (parts.length > MOST_PARTS) {
    parts = [{ kind: parts[1]!.kind, n: parts[0]!.n + parts[1]!.n }, ...parts.slice(2)]
  }

  return { ...p, actions: p.actions + 1, parts }
}

const current = (steps: readonly Step[]): string => steps.find(s => s.status === 'in_progress')?.label ?? ''

/** The task list moved: from now on this turn has steps, and a new current step restarts its clock. */
export const withPlan = (p: Progress, before: readonly Step[], after: readonly Step[], now: number): Progress => ({
  ...p,
  isPlanned: after.length > 0,
  now,
  stepAt: current(before) === current(after) && p.isPlanned ? p.stepAt : now,
})

export const clockOf = (ms: number): string => {
  const s = Math.max(0, Math.round(ms / 1000))
  const [h, m, sec] = [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60]

  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`
}

/**
 * Time left, from how long the finished steps took. Null until one step is done, and again once the
 * current step has run past what was expected of everything left: then there is nothing honest to say.
 */
export const guessLeft = (p: Progress, steps: readonly Step[]): number | null => {
  const done = steps.filter(s => s.status === 'completed').length

  if (p.state !== 'working' || !p.isPlanned || done === 0 || done >= steps.length) {
    return null
  }
  const left = ((p.stepAt - p.startedAt) / done) * (steps.length - done) - (p.now - p.stepAt)

  return left >= 5000 ? left : null
}

export type View = {
  done: number
  total: number
  title: string
  next: string
  elapsed: string
  left: string
  actions: number
  share: number
  parts: readonly Part[]
  state: Progress['state']
}

export const viewOf = (p: Progress, steps: readonly Step[]): View => {
  const list = p.isPlanned ? steps : []
  const done = list.filter(s => s.status === 'completed').length
  const last = p.parts[p.parts.length - 1]
  const doing = current(list) || (last === undefined ? 'Thinking' : KINDS[last.kind].doing)
  const left = guessLeft(p, list)

  return {
    done,
    total: list.length,
    title: p.state === 'done' ? 'Done' : p.state === 'stopped' ? 'Stopped' : doing,
    next: p.state === 'working' ? (list.find(s => s.status === 'pending')?.label ?? '') : '',
    elapsed: clockOf(p.now - p.startedAt),
    left: left === null ? '' : `~${clockOf(left)}`,
    actions: p.actions,
    share: list.length > 0 ? done / list.length : p.state === 'done' ? 1 : 0,
    parts: p.parts,
    state: p.state,
  }
}

/** The one line beside the small ring. */
export const lineOf = (v: View): { main: string; side: string } => ({
  main: v.total > 0 && v.state === 'working' ? `${v.done}/${v.total}  ${v.title}` : v.title,
  side: `${v.elapsed}${v.left === '' ? '' : `, about ${v.left.slice(1)} left (guess)`}${v.total === 0 || v.state !== 'working' ? `, ${v.actions} ${v.actions === 1 ? 'action' : 'actions'}` : ''}`,
})

/** A finished task long or busy enough for the finish card to open by itself. */
export const isBig = (p: Progress): boolean => p.state === 'done' && (p.now - p.startedAt >= 60_000 || p.actions >= 15)

const burst = (x: number, y: number, r: number, color: string, begin: number): string => {
  const timing = `dur="1.4s" begin="${begin}s" repeatCount="3"`

  return Array.from({ length: 12 }, (_, i) => {
    const angle = (i * Math.PI) / 6
    const [dx, dy] = [Math.cos(angle) * r, Math.sin(angle) * r]

    return `<circle cx="${x}" cy="${y}" r="3.2" fill="${color}" opacity="0"><animate attributeName="cx" values="${x};${(x + dx).toFixed(1)}" ${timing}/><animate attributeName="cy" values="${y};${(y + dy).toFixed(1)};${(y + dy + 10).toFixed(1)}" ${timing}/><animate attributeName="opacity" values="1;1;0" ${timing}/></circle>`
  }).join('')
}

// entrances hold their start until their turn comes; without movement support everything simply shows
const hold = (delay: number, take: number) => `keyTimes="0;${(delay / (delay + take)).toFixed(3)};1" dur="${(delay + take).toFixed(2)}s" fill="freeze"`

const rise = (delay: number, inner: string) =>
  `<g><animate attributeName="opacity" values="0;0;1" ${hold(delay, 0.45)}/><animateTransform attributeName="transform" type="translate" values="0 18;0 18;0 0" calcMode="spline" keySplines="0 0 1 1;0.2 0.9 0.2 1" ${hold(delay, 0.45)}/>${inner}</g>`

const confetti = (width: number): string =>
  Array.from({ length: 22 }, (_, i) => {
    const x = (i * 83 + 29) % width
    const color = ['#FFD36A', '#FF7FB0', '#4FF0C8', '#6AA8FF', '#C58BFF'][i % 5]!
    const timing = `dur="${(1.8 + (i % 5) * 0.3).toFixed(1)}s" begin="${(i % 7) * 0.22}s" repeatCount="2"`

    return `<rect x="${x}" y="-12" width="6" height="10" rx="1.5" fill="${color}" opacity="0.9"><animate attributeName="y" values="-12;${CARD_HEIGHT + 14}" ${timing}/><animateTransform attributeName="transform" type="rotate" values="0 ${x} 0;${i % 2 === 0 ? 40 : -40} ${x} ${CARD_HEIGHT}" ${timing}/></rect>`
  }).join('')

/** The card a big task ends on: how long, how many files, how many actions and what the tests said. */
export const finishSvg = (p: Progress, width: number, hasFireworks: boolean, isMoving = true): Picture => {
  const inner = width - 40
  const text = (x: number, y: number, size: number, color: string, s: string, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${FONT} ${extra}>${s}</text>`
  const said = { passed: { n: 'Passed', color: '#4FF0C8' }, failed: { n: 'Failed', color: '#FF8F7F' }, none: { n: 'None', color: '#A7AECB' } }[p.tests]
  const figures = [
    { n: clockOf(p.now - p.startedAt), label: 'time', color: '#F4F6FF' },
    { n: String(p.files), label: p.files === 1 ? 'file edited' : 'files edited', color: '#C58BFF' },
    { n: String(p.actions), label: p.actions === 1 ? 'action' : 'actions', color: '#6AA8FF' },
    { n: said.n, label: p.tests === 'none' ? 'tests seen' : 'last test run', color: said.color },
  ]
  const column = inner / figures.length
  const fireworks =
    isMoving && hasFireworks && p.tests !== 'failed'
      ? `<g class="fx">${burst(width - 70, 46, 40, '#FFD36A', 0.2) + burst(width - 150, 30, 28, '#4FF0C8', 0.65) + burst(width - 38, 50, 24, '#FF7FB0', 1) + burst(width - 210, 56, 34, '#C58BFF', 1.5) + confetti(width)}</g>`
      : ''
  const enter = (delay: number, inner: string) => (isMoving ? rise(delay, inner) : inner)
  const draw = isMoving ? `<animate attributeName="stroke-dashoffset" values="44;44;0" ${hold(0.35, 0.5)}/>` : ''
  const mark = p.tests === 'failed' ? '' : `<path d="M132 44l11 11 21-23" fill="none" stroke="#4FF0C8" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="44">${draw}</path>`
  const grow = isMoving ? `<animate attributeName="width" values="0;0;${inner}" calcMode="spline" keySplines="0 0 1 1;0.3 0.8 0.3 1" ${hold(0.9, 0.9)}/>` : ''
  const drift = (from: number, to: number, seconds: number) => (isMoving ? `<animate attributeName="cx" values="${from};${to};${from}" dur="${seconds}s" repeatCount="indefinite"/>` : '')

  return {
    width,
    height: CARD_HEIGHT,
    source: [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${CARD_HEIGHT}" viewBox="0 0 ${width} ${CARD_HEIGHT}">`,
      `<defs>${gradient}${clip(20, 156, inner, 14, grow)}<clipPath id="card"><rect width="${width}" height="${CARD_HEIGHT}" rx="16"/></clipPath>`,
      '<radialGradient id="v"><stop offset="0" stop-color="#7F77DD" stop-opacity="0.5"/><stop offset="1" stop-color="#7F77DD" stop-opacity="0"/></radialGradient>',
      '<radialGradient id="t"><stop offset="0" stop-color="#1D9E75" stop-opacity="0.45"/><stop offset="1" stop-color="#1D9E75" stop-opacity="0"/></radialGradient></defs>',
      `<g clip-path="url(#card)"><rect width="${width}" height="${CARD_HEIGHT}" fill="#0D1020"/><circle cx="${width - 60}" cy="10" r="150" fill="url(#v)">${drift(width - 60, width - 260, 10)}</circle><circle cx="40" cy="${CARD_HEIGHT}" r="150" fill="url(#t)">${drift(40, 240, 13)}</circle><rect width="${width}" height="4" fill="url(#g)"/></g>`,
      enter(0.05, text(20, 58, 38, '#F4F6FF', 'Done', 'font-weight="700"')),
      mark,
      ...figures.map((f, i) => enter(0.25 + i * 0.16, text(20 + i * column, 108, 30, f.color, f.n, 'font-weight="600"') + text(20 + i * column, 128, 13, '#A7AECB', f.label))),
      segments(p.parts, 20, 156, inner, 14),
      fireworks,
      '</svg>',
    ].join(''),
  }
}

const gradient = '<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4FF0C8"/><stop offset="0.55" stop-color="#6AA8FF"/><stop offset="1" stop-color="#C58BFF"/></linearGradient>'

/** Movement for a drawing that is redrawn every second: it starts partway through, so it carries on. */
export type Motion = { seconds: number; fromShare?: number | null }

const loop = (name: string, values: string, period: number, seconds: number) =>
  `<animate attributeName="${name}" values="${values}" dur="${period}s" begin="-${(seconds % period).toFixed(2)}s" repeatCount="indefinite"/>`

const sweep = (x: number, y: number, width: number, height: number, seconds: number) =>
  `<g clip-path="url(#bar)"><rect x="${x - 90}" y="${y}" width="80" height="${height}" fill="url(#shine)">${loop('x', `${x - 90};${x + width}`, 2, seconds)}</rect></g>`

const SHINE = '<linearGradient id="shine"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="0.75"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient>'

/** The glowing head of the ring, and the ring filling up in the second after a step is finished. */
const head = (x: number, y: number, r: number, size: number, share: number, motion: Motion): string => {
  const angle = (share * 2 - 0.5) * Math.PI
  const [cx, cy] = [(x + Math.cos(angle) * r).toFixed(1), (y + Math.sin(angle) * r).toFixed(1)]

  return `<circle cx="${cx}" cy="${cy}" r="${size}" fill="#ffffff" fill-opacity="0.35">${loop('r', `${size};${size * 2.1};${size}`, 2, motion.seconds)}${loop('fill-opacity', '0.5;0;0.5', 2, motion.seconds)}</circle><circle cx="${cx}" cy="${cy}" r="${(size * 0.65).toFixed(1)}" fill="#ffffff"/>`
}

const circle = (x: number, y: number, r: number, thick: number, share: number, track: string, from: number | null = null): string => {
  const round = 2 * Math.PI * r
  const arc = share > 0 ? `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="url(#g)" stroke-width="${thick}" stroke-linecap="round" stroke-dasharray="${(round * Math.min(1, share)).toFixed(1)} ${round.toFixed(1)}" transform="rotate(-90 ${x} ${y})">${from === null ? '' : `<animate attributeName="stroke-dasharray" from="${(round * from).toFixed(1)} ${round.toFixed(1)}" to="${(round * Math.min(1, share)).toFixed(1)} ${round.toFixed(1)}" dur="0.8s" fill="freeze"/>`}</circle>` : ''

  return `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${track}" stroke-width="${thick}"/>${arc}`
}

export const ringSvg = (share: number, motion?: Motion): Picture => ({
  width: 28,
  height: 28,
  source: `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28"><defs>${gradient}</defs>${circle(14, 14, 11, 5, share, '#8B93B8')}${motion === undefined ? '' : head(14, 14, 11, 2.4, share, motion)}</svg>`,
})

const segments = (parts: readonly Part[], x: number, y: number, width: number, height: number): string => {
  const total = parts.reduce((sum, p) => sum + p.n, 0)
  let at = x

  return `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="#252A47"/><g clip-path="url(#bar)">${parts
    .map(p => {
      const w = (width * p.n) / Math.max(total, 1)
      const rect = `<rect x="${at.toFixed(1)}" y="${y}" width="${Math.max(w - 2, 1).toFixed(1)}" height="${height}" fill="${KINDS[p.kind].color}"/>`
      at += w

      return rect
    })
    .join('')}</g>`
}

const clip = (x: number, y: number, width: number, height: number, inside = '') => `<clipPath id="bar"><rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}">${inside}</rect></clipPath>`

export const barSvgOf = (parts: readonly Part[], width: number, motion?: Motion): Picture => ({
  width,
  height: 6,
  source: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="6" viewBox="0 0 ${width} 6"><defs>${clip(0, 0, width, 6)}${SHINE}</defs>${segments(parts, 0, 0, width, 6)}${motion === undefined ? '' : sweep(0, 0, width, 6, motion.seconds)}</svg>`,
})

export const CARD_HEIGHT = 196

export const cardSvg = (v: View, width: number, motion?: Motion): Picture => {
  const inner = width - 40
  const room = Math.max(12, Math.floor((width - 178) / 12))
  const middle = v.total > 0 ? `${v.done}/${v.total}` : String(v.actions)
  const under = v.total > 0 ? 'steps' : v.actions === 1 ? 'action' : 'actions'
  const figures = [
    { n: v.elapsed, label: v.state === 'working' ? 'so far' : 'in all', color: '#F4F6FF' },
    ...(v.left === '' ? [] : [{ n: v.left, label: 'left (a guess)', color: '#4FF0C8' }]),
    ...(v.total > 0 ? [{ n: String(v.actions), label: v.actions === 1 ? 'action' : 'actions', color: '#F4F6FF' }] : []),
  ]
  const seen = [...new Set(v.parts.map(p => p.kind))]
  const text = (x: number, y: number, size: number, color: string, s: string, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${FONT} ${extra}>${s}</text>`

  return {
    width,
    height: CARD_HEIGHT,
    source: [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${CARD_HEIGHT}" viewBox="0 0 ${width} ${CARD_HEIGHT}">`,
      `<defs>${gradient}${SHINE}${clip(20, 146, inner, 14)}<clipPath id="card"><rect width="${width}" height="${CARD_HEIGHT}" rx="16"/></clipPath>`,
      '<radialGradient id="v"><stop offset="0" stop-color="#7F77DD" stop-opacity="0.45"/><stop offset="1" stop-color="#7F77DD" stop-opacity="0"/></radialGradient>',
      '<radialGradient id="t"><stop offset="0" stop-color="#1D9E75" stop-opacity="0.38"/><stop offset="1" stop-color="#1D9E75" stop-opacity="0"/></radialGradient></defs>',
      `<g clip-path="url(#card)"><rect width="${width}" height="${CARD_HEIGHT}" fill="#0D1020"/><circle cx="${width - 50}" cy="0" r="140" fill="url(#v)">${motion === undefined ? '' : loop('cx', `${width - 50};${width - 250};${width - 50}`, 12, motion.seconds)}</circle><circle cx="40" cy="${CARD_HEIGHT}" r="130" fill="url(#t)">${motion === undefined ? '' : loop('cx', '40;230;40', 8, motion.seconds)}</circle><rect width="${width}" height="4" fill="url(#g)"/></g>`,
      circle(68, 72, 44, 10, v.share, '#252A47', motion?.fromShare ?? null),
      motion === undefined || v.state !== 'working' ? '' : head(68, 72, 44, 5, v.share, motion),
      text(68, 76, 28, '#F4F6FF', middle, 'font-weight="600" text-anchor="middle"'),
      text(68, 94, 12, '#A7AECB', under, 'text-anchor="middle"'),
      text(138, 48, 22, '#F4F6FF', safe(v.title, room), 'font-weight="600"'),
      v.next === '' ? '' : text(138, 71, 14, '#A7AECB', `Next: ${safe(v.next, room + 4)}`),
      ...figures.map((f, i) => text(138 + i * 108, 108, 26, f.color, f.n, 'font-weight="600"') + text(138 + i * 108, 126, 12, '#A7AECB', f.label)),
      segments(v.parts, 20, 146, inner, 14),
      motion === undefined || v.state !== 'working' ? '' : sweep(20, 146, inner, 14, motion.seconds),
      ...seen.map((kind, i) => `<rect x="${20 + i * 90}" y="173" width="9" height="9" rx="2" fill="${KINDS[kind].color}"/>${text(34 + i * 90, 182, 12, '#A7AECB', KINDS[kind].word)}`),
      '</svg>',
    ].join(''),
  }
}
