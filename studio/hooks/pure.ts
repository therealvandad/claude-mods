// What studio decides without the engine: task steps, edit comparisons, what a command touched,
// the whiteboard drawing and the creature.

import { around, motionCss, partsOf } from './creatures'
import { HEART_CSS, hatArt, hearts } from './hats'
import type { Hat } from './hats'
import type { Creature } from './creatures'

import { card, CONTENT_TOP, esc as designEsc, fit, frame, heading, INK, PAD, PANEL_WIDTH, SIZE, svg as designSvg, text as designText } from './design'

export type Feature = { id: string; label: string }

export const FEATURES: readonly Feature[] = [
  { id: 'pet', label: 'Creature above the message box' },
  { id: 'trail', label: 'Note installs, deletes and websites under replies' },
  { id: 'briefing', label: 'Morning briefing' },
  { id: 'whiteboard', label: 'Let Claude draw on a whiteboard' },
  { id: 'summary', label: 'One-line summary above long replies (costs extra)' },
  { id: 'warnings', label: 'Make warnings in replies stand out' },
  { id: 'checklist', label: 'Failing tests as a checklist' },
  { id: 'charts', label: 'Let Claude draw charts in a panel' },
  { id: 'city', label: 'Code city' },
  { id: 'collect', label: 'Collect links and commands' },
  { id: 'todos', label: 'A to-do list Claude can read' },
  { id: 'breaks', label: 'Reminder to stretch every 45 minutes' },
  { id: 'garden', label: 'Task garden' },
  { id: 'banners', label: 'Animations: banners, cards and creature' },
  { id: 'walk', label: 'Creature walks while Claude works' },
  { id: 'progress', label: 'Progress strip above the message box (hover for the card)' },
  { id: 'fireworks', label: 'Fireworks on the finish card of big tasks' },
  { id: 'badges', label: 'Badges, levels, streaks and quests' },
  { id: 'noises', label: 'A noise from the creature when you pet it' },
  { id: 'replies', label: 'Reply extras: reading time, star, collapse, contents, present, choice buttons' },
  { id: 'guess', label: 'Guess how long a task takes, on the progress strip' },
  { id: 'moments', label: 'Moments under tool rows: commit stamp, push plane, bug squash, +1s' },
]

export const DEFAULT_OFF: readonly string[] = ['summary', 'breaks']
export const BREAK_EVERY_MS = 45 * 60_000
export const LONG_REPLY = 1500

export const baseName = (path: string): string => path.split(/[\\/]/).filter(Boolean).pop() ?? path

export const keyOf = (text: string): string => {
  let h = 0x811c9dc5

  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 0x01000193) >>> 0
  }

  return h.toString(16)
}

export const tailOf = (text: string): string => text.replace(/\s+/g, ' ').trim().slice(-70)
/** The branch named on the first line of `git status -b`, dots and all. */
export const branchOf = (line: string): string | undefined => /^## (?:No commits yet on )?(\S+?)(?:\.\.\.\S*)?(?:\s|$)/.exec(line)?.[1]

export const dayOf = (ms: number): string => {
  const date = new Date(ms)

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

const oneLine = (s: string, max: number) => {
  const t = s.replace(/\s+/g, ' ').trim()

  return t.length > max ? `${t.slice(0, max - 1)}…` : t
}

// ------------------------------------------------------------------ the task board

export type Card = { label: string; status: string }

export const boardAfter = (cards: readonly Card[], tool: string, input: Record<string, unknown>): Card[] => {
  const list = tool === 'TodoWrite' ? input.todos : tool === 'mcp__ccd_turn__update_plan' ? input.items : undefined

  if (Array.isArray(list)) {
    return (list as { content?: unknown; status?: unknown }[]).slice(0, 30).map(t => ({ label: oneLine(String(t.content ?? ''), 60), status: String(t.status ?? 'pending') }))
  }

  if (tool === 'mcp__ccd_turn__wrap_up') {
    return cards.map(c => ({ ...c, status: 'completed' }))
  }

  if (tool !== 'mcp__ccd_turn__update_plan') {
    return [...cards]
  }
  let moved = [...cards]

  if (input.advance === true) {
    const now = moved.findIndex(c => c.status === 'in_progress')
    moved = moved.map((c, i) => (i === now ? { ...c, status: 'completed' } : c))
    const following = moved.findIndex(c => c.status === 'pending')
    moved = moved.map((c, i) => (i === following ? { ...c, status: 'in_progress' } : c))
  }
  const finished = Array.isArray(input.done) ? input.done.map(Number) : []
  const start = Number(input.start)

  return moved.map((c, i) => (finished.includes(i + 1) ? { ...c, status: 'completed' } : i + 1 === start ? { ...c, status: 'in_progress' } : c))
}

// ------------------------------------------------------------------ before and after

export type Compared = { path: string; before: string[]; after: string[]; at: number }

const SHOWN_LINES = 40

/** The part that differs: the shared start and end are dropped, with one line of context kept. */
export const compare = (path: string, before: string, after: string): Compared => {
  const a = before === '' ? [] : before.split('\n')
  const b = after.split('\n')
  let head = 0

  while (head < a.length && head < b.length && a[head] === b[head]) {
    head += 1
  }
  let tail = 0

  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) {
    tail += 1
  }
  const from = Math.max(0, head - 1)
  const cut = (lines: string[]) => lines.slice(from, Math.min(lines.length, lines.length - tail + 1)).slice(0, SHOWN_LINES).map(l => l.slice(0, 90))

  return { path, before: cut(a), after: cut(b), at: from + 1 }
}

// ------------------------------------------------------------------ what changed on the machine

export type Touched = { installs: string[]; deletes: string[]; sites: string[] }

export const NOTHING: Touched = { installs: [], deletes: [], sites: [] }

const add = (list: readonly string[], value: string) => (value === '' || list.includes(value) ? [...list] : [...list, value].slice(-12))

/** A reading of a command for the person to glance at. It is a hint, never a safety check. */
export const touchedBy = (kept: Touched, command: string): Touched => {
  let next = { ...kept }

  for (const part of command.split(/&&|\|\||;|\||\n/)) {
    const words = part.trim().replace(/^(sudo|env|time|nohup)\s+/, '').split(/\s+/)
    const [cmd = '', sub = ''] = words

    if (/^(npm|pnpm|yarn|bun|pip|pip3|brew|apt|apt-get|gem|cargo)$/.test(cmd) && /^(install|i|add)$/.test(sub)) {
      const named = words.slice(2).filter(w => !w.startsWith('-')).slice(0, 3).join(' ')
      next = { ...next, installs: add(next.installs, `${cmd} ${named === '' ? 'packages' : named}`) }
    }

    if (cmd === 'rm' || cmd === 'rmdir') {
      for (const target of words.slice(1).filter(w => !w.startsWith('-'))) {
        next = { ...next, deletes: add(next.deletes, oneLine(baseName(target.replace(/["']/g, '')), 40)) }
      }
    }

    for (const m of part.matchAll(/https?:\/\/([A-Za-z0-9.-]+)/g)) {
      const host = m[1] ?? ''

      if (!/^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/.test(host)) {
        next = { ...next, sites: add(next.sites, host) }
      }
    }
  }

  return next
}

export const siteOf = (url: string): string => /^https?:\/\/([A-Za-z0-9.-]+)/.exec(url)?.[1] ?? ''
export const addSite = (kept: Touched, url: string): Touched => ({ ...kept, sites: add(kept.sites, siteOf(url)) })

export const trailLine = (t: Touched): string =>
  [
    t.installs.length > 0 ? `installed ${t.installs.join(', ')}` : '',
    t.deletes.length > 0 ? `deleted ${t.deletes.slice(0, 4).join(', ')}` : '',
    t.sites.length > 0 ? `contacted ${t.sites.slice(0, 4).join(', ')}` : '',
  ]
    .filter(Boolean)
    .join(' · ')

// ------------------------------------------------------------------ the whiteboard

export type Node = { id: string; label: string }
export type Edge = { from: string; to: string; label?: string }
export type Drawing = { title: string; nodes: Node[]; edges: Edge[]; note: string }

export const WHITEBOARD_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string', description: 'Short title of the diagram' },
    nodes: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, label: { type: 'string' } }, required: ['id', 'label'] } },
    edges: { type: 'array', items: { type: 'object', properties: { from: { type: 'string' }, to: { type: 'string' }, label: { type: 'string' } }, required: ['from', 'to'] } },
    note: { type: 'string', description: 'One sentence under the diagram' },
  },
  required: ['title', 'nodes'],
} as const

/** Takes only what fits: short plain text, known ids, bounded counts. */
export const drawingOf = (input: Record<string, unknown>): Drawing | null => {
  const text = (v: unknown, max: number) => (typeof v === 'string' ? oneLine(v.replace(/[\u0000-\u001f]/g, ' '), max) : '')
  const nodes: Node[] = []

  for (const n of Array.isArray(input.nodes) ? (input.nodes as Record<string, unknown>[]) : []) {
    const id = text(n?.id, 40)

    if (id !== '' && !nodes.some(x => x.id === id) && nodes.length < 24) {
      nodes.push({ id, label: text(n.label, 26) || id })
    }
  }

  if (nodes.length === 0) {
    return null
  }
  const known = new Set(nodes.map(n => n.id))
  const edges = (Array.isArray(input.edges) ? (input.edges as Record<string, unknown>[]) : [])
    .map(x => ({ from: text(x?.from, 40), to: text(x?.to, 40), label: text(x?.label, 18) }))
    .filter(x => known.has(x.from) && known.has(x.to) && x.from !== x.to)
    .slice(0, 40)

  return { title: text(input.title, 60) || 'Diagram', nodes, edges, note: text(input.note, 160) }
}

/** Each box sits one row below the furthest box that points to it; loops stop at the node count. */
export const levelsOf = (d: Drawing): Map<string, number> => {
  const level = new Map(d.nodes.map(n => [n.id, 0]))

  for (let round = 0; round < d.nodes.length; round += 1) {
    let isMoved = false

    for (const e of d.edges) {
      const want = (level.get(e.from) ?? 0) + 1

      if (want > (level.get(e.to) ?? 0) && want < d.nodes.length) {
        level.set(e.to, want)
        isMoved = true
      }
    }

    if (!isMoved) {
      break
    }
  }

  return level
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const drawingSvg = (d: Drawing): { source: string; width: number; height: number } => {
  const level = levelsOf(d)
  const rows: Node[][] = []

  for (const n of d.nodes) {
    const at = level.get(n.id) ?? 0
    rows[at] = [...(rows[at] ?? []), n]
  }
  const filled = rows.filter(r => r !== undefined)
  const W = 150
  const H = 46
  const GAP = 16
  const widest = Math.max(...filled.map(r => r.length))
  const width = Math.max(PANEL_WIDTH, widest * (W + GAP) - GAP + PAD * 4)
  const height = CONTENT_TOP + filled.length * (H + 44) - 44 + PAD * 3 + (d.note === '' ? 0 : 22)
  const place = new Map<string, { x: number; y: number }>()

  filled.forEach((row, r) => {
    const span = row.length * W + (row.length - 1) * GAP
    row.forEach((n, i) => place.set(n.id, { x: (width - span) / 2 + i * (W + GAP), y: CONTENT_TOP + PAD + r * (H + 44) }))
  })
  const lines = d.edges
    .map(e => {
      const a = place.get(e.from)
      const b = place.get(e.to)

      if (a === undefined || b === undefined) {
        return ''
      }
      const down = b.y > a.y
      const x1 = a.x + W / 2
      const y1 = down ? a.y + H : a.y
      const x2 = b.x + W / 2
      const y2 = down ? b.y - 4 : b.y + H + 4
      const mid = (y1 + y2) / 2
      const label = e.label === undefined || e.label === '' ? '' : designText((x1 + x2) / 2 + 6, mid + 4, 11, INK.sub, designEsc(e.label))

      return `<path d="M${x1} ${y1}C${x1} ${mid} ${x2} ${mid} ${x2} ${y2}" fill="none" stroke="${INK.blue}" stroke-width="2" marker-end="url(#wbtip)"/>${label}`
    })
    .join('')
  const boxes = d.nodes
    .map(n => {
      const p = place.get(n.id) ?? { x: 0, y: 0 }
      // long labels get a smaller size, so they stay inside the box
      const size = n.label.length > 18 ? 11 : 13

      return `<rect x="${p.x}" y="${p.y}" width="${W}" height="${H}" rx="12" fill="${INK.raised}" stroke="url(#wba)" stroke-width="1.5"/>${designText(p.x + W / 2, p.y + H / 2 + size / 3, size, INK.text, designEsc(fit(n.label, size === 11 ? 24 : 18)), 'text-anchor="middle" font-weight="600"')}`
    })
    .join('')
  const note = d.note === '' ? '' : designText(PAD, height - PAD, SIZE.note, INK.sub, designEsc(fit(d.note, Math.floor((width - PAD * 2) / 6.5))))

  return {
    source: designSvg(width, height, [
      frame('wb', width, height, { isMoving: false }),
      `<defs><marker id="wbtip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z" fill="${INK.blue}"/></marker></defs>`,
      heading(d.title, `${d.nodes.length} ${d.nodes.length === 1 ? 'box' : 'boxes'}`, width),
      card(PAD, CONTENT_TOP, width - PAD * 2, height - CONTENT_TOP - PAD - (d.note === '' ? 0 : 22)),
      lines,
      boxes,
      note,
    ]),
    width,
    height,
  }
}

// ------------------------------------------------------------------ the creature

export type Mood = 'asleep' | 'watching' | 'happy' | 'sad'

/** What the row says, with the creature's own name. */
export const saysOf = (name: string, mood: Mood): string => SAYS[mood].replace('Pip', () => name)

export const SAYS: Record<Mood, string> = {
  asleep: 'Pip is napping',
  watching: 'Pip is watching Claude work',
  happy: 'Pip saw the tests pass',
  sad: 'Pip saw something fail',
}

export const petSvg = (mood: Mood, isMoving: boolean, kind: Creature = 'pip', hat: Hat = 'none', isPetted = false): string => {
  const look = partsOf(kind, mood)
  const eyes =
    mood === 'asleep'
      ? '<path d="M17 25q4 3 8 0M33 25q4 3 8 0" stroke="#1a1a2e" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
      : mood === 'happy'
        ? '<path d="M17 26q4-6 8 0M33 26q4-6 8 0" stroke="#1a1a2e" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
        : '<g class="eyes"><g class="blink"><circle cx="21" cy="24" r="3.4" fill="#1a1a2e"/><circle cx="37" cy="24" r="3.4" fill="#1a1a2e"/></g></g>'
  const mouth = mood === 'happy' ? 'M23 33q6 7 12 0' : mood === 'sad' ? 'M23 37q6-6 12 0' : mood === 'watching' ? 'M26 35h6' : 'M26 34q3 3 6 0'
  const motion = (isMoving ? motionCss(mood) : '') + (isMoving && isPetted ? HEART_CSS : '')
  // a hat needs headroom, so a creature wearing one stands a little smaller
  const size = hat === 'none' ? 0.88 : 0.76

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 66 52" width="66" height="52">${motion}<g transform="translate(29 50) scale(${size}) translate(-29 -50)"><g class="b">${look.behind}${look.body}${look.over}${eyes}<path d="${mouth}" stroke="#1a1a2e" stroke-width="2.4" fill="none" stroke-linecap="round"/>${hatArt(hat)}</g></g>${around(mood, isMoving)}${isPetted ? hearts(isMoving) : ''}</svg>`
}

export const isTestCommand = (command: string): boolean =>
  /(^|&&|;|\|)\s*((npm|pnpm|yarn|bun)\s+(run\s+)?test|vitest|jest|pytest|python3?\s+-m\s+(pytest|unittest)|(go|cargo|swift|deno|dotnet)\s+test|make\s+(test|check))\b/.test(command)

export const safeAsk = (text: string): string => (/(sk-|ghp_|passw|secret|token|api[_-]?key|\/Users\/|\/home\/|@\S+\.\w)/i.test(text) ? '' : oneLine(text, 90))

// ------------------------------------------------------------------ warnings and failing tests

const WARNS = /\b(warning|careful|caution|important)\s*:|can(no|')t be undone|can(no|')t undo|irreversible|will (permanently )?(delete|overwrite|remove|erase)|data loss|breaking change/i

/** At most two sentences of a reply that a person should not skim past. */
export const warningsIn = (text: string): string[] =>
  text
    .replace(/```[\s\S]*?(```|$)/g, ' ')
    .replace(/^\s*>.*$/gm, ' ')
    .split(/(?<=[.!?])\s+|\n+/)
    .map(s => s.replace(/[*_`#]/g, '').trim())
    .filter(s => WARNS.test(s))
    .map(s => oneLine(s, 200))
    .slice(0, 2)

const FAILED = [
  /^\s*(?:✗|✘|✕|×)\s+(.+?)(?:\s+\[[\d.]+ ?m?s\])?$/,
  /^\s*\(fail\)\s+(.+?)(?:\s+\[[\d.]+ ?m?s\])?$/,
  /^FAILED\s+(\S+::\S+)/,
  /^\s*--- FAIL:\s+(\S+)/,
  /^not ok \d+\s+-?\s*(.+)$/,
  /^(?:FAIL|ERROR):\s+(\S+ \([^)]+\))/,
]

/** The names of the tests a run reported as failed, in the common runners' formats. */
export const failingTests = (output: string): string[] => {
  const found: string[] = []

  for (const line of output.split('\n').slice(0, 2000)) {
    const name = FAILED.map(re => re.exec(line)?.[1]).find(Boolean)

    if (name !== undefined && !found.includes(name)) {
      found.push(name.slice(0, 120))
    }
  }

  return found.slice(0, 12)
}

// ------------------------------------------------------------------ charts

export type Chart = { title: string; kind: 'bar' | 'line'; labels: string[]; values: number[] }

export const CHART_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    kind: { type: 'string', enum: ['bar', 'line'] },
    labels: { type: 'array', items: { type: 'string' } },
    values: { type: 'array', items: { type: 'number' } },
  },
  required: ['title', 'labels', 'values'],
} as const

export const chartOf = (input: Record<string, unknown>): Chart | null => {
  const labels = Array.isArray(input.labels) ? input.labels.map(l => oneLine(String(l).replace(/[\u0000-\u001f]/g, ' '), 14)) : []
  const values = Array.isArray(input.values) ? input.values.map(Number) : []
  const n = Math.min(labels.length, values.length, 20)

  if (n === 0 || values.slice(0, n).some(v => !Number.isFinite(v) || v < 0)) {
    return null
  }

  return { title: oneLine(String(input.title ?? 'Chart').replace(/[\u0000-\u001f\ud800-\udfff]/g, ' '), 60), kind: input.kind === 'line' ? 'line' : 'bar', labels: labels.slice(0, n), values: values.slice(0, n) }
}

const escText = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const chartSvg = (c: Chart): { source: string; width: number; height: number } => {
  const width = Math.max(PANEL_WIDTH, c.values.length * 44 + PAD * 4)
  const height = 300
  const top = Math.max(...c.values, 1)
  const left = PAD * 2
  const step = (width - left * 2) / c.values.length
  const floor = 252
  const y = (v: number) => floor - (v / top) * 140
  const middle = (i: number) => (left + step * i + step / 2).toFixed(1)
  const most = Math.max(3, Math.floor((step - 8) / 6.5))
  const marks =
    c.kind === 'line'
      ? `<polyline points="${c.values.map((v, i) => `${middle(i)},${y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="url(#cha)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>` +
        c.values.map((v, i) => `<circle cx="${middle(i)}" cy="${y(v).toFixed(1)}" r="4.5" fill="${INK.ground}" stroke="${INK.teal}" stroke-width="2.5"/>`).join('')
      : c.values.map((v, i) => `<rect x="${(left + step * i + step * 0.2).toFixed(1)}" y="${y(v).toFixed(1)}" width="${(step * 0.6).toFixed(1)}" height="${Math.max(2, floor - y(v)).toFixed(1)}" rx="5" fill="url(#chva)"/>`).join('')
  const words = c.values
    .map((v, i) => designText(Number(middle(i)), y(v) - 9, 12, INK.text, String(+v.toFixed(2)), 'text-anchor="middle" font-weight="600"') + designText(Number(middle(i)), floor + 20, 11, INK.muted, designEsc(fit(c.labels[i] ?? '', most)), 'text-anchor="middle"'))
    .join('')
  const total = c.values.reduce((sum, v) => sum + v, 0)

  return {
    source: designSvg(width, height, [
      frame('ch', width, height, { isMoving: false, glow: '#1D9E75' }),
      heading(c.title, `${c.values.length} ${c.values.length === 1 ? 'value' : 'values'} · total ${+total.toFixed(2)}`, width),
      card(PAD, CONTENT_TOP, width - PAD * 2, height - CONTENT_TOP - PAD),
      `<path d="M${left} ${floor}H${width - left}" stroke="${INK.track}" stroke-width="1.5"/>`,
      marks,
      words,
    ]),
    width,
    height,
  }
}

// ------------------------------------------------------------------ code city

export type Building = { floors: number; state: 'plain' | 'flag' | 'fire' }

export const addBuilding = (city: readonly Building[], files: number, tests: 'passed' | 'failed' | 'none'): Building[] =>
  [...city, { floors: Math.max(1, Math.min(8, files)), state: tests === 'passed' ? ('flag' as const) : tests === 'failed' ? ('fire' as const) : ('plain' as const) }].slice(-24)

export const citySvg = (city: readonly Building[], isMoving: boolean): { source: string; width: number; height: number } => {
  const width = PANEL_WIDTH
  const height = 320
  const inner = width - PAD * 2
  const floor = height - PAD - 18
  const each = (inner - 12) / 24
  const blocks = city
    .map((b, i) => {
      const w = each - 2
      const h = 22 + b.floors * 18
      const x = PAD + 6 + i * each
      const top = floor - h
      const windows = Array.from({ length: b.floors }, (_, f) => `<rect class="w${(i + f) % 3}" x="${(x + 3).toFixed(1)}" y="${top + 7 + f * 18}" width="${Math.max(2, w - 6).toFixed(1)}" height="7" rx="1.5" fill="${INK.gold}" fill-opacity="${(i + f) % 4 === 0 ? '0.25' : '0.85'}"/>`).join('')
      const mark =
        b.state === 'flag'
          ? `<path d="M${(x + w / 2).toFixed(1)} ${top}v-15l11 4.5-11 4.5" stroke="${INK.teal}" stroke-width="2" fill="${INK.teal}"/>`
          : b.state === 'fire'
            ? `<path class="f" d="M${(x + 2).toFixed(1)} ${top}q3-20 ${(w / 2 - 2).toFixed(1)}-7q3-18 ${(w / 2 - 2).toFixed(1)}7Z" fill="${INK.coral}"/>`
            : ''

      return `<rect x="${x.toFixed(1)}" y="${top}" width="${w.toFixed(1)}" height="${h}" rx="3" fill="${i % 2 === 0 ? INK.track : INK.raised}"/>${windows}${mark}`
    })
    .join('')
  const motion = isMoving
    ? '<style>.w0{animation:t 5s ease-in-out infinite}.w1{animation:t 7s ease-in-out infinite}.f{animation:t 0.9s ease-in-out infinite}@keyframes t{50%{opacity:0.35}}@media (prefers-reduced-motion:reduce){.w0,.w1,.f{animation:none}}</style>'
    : ''
  const stars = Array.from({ length: 22 }, (_, i) => `<circle cx="${PAD + 8 + ((i * 97) % (inner - 16))}" cy="${CONTENT_TOP + 10 + ((i * 41) % 70)}" r="1.1" fill="#ffffff" fill-opacity="0.6"/>`).join('')
  const flags = city.filter(b => b.state === 'flag').length
  const fires = city.filter(b => b.state === 'fire').length

  return {
    source: designSvg(width, height, [
      motion,
      frame('ct', width, height, { isMoving }),
      heading('Code city', city.length === 0 ? 'A building for each task that edits files' : `${city.length} ${city.length === 1 ? 'building' : 'buildings'} · ${flags} passing · ${fires} on fire`),
      card(PAD, CONTENT_TOP, inner, height - CONTENT_TOP - PAD),
      stars,
      `<circle cx="${width - PAD - 30}" cy="${CONTENT_TOP + 30}" r="13" fill="${INK.sub}"/>`,
      blocks,
      `<rect x="${PAD}" y="${floor}" width="${inner}" height="18" fill="${INK.track}"/><rect x="${PAD}" y="${floor}" width="${inner}" height="2" fill="url(#cta)"/>`,
    ]),
    width,
    height,
  }
}

// ------------------------------------------------------------------ links, commands, to-dos

const PRIVATE = /(sk-|ghp_|passw|secret|token|api[_-]?key|authorization|\/Users\/|\/home\/|:\/\/[^/\s]*:[^/\s]*@)/i

export const linksIn = (text: string): string[] =>
  (text.match(/https?:\/\/[^\s<>"'`)\]}]+/g) ?? []).map(u => u.replace(/[.,;:!?]+$/, '').slice(0, 200)).filter(u => !PRIVATE.test(u))

/** Newest last, no repeats, bounded. Anything that looks private is left out. */
export const keepUnique = (kept: readonly string[], more: readonly string[], max = 30): string[] =>
  [...kept.filter(k => !more.includes(k)), ...more.filter(m => m !== '' && !PRIVATE.test(m))].slice(-max)

export const keptCommand = (command: string): string => {
  const text = command.trim()

  return text.length > 160 || text.includes('\n') || PRIVATE.test(text) ? '' : text
}

export type Todo = { id: number; text: string; isDone: boolean }

export const TODO_SCHEMA = {
  type: 'object',
  properties: {
    action: { type: 'string', enum: ['list', 'add', 'done'] },
    text: { type: 'string', description: 'For add: the item' },
    id: { type: 'number', description: 'For done: the item number' },
  },
  required: ['action'],
} as const

export const addTodoItem = (list: readonly Todo[], text: string): Todo[] => {
  const clean = oneLine(text.replace(/[\u0000-\u001f]/g, ' '), 140)

  return clean === '' ? [...list] : [...list, { id: list.reduce((n, t) => Math.max(n, t.id), 0) + 1, text: clean, isDone: false }].slice(-40)
}

export const todoText = (list: readonly Todo[]): string =>
  list.length === 0 ? 'The list is empty.' : list.map(t => `${t.id}. [${t.isDone ? 'done' : 'open'}] ${t.text}`).join('\n')

// ------------------------------------------------------------------ the garden

const PETALS = [INK.pink, INK.gold, INK.violet, INK.teal, INK.coral]

/** One flower for each finished task, up to forty on screen. */
export const gardenSvg = (count: number, isMoving: boolean): { source: string; width: number; height: number } => {
  const width = PANEL_WIDTH
  const height = 300
  const inner = width - PAD * 2
  const PER_ROW = 14
  const spacing = (inner - 24) / (PER_ROW - 1)
  const flowers = Array.from({ length: Math.min(40, count) }, (_, i) => {
    const row = Math.floor(i / PER_ROW)
    const x = Math.round(PAD + 12 + (i % PER_ROW) * spacing + (row % 2) * (spacing / 2))
    const base = height - PAD - 52 + row * 16
    const tall = 30 + ((i * 37) % 5) * 9
    const top = base - tall
    const color = PETALS[i % PETALS.length]
    const petals = [0, 72, 144, 216, 288].map(a => `<ellipse cx="${x}" cy="${top - 6}" rx="3.8" ry="6" fill="${color}" transform="rotate(${a} ${x} ${top})"/>`).join('')

    return `<g class="s${i % 3}"><path d="M${x} ${base}Q${x + 5} ${base - tall / 2} ${x} ${top}" stroke="#4f9a64" stroke-width="2.2" fill="none"/>${petals}<circle cx="${x}" cy="${top}" r="3.2" fill="#fff3c4"/></g>`
  }).join('')
  const motion = isMoving
    ? '<style>.s0,.s1,.s2{transform-box:fill-box;transform-origin:bottom}.s0{animation:w 5s ease-in-out infinite}.s1{animation:w 6.5s ease-in-out infinite}.s2{animation:w 8s ease-in-out infinite}@keyframes w{50%{transform:rotate(3.5deg)}}@media (prefers-reduced-motion:reduce){.s0,.s1,.s2{animation:none}}</style>'
    : ''
  const hill = `M${PAD} ${height - PAD - 70}Q${PAD + inner * 0.3} ${height - PAD - 92} ${PAD + inner / 2} ${height - PAD - 72}T${PAD + inner} ${height - PAD - 76}V${height - PAD - 12}Q${PAD + inner} ${height - PAD} ${PAD + inner - 12} ${height - PAD}H${PAD + 12}Q${PAD} ${height - PAD} ${PAD} ${height - PAD - 12}Z`

  return {
    source: designSvg(width, height, [
      motion,
      frame('gd', width, height, { isMoving, glow: '#1D9E75' }),
      heading('Task garden', count === 0 ? 'A flower for each finished task' : `${count} ${count === 1 ? 'flower' : 'flowers'}${count > 40 ? ', the newest 40 shown' : ''}`),
      card(PAD, CONTENT_TOP, inner, height - CONTENT_TOP - PAD),
      `<circle cx="${width - PAD - 30}" cy="${CONTENT_TOP + 30}" r="14" fill="${INK.gold}" fill-opacity="0.9"/>`,
      `<path d="${hill}" fill="#1e4434"/>`,
      flowers,
    ]),
    width,
    height,
  }
}
