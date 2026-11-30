// Reading a reply: how long it is, its headline, its headings and sections, and the choices it ends on.
// No engine calls.

export const LONG_WORDS = 250
const WORDS_PER_MINUTE = 230

// code is not prose: fenced blocks are left out of headings, choices and the headline
const withoutCode = (text: string) => text.replace(/```[\s\S]*?(```|$)/g, ' ')

const plain = (s: string) =>
  s
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/[*_`#>]/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()

export const wordCount = (text: string): number => withoutCode(text).split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length

export const readMinutes = (words: number): number => Math.max(1, Math.round(words / WORDS_PER_MINUTE))

/** The markdown headings of a reply, in order, at most twelve. */
export const headingsOf = (text: string): string[] =>
  withoutCode(text)
    .split('\n')
    .map(line => /^#{1,3}\s+(.+?)\s*#*\s*$/.exec(line.trim())?.[1])
    .filter((h): h is string => h !== undefined)
    .map(h => plain(h).slice(0, 80))
    .filter(h => h !== '')
    .slice(0, 12)

/** The reply's first heading, or else its first sentence. */
export const headlineOf = (text: string): string => {
  const heading = headingsOf(text)[0]

  if (heading !== undefined) {
    return heading
  }
  const first = plain(withoutCode(text)).split(/(?<=[.!?])\s+/)[0] ?? ''

  return first.length > 90 ? `${first.slice(0, 89)}…` : first
}

export type Section = { title: string; body: string }

/** The reply in parts: at its headings, or about a hundred and twenty words at a time when it has none. */
export const sectionsOf = (text: string): Section[] => {
  const lines = text.split('\n')
  const out: Section[] = []
  let isCode = false
  let current: Section = { title: '', body: '' }

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      isCode = !isCode
    }
    const heading = isCode ? null : /^#{1,3}\s+(.+?)\s*#*\s*$/.exec(line.trim())

    if (heading !== null) {
      if (current.title !== '' || current.body.trim() !== '') {
        out.push(current)
      }
      current = { title: plain(heading[1] ?? '').slice(0, 80), body: '' }
    } else {
      current.body += `${line}\n`
    }
  }
  out.push(current)
  const kept = out.map(s => ({ title: s.title, body: s.body.trim() })).filter(s => s.title !== '' || s.body !== '')

  if (kept.length > 1) {
    return kept.slice(0, 40)
  }
  // no headings: paragraphs gathered into parts of a readable size
  const paragraphs = text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
  const parts: Section[] = []
  let words = 0

  for (const p of paragraphs) {
    const n = wordCount(p)

    if (parts.length === 0 || words + n > 120) {
      parts.push({ title: '', body: p })
      words = n
    } else {
      parts[parts.length - 1]!.body += `\n\n${p}`
      words += n
    }
  }

  return parts.length === 0 ? [{ title: '', body: text.trim() }] : parts.slice(0, 40)
}

/** The bold choices in a reply's closing question: two to five short ones, or none. */
export const choicesIn = (text: string): string[] => {
  const paragraphs = withoutCode(text).trim().split(/\n\s*\n/)
  const last = (paragraphs[paragraphs.length - 1] ?? '').trim()

  if (!/\?\s*\**\s*$/.test(last)) {
    return []
  }
  const found = [...last.matchAll(/\*\*([^*\n]{1,60})\*\*/g)]
    .map(m => plain(m[1] ?? ''))
    .filter((c, i, all) => c !== '' && c.length <= 40 && all.indexOf(c) === i)

  return found.length >= 2 && found.length <= 5 ? found : []
}

export type Starred = { key: string; title: string; text: string; at: number }

export const STARS_KEPT = 60

export const starredOf = (v: unknown): Starred[] =>
  (Array.isArray(v) ? v : [])
    .filter((s): s is Starred => typeof s === 'object' && s !== null && typeof s.key === 'string' && typeof s.text === 'string' && typeof s.at === 'number')
    .map(s => ({ key: s.key.slice(0, 40), title: String(s.title ?? '').slice(0, 90), text: s.text.slice(0, 20_000), at: s.at }))
    .slice(-STARS_KEPT)

/** "today", "yesterday", "3 days ago" or a date. */
export const ageOf = (at: number, now: number): string => {
  const days = Math.floor(now / 86_400_000) - Math.floor(at / 86_400_000)

  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : days < 30 ? `${days} days ago` : new Date(at).toISOString().slice(0, 10)
}
