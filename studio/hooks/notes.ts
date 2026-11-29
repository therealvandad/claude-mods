// Turns commit subjects into a short "what's new". No model is asked, so it costs nothing.

export type News = { scope: string; subjects: string[]; problem: string; folder: string; asked: string; days: number[] }
export type Wanted = { kind: 'auto' } | { kind: 'days'; n: number } | { kind: 'count'; n: number }

export const NO_NEWS: News = { scope: '', subjects: [], problem: '', folder: '', asked: '', days: [] }
export const MOST_PROJECTS = 6

export const folderName = (path: string): string => path.split('/').filter(Boolean).pop() ?? path

export const withProject = (list: readonly string[], path: string): string[] => [path, ...list.filter(x => x !== path)].slice(0, MOST_PROJECTS)

/** `/whatsnew ~/app 7d` is a folder and then what to take from it; without a folder it is only the second. */
export const splitArgs = (args: string): { folder: string; rest: string } => {
  const all = args.trim()

  if (!/^[~./]/.test(all)) {
    return { folder: '', rest: all }
  }
  const tail = /\s+(\d{1,3}\s*(?:d|days?)?)$/i.exec(all)

  return tail === null ? { folder: all, rest: '' } : { folder: all.slice(0, tail.index), rest: tail[1] ?? '' }
}
export const MOST_COMMITS = 100
export const LAST = 20

export const wantedOf = (args: string): Wanted => {
  const days = /^(\d{1,3})\s*(d|days?)$/i.exec(args.trim())

  if (days !== null) {
    return { kind: 'days', n: Math.max(1, Number(days[1])) }
  }
  const count = /^(\d{1,3})$/.exec(args.trim())

  return count !== null ? { kind: 'count', n: Math.min(MOST_COMMITS, Math.max(1, Number(count[1]))) } : { kind: 'auto' }
}

export type Group = 'New' | 'Fixed' | 'Changed' | 'Behind the scenes'

const ORDER: readonly Group[] = ['New', 'Fixed', 'Changed', 'Behind the scenes']
const PREFIX = /^(feat|feature|fix|bugfix|docs?|chore|ci|tests?|build|style|refactor|perf)(\([^)]*\))?!?:\s*/i

export const sortCommit = (subject: string): { group: Group; line: string } => {
  const prefix = PREFIX.exec(subject)?.[1]?.toLowerCase() ?? ''
  const text = subject.replace(PREFIX, '').replace(/\s+/g, ' ').trim().replace(/\.$/, '')
  const line = text.charAt(0).toUpperCase() + text.slice(1)
  const group: Group = /^(chore|ci|tests?|build|style|refactor|docs?)$/.test(prefix) || /^(bump|merge|wip)\b/i.test(text)
    ? 'Behind the scenes'
    : /^(fix|bugfix)$/.test(prefix) || /^(fix|fixes|fixed|correct|repair|stop|prevent)\b/i.test(text)
      ? 'Fixed'
      : /^(feat|feature)$/.test(prefix) || /^(add|adds|added|new|introduce|support|allow)\b/i.test(text)
        ? 'New'
        : 'Changed'

  return { group, line }
}

export const groupNews = (subjects: readonly string[]): [Group, string[]][] => {
  const sorted = subjects.map(sortCommit).filter(x => x.line !== '')

  return ORDER.map((group): [Group, string[]] => [group, [...new Set(sorted.filter(x => x.group === group).map(x => x.line))]]).filter(
    ([, lines]) => lines.length > 0,
  )
}

/** The text to share: housekeeping commits are left out unless there is nothing else. */
export const newsText = (subjects: readonly string[]): string => {
  const groups = groupNews(subjects)
  const shown = groups.filter(([group]) => group !== 'Behind the scenes')

  return ["## What's new", ...(shown.length > 0 ? shown : groups).map(([group, lines]) => `\n**${group}**\n${lines.map(l => `- ${l}`).join('\n')}`)].join('\n')
}
