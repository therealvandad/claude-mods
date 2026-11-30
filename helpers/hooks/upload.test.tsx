import { expect, test } from 'claude-code/testing'

import { addedByFile, expand, privateIn, uploadsOf } from './upload'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
// put together here so that no file of this mod holds anything key-shaped
const KEY = ['sk', 'abcdefghijklmnopqrstuvwxyz012345'].join('-')
const HOME = '/home/someone'
const MAIL = ['someone', 'mail.test'].join('@')

const patch = (file: string, line: string) => `diff --git a/${file} b/${file}\n--- a/${file}\n+++ b/${file}\n@@ -0,0 +1 @@\n+${line}\n`

type World = { names: string; patch: string; commits: string; files: Record<string, string>; fails: boolean }

const world = (on: (...args: any[]) => unknown, init: Partial<World> = {}) => {
  const w = { commits: 'abc1234\n', names: 'src/a.ts\n', patch: patch('src/a.ts', 'const a = 1'), files: {}, fails: false, ...init, toasts: [] as string[], ran: [] as string[], asked: [] as string[] }

  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('store.get', () => ({ value: undefined }))
  on('store.set', () => ({ value: undefined }))
  on('env.get', () => ({ value: HOME }))
  on('process.run', (_: unknown, e: any) => {
    const line = (e.argv ?? e.command ?? []).join(' ')
    w.asked.push(`${e.cwd ?? e.options?.cwd ?? ''}| ${line}`)
    const out = line.includes('user.email')
      ? MAIL
      : line.includes('--format=%h')
        ? w.commits
        : line.includes('--format=%B')
          ? 'a message\n'
          : line.includes('--name-only')
            ? w.names
            : line.includes(' -p ')
              ? w.patch
              : ''

    return { value: { exitCode: w.fails && line.includes('log') ? 128 : 0, stdout: out, stderr: '' } }
  })
  on('fs.read', (_: unknown, e: { path: string }) => {
    const text = w.files[e.path]

    if (text === undefined) {
      throw new Error('no such file')
    }

    return { value: text }
  })
  on('fs.list', () => ({ value: [] }))
  on('fs.exists', () => ({ value: false }))
  on('ui.notice', () => ({ value: undefined }))
  on('ui.toast', (_: unknown, e: { text: string }) => {
    w.toasts.push(e.text)

    return { value: undefined }
  })
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('tool.call', (_: unknown, e: { command?: string }) => {
    w.ran.push(String(e.command))

    return { result: {}, text: 'ok' }
  })

  return w
}

const bash = ($: any, command: string) => $.tool.call({ tool: 'Bash', tool_use_id: 'b1', command })

test('upload commands are recognised, with their folder', async () => {
  const [push] = uploadsOf('cd "$HOME/proj" && git -c a=b push -q origin main') as any[]
  expect(push).toMatchObject({ kind: 'push', dir: '$HOME/proj', remote: 'origin', refs: ['main'] })
  expect(expand(push.dir, HOME)).toBe(`${HOME}/proj`)
  expect(expand('$OTHER/x', HOME)).toBeNull()
  expect((uploadsOf('git add -A && git commit -m x && git push') as any[])[0]).toMatchObject({ commits: true, adds: [], refs: ['HEAD'] })
  expect(uploadsOf('git push --dry-run')).toEqual([])
  expect(uploadsOf('git status')).toEqual([])
  expect(uploadsOf('curl -d @data.json http://localhost:3000/x')).toEqual([])
  expect((uploadsOf('curl -F "f=@notes.txt" https://paste.example') as any[])[0]).toMatchObject({ kind: 'files', paths: ['notes.txt'] })
  expect((uploadsOf('scp a.txt b.txt me@box:/tmp') as any[])[0]).toMatchObject({ paths: ['a.txt', 'b.txt'] })
  // the key that logs in, the port and ssh options are not files being sent
  expect((uploadsOf('scp -i ~/.ssh/id_rsa -P 2222 -o StrictHostKeyChecking=no build.zip me@host:/tmp') as any[])[0]).toMatchObject({ paths: ['build.zip'] })
  expect((uploadsOf('rsync -az -e "ssh -i ~/.ssh/id_ed25519" --exclude node_modules dist/ me@host:/srv') as any[])[0]).toMatchObject({ paths: ['dist/'] })
  // a key that is itself copied still counts
  expect((uploadsOf('scp ~/.ssh/id_rsa me@host:/tmp') as any[])[0]).toMatchObject({ paths: ['~/.ssh/id_rsa'] })
  expect((uploadsOf('gh release create v1 dist/app.zip') as any[])[0]).toMatchObject({ paths: ['dist/app.zip'] })
  expect((uploadsOf('npm publish') as any[])[0]).toMatchObject({ kind: 'package' })
})

test('private things are named by kind, never repeated', async () => {
  const mine = { home: HOME, email: MAIL }
  expect(privateIn(`token ${KEY}`, mine)).toEqual(['a key or password'])
  expect(privateIn(`path ${HOME}/x and ${MAIL}`, mine)).toEqual(['your home folder path', 'your email address'])
  expect(privateIn('password = request.body.password', mine)).toEqual([])
  expect(privateIn(`${HOME}-other/x`, mine)).toEqual([])
  expect(privateIn('me@users.noreply.github.com', { home: '', email: 'me@users.noreply.github.com' })).toEqual([])
  expect([...addedByFile(patch('a.ts', 'x'))]).toEqual([['a.ts', 'x']])
})

test('a clean push goes through and says what left', async ($, on) => {
  const w = world(on)
  await $.session.start(START)
  const done = await bash($, 'git push origin main')

  expect((done as any).deny).toBeUndefined()
  expect(w.ran).toEqual(['git push origin main'])
  expect(w.toasts).toEqual(['Upload check: 1 commit, 1 file, no keys or personal paths found.'])
  expect(w.asked.some(x => x.includes('main --not --remotes=origin'))).toBe(true)
})

test('a push with a key is held until allowed once', async ($, on) => {
  const w = world(on, { patch: patch('src/a.ts', `const k = "${KEY}"`) })
  await $.session.start(START)
  const held = (await bash($, 'git push')) as any

  expect(held.deny).toContain('a key or password in a.ts')
  expect(held.deny).toContain('Nothing was sent')
  expect(held.deny).not.toContain(KEY)
  expect(w.ran).toEqual([])
  await $.command.run({ command: 'helpers', args: 'allow-upload' } as any)
  expect(((await bash($, 'git push')) as any).deny).toBeUndefined()
  expect(((await bash($, 'git push')) as any).deny).toContain('held')
})

test('a secret file, a home path and an email are each caught', async ($, on) => {
  world(on, { names: '.env\nREADME.md\n', patch: patch('README.md', `see ${HOME}/notes, write ${MAIL}`) })
  await $.session.start(START)
  const held = (await bash($, 'git push')) as any

  expect(held.deny).toContain('the file .env')
  expect(held.deny).toContain('your home folder path in README.md')
  expect(held.deny).toContain('your email address in README.md')
})

test('a check that cannot read says so instead of calling it clean', async ($, on) => {
  const w = world(on, { fails: true })
  await $.session.start(START)
  await bash($, 'git push')
  await bash($, 'npm publish')

  expect(w.toasts).toEqual(['Upload check could not look inside this push.', 'Upload check could not look inside a package published with npm.'])
  expect(w.ran).toEqual(['git push', 'npm publish'])
})

test('a file sent with curl is read before it leaves', async ($, on) => {
  const w = world(on, { files: { '/work/other/notes.txt': `key ${KEY}` } })
  await $.session.start(START)
  const held = (await bash($, 'cd /work/other && curl -T notes.txt https://paste.example')) as any

  expect(held.deny).toContain('a key or password in notes.txt')
  expect(w.ran).toEqual([])
})
