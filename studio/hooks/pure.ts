// What studio decides without the engine: task steps, edit comparisons, what a command touched,
// the whiteboard drawing and the creature.

export type Feature = { id: string; label: string }

export const FEATURES: readonly Feature[] = [
  { id: 'pet', label: 'Creature above the message box' },
  { id: 'trail', label: 'Note installs, deletes and websites under replies' },
  { id: 'briefing', label: 'Morning briefing' },
  { id: 'whiteboard', label: 'Let Claude draw on a whiteboard' },
  { id: 'summary', label: 'One-line summary above long replies (costs extra)' },
]

export const DEFAULT_OFF: readonly string[] = ['summary']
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
export const dayOf = (ms: number): string => new Date(ms).toISOString().slice(0, 10)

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
  const W = 170
  const H = 50
  const widest = Math.max(...filled.map(r => r.length))
  const width = Math.max(360, widest * (W + 24) + 24)
  const height = filled.length * (H + 54) + 56
  const place = new Map<string, { x: number; y: number }>()

  filled.forEach((row, r) => {
    const span = row.length * W + (row.length - 1) * 24
    row.forEach((n, i) => place.set(n.id, { x: (width - span) / 2 + i * (W + 24), y: 56 + r * (H + 54) }))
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
      const label = e.label === undefined || e.label === '' ? '' : `<text x="${(x1 + x2) / 2 + 6}" y="${mid}" font-size="11" fill="#9aa4c8">${esc(e.label)}</text>`

      return `<path d="M${x1} ${y1}C${x1} ${mid} ${x2} ${mid} ${x2} ${y2}" fill="none" stroke="#7c8cff" stroke-width="2" marker-end="url(#tip)"/>${label}`
    })
    .join('')
  const boxes = d.nodes
    .map(n => {
      const p = place.get(n.id) ?? { x: 0, y: 0 }

      return `<rect x="${p.x}" y="${p.y}" width="${W}" height="${H}" rx="12" fill="url(#box)" stroke="#8f9bff" stroke-opacity="0.5"/><text x="${p.x + W / 2}" y="${p.y + H / 2 + 5}" text-anchor="middle" font-size="13" fill="#ffffff">${esc(n.label)}</text>`
    })
    .join('')

  return {
    source: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="-apple-system, sans-serif"><defs><linearGradient id="box" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b3290"/><stop offset="1" stop-color="#14616a"/></linearGradient><marker id="tip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10Z" fill="#7c8cff"/></marker></defs><rect width="${width}" height="${height}" rx="16" fill="#101430"/><text x="20" y="32" font-size="17" font-weight="600" fill="#ffffff">${esc(d.title)}</text>${lines}${boxes}</svg>`,
    width,
    height,
  }
}

// ------------------------------------------------------------------ the creature

export type Mood = 'asleep' | 'watching' | 'happy' | 'sad'

export const SAYS: Record<Mood, string> = {
  asleep: 'Pip is napping',
  watching: 'Pip is watching Claude work',
  happy: 'Pip saw the tests pass',
  sad: 'Pip saw something fail',
}

export const petSvg = (mood: Mood, isMoving: boolean): string => {
  const body = mood === 'happy' ? '#4fd6a0' : mood === 'sad' ? '#ff8f7f' : mood === 'watching' ? '#7fb6ff' : '#9d8cff'
  const eyes =
    mood === 'asleep'
      ? '<path d="M17 25q4 3 8 0M33 25q4 3 8 0" stroke="#1a1a2e" stroke-width="2.4" fill="none" stroke-linecap="round"/>'
      : mood === 'happy'
        ? '<path d="M17 26q4-6 8 0M33 26q4-6 8 0" stroke="#1a1a2e" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
        : '<g class="eyes"><circle cx="21" cy="24" r="3.4" fill="#1a1a2e"/><circle cx="37" cy="24" r="3.4" fill="#1a1a2e"/></g>'
  const mouth = mood === 'happy' ? 'M23 33q6 7 12 0' : mood === 'sad' ? 'M23 37q6-6 12 0' : mood === 'watching' ? 'M26 35h6' : 'M26 34q3 3 6 0'
  const extra = mood === 'asleep' ? '<text class="z" x="48" y="16" font-size="11" fill="#9aa4c8">z z</text>' : ''
  const motion = isMoving
    ? `<style>.b{animation:b ${mood === 'watching' ? 1.6 : mood === 'happy' ? 0.9 : 3.6}s ease-in-out infinite}@keyframes b{50%{transform:translateY(${mood === 'happy' ? -6 : -2.5}px)}}.eyes{animation:look 4s ease-in-out infinite}@keyframes look{40%{transform:translateX(2.5px)}70%{transform:translateX(-2.5px)}}.z{animation:z 3s ease-in-out infinite}@keyframes z{50%{opacity:0.2}}@media (prefers-reduced-motion:reduce){.b,.eyes,.z{animation:none}}</style>`
    : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 66 52" width="66" height="52">${motion}<g class="b"><path d="M6 34C6 14 16 6 29 6s23 8 23 28c0 10-8 14-23 14S6 44 6 34Z" fill="${body}"/>${eyes}<path d="${mouth}" stroke="#1a1a2e" stroke-width="2.4" fill="none" stroke-linecap="round"/></g>${extra}</svg>`
}

export const isTestCommand = (command: string): boolean =>
  /(^|&&|;|\|)\s*((npm|pnpm|yarn|bun)\s+(run\s+)?test|vitest|jest|pytest|python3?\s+-m\s+(pytest|unittest)|(go|cargo|swift|deno|dotnet)\s+test|make\s+(test|check))\b/.test(command)

export const safeAsk = (text: string): string => (/(sk-|ghp_|passw|secret|token|api[_-]?key|\/Users\/|\/home\/|@\S+\.\w)/i.test(text) ? '' : oneLine(text, 90))
