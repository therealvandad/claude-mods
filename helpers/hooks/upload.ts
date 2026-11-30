// What a command would send off this computer, and what in it looks private. Decides without the engine.
// An aid, not a security boundary: it reads the command's words, so a script that uploads is not seen.

import { commitPlan, segments } from './pure'

export type Upload =
  | { kind: 'push'; dir: string; remote: string; refs: string[]; commits: boolean; isAll: boolean; adds: string[] | null }
  | { kind: 'files'; dir: string; what: string; paths: string[] }
  | { kind: 'package'; what: string }

const GIT_VALUE = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace'])

/** Joins a `cd` or `-C` folder onto the one before it. */
export const joinDir = (base: string, next: string): string =>
  next === '' ? base : base === '' || /^([/~]|\$\{?HOME)/.test(next) ? next : `${base.replace(/\/$/, '')}/${next}`

/** `~` and `$HOME` spelled out; null when the folder or file depends on something unknown. */
export const expand = (path: string, home: string): string | null => {
  const out = path.replace(/^(~(?=\/|$)|\$HOME\b|\$\{HOME\})/, home === '' ? '$HOME' : home)

  return /[$`*?]/.test(out) ? null : out
}

const flagless = (w: readonly string[]) => w.filter(x => !x.startsWith('-') && !/^\d?[<>]/.test(x))

// options of scp and rsync that take the next word as their value: a key, a port, a program, a pattern
const COPY_VALUE = new Set([
  '-i', '-P', '-o', '-F', '-c', '-l', '-S', '-J', '-D', '-X', '-B',
  '-e', '--rsh', '-f', '--filter', '--exclude', '--include', '--exclude-from', '--include-from',
  '--password-file', '--log-file', '--timeout', '--port', '-T', '--temp-dir', '--chmod', '--chown',
  '--partial-dir', '--backup-dir', '-M', '--remote-option', '--rsync-path', '--compare-dest', '--link-dest',
])

/** The words of a copy command that are files or the destination: options and their values left out. */
export const copyOperands = (w: readonly string[]): string[] => {
  const out: string[] = []

  for (let i = 0; i < w.length; i += 1) {
    const x = w[i] ?? ''

    if (COPY_VALUE.has(x)) {
      i += 1
    } else if (!x.startsWith('-') && !/^\d?[<>]/.test(x)) {
      out.push(x)
    }
  }

  return out
}

const gitCall = (w: readonly string[]): { sub: string; dir: string; rest: string[] } => {
  let i = 1
  let dir = ''

  while (i < w.length && (w[i] ?? '').startsWith('-')) {
    if (w[i] === '-C') {
      dir = joinDir(dir, w[i + 1] ?? '')
    }
    i += GIT_VALUE.has(w[i] ?? '') ? 2 : 1
  }

  return { sub: w[i] ?? '', dir, rest: w.slice(i + 1) }
}

const curlFiles = (w: readonly string[]): string[] => {
  if (w.some(x => /^(https?:\/\/)?(localhost|127\.0\.0\.1|\[::1\])([:/]|$)/.test(x))) {
    return []
  }
  const files: string[] = []

  w.forEach((x, i) => {
    const value = w[i + 1] ?? ''

    if (x === '-T' || x === '--upload-file') {
      files.push(value)
    } else if (x === '-F' || x === '--form') {
      files.push(/=[@<]([^;]+)/.exec(value)?.[1] ?? '')
    } else if (x === '-d' || x === '--data' || x === '--data-binary') {
      files.push(value.startsWith('@') ? value.slice(1) : '')
    }
  })

  return files.filter(f => f !== '' && f !== '-')
}

/** Every upload a command line asks for, with the folder each one runs in. */
export const uploadsOf = (command: string): Upload[] => {
  const found: Upload[] = []
  let dir = ''

  for (const raw of segments(command)) {
    const w = raw[0] === 'sudo' ? raw.slice(1) : raw
    const cmd = (w[0] ?? '').split('/').pop() ?? ''
    const isDry = w.includes('--dry-run')

    if (cmd === 'cd') {
      dir = joinDir(dir, w[1] ?? '~')
    } else if (cmd === 'git') {
      const git = gitCall(w)

      if (git.sub === 'push' && !isDry && !git.rest.some(x => x === '-n' || x === '-d' || x === '--delete')) {
        const [remote = '', ...specs] = flagless(git.rest)
        const every = git.rest.some(x => x === '--all' || x === '--mirror' || x === '--tags')
        const refs = every ? ['--all'] : specs.map(s => s.replace(/^\+/, '').split(':')[0] ?? '').filter(Boolean)
        const plan = commitPlan(command)
        found.push({
          kind: 'push',
          dir: joinDir(dir, git.dir),
          remote: /^[\w.-]+$/.test(remote) ? remote : '',
          refs: refs.length === 0 ? ['HEAD'] : refs,
          commits: plan.isCommit,
          isAll: plan.isAll,
          adds: plan.isAddAll ? [] : plan.added.length > 0 ? plan.added : null,
        })
      }
    } else if (cmd === 'curl') {
      const paths = curlFiles(w)

      if (paths.length > 0) {
        found.push({ kind: 'files', dir, what: 'a file sent with curl', paths })
      }
    } else if ((cmd === 'scp' || cmd === 'rsync') && !isDry) {
      const list = copyOperands(w.slice(1))
      const to = list[list.length - 1] ?? ''
      const paths = list.slice(0, -1).filter(p => !p.includes(':'))

      if (/^[\w.@-]+:/.test(to) && paths.length > 0) {
        found.push({ kind: 'files', dir, what: `files copied with ${cmd}`, paths })
      }
    } else if (cmd === 'gh' && w[1] === 'release' && (w[2] === 'create' || w[2] === 'upload')) {
      // the first word is the tag; the ones with a dot or slash are files
      const paths = flagless(w.slice(4)).filter(p => /[./]/.test(p) && !p.includes('://'))

      if (paths.length > 0) {
        found.push({ kind: 'files', dir, what: 'release files', paths })
      }
    } else if (cmd === 'gh' && w[1] === 'gist' && w[2] === 'create') {
      const paths = flagless(w.slice(3)).filter(p => /[./]/.test(p))

      if (paths.length > 0) {
        found.push({ kind: 'files', dir, what: 'a gist', paths })
      }
    } else if ((cmd === 'npm' || cmd === 'pnpm' || cmd === 'yarn' || cmd === 'bun') && w[1] === 'publish' && !isDry) {
      found.push({ kind: 'package', what: `a package published with ${cmd}` })
    }
  }

  return found
}

// ------------------------------------------------------------------ what looks private

const KEY =
  /(sk-[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|AKIA[0-9A-Z]{16}|xox[abpr]-[A-Za-z0-9-]{10,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/
// in files only a quoted value counts, so `password = input.password` is not a finding
const ASSIGNED = /\b(password|passwd|api[_-]?key|secret|access[_-]?token)["']?\s*[:=]\s*["'][^"'\s${}<>]{8,}["']/i

export type Mine = { home: string; email: string }

const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The kinds of private thing a text holds. The values themselves are never returned. */
export const privateIn = (text: string, mine: Mine): string[] =>
  [
    KEY.test(text) || ASSIGNED.test(text) ? 'a key or password' : '',
    mine.home.length > 3 && new RegExp(`${escaped(mine.home)}(?![\\w.-])`).test(text) ? 'your home folder path' : '',
    mine.email.includes('@') && !/noreply|example\./i.test(mine.email) && text.toLowerCase().includes(mine.email.toLowerCase()) ? 'your email address' : '',
  ].filter(Boolean)

/** The lines a patch adds, by file. */
export const addedByFile = (patch: string): Map<string, string> => {
  const files = new Map<string, string[]>()
  let file = 'a file'

  for (const line of patch.split('\n')) {
    if (line.startsWith('+++ ')) {
      file = line.slice(4).replace(/^b\//, '')
    } else if (line.startsWith('+')) {
      const kept = files.get(file)

      if (kept === undefined) {
        files.set(file, [line.slice(1)])
      } else {
        kept.push(line.slice(1))
      }
    }
  }

  return new Map([...files].map(([name, lines]) => [name, lines.join('\n')]))
}
