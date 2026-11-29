import { expect, mock, test } from 'claude-code/testing'

import { bannerSvg, perDay } from './look'
import { groupNews, newsText, sortCommit, splitArgs, wantedOf } from './notes'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
const PANE = { plugin: 'studio', component: 'Pane', requestId: 'studio-news', surface: 'desktop', props: { title: "What's new", isFocused: true, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as any

const world = (on: (...args: any[]) => unknown, git: { tag?: string; log: string; isRepo?: boolean; only?: string }, saved: Record<string, unknown> = {}) => {
  const w = { opened: [] as string[], filled: [] as string[], asked: [] as string[], saved }

  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('tool.register', (_: unknown, e: { name: string }) => ({ value: { tool: e.name } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: w.saved[e.key] }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    w.saved[e.key] = e.value

    return { value: undefined }
  })
  on('env.get', () => ({ value: '/home/someone' }))
  on('process.run', (_: unknown, e: any) => {
    const line = (e.argv ?? e.command ?? []).join(' ')
    w.asked.push(line)

    if (line.includes(' describe ')) {
      return { value: { exitCode: git.tag === undefined ? 128 : 0, stdout: `${git.tag ?? ''}\n`, stderr: '' } }
    }

    const cwd = String(e.init?.cwd ?? '')
    const isRepo = git.only === undefined ? git.isRepo !== false : cwd === git.only
    const stdout = line.includes(' log ') ? git.log : line.includes('rev-parse') && isRepo ? 'true\n' : ''

    return { value: { exitCode: isRepo ? 0 : 128, stdout, stderr: '' } }
  })
  on('ui.open', (_: unknown, e: { id: string }) => {
    w.opened.push(e.id)

    return { value: { isPlaced: true } }
  })
  on('prompt.fill', (_: unknown, e: { text: string }) => {
    w.filled.push(e.text)

    return { isFilled: true }
  })
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }))

  return w
}

// the heading is a picture, so what it says is read from its description
const words = async (ui: any) =>
  [
    ...(await ui.findAll({ type: 'Svg' })).map((n: any) => String(n.props.alt)),
    ...(await ui.findAll({ type: 'Text' })).map((n: any) => (n.children ?? []).join('')),
  ].join('\n')

test('commit subjects are sorted into plain groups', async () => {
  expect(sortCommit('feat(ui): add dark mode.')).toEqual({ group: 'New', line: 'Add dark mode' })
  expect(sortCommit('Fix the crash on start').group).toBe('Fixed')
  expect(sortCommit('chore: bump versions').group).toBe('Behind the scenes')
  expect(sortCommit('Calmer colors').group).toBe('Changed')
  expect(groupNews(['Add a', 'Add a', 'Fix b']).map(g => g[0])).toEqual(['New', 'Fixed'])
  expect(newsText(['Add a', 'chore: tidy'])).toBe("## What's new\n\n**New**\n- Add a")
  expect(newsText(['chore: tidy'])).toContain('- Tidy')
  expect(wantedOf('7d')).toEqual({ kind: 'days', n: 7 })
  expect(wantedOf('500')).toEqual({ kind: 'count', n: 100 })
  expect(wantedOf('; rm -rf')).toEqual({ kind: 'auto' })
})

test('/whatsnew reads since the last tag and only fills the box', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, { tag: 'v1.2', log: 'Add a launcher\nFix a typo\n' })
  await $.session.start(START)
  const done = (await $.command.run({ command: 'whatsnew', args: '' } as any)) as any

  expect(done.text).toBe("What's new: 2 commits since v1.2.")
  expect(w.saved.projects).toEqual(['/work/demo'])
  expect(w.opened).toEqual(['studio-news'])
  expect(w.asked.some(x => x.includes('v1.2..HEAD --'))).toBe(true)
  const ui = await $.ui.mount(PANE)
  expect(await words(ui)).toContain('• Add a launcher')
  await ui.press({ key: 'news-fill' })
  expect(w.filled[0]).toContain('**Fixed**\n- Fix a typo')
  await ui.press({ key: 'news-ask' })
  expect(w.filled[1]).toContain('invent nothing')
  await ui.press({ key: 'news-7d' })
  expect(w.asked.some(x => x.includes('--since=7.days'))).toBe(true)
  await ui.unmount()
})

test('without a tag it takes the latest commits; without git it says so', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const git = { log: 'Calmer colors\n', isRepo: true }
  const w = world(on, git)
  await $.session.start(START)
  expect(((await $.command.run({ command: 'whatsnew', args: '' } as any)) as any).text).toBe("What's new: Latest 1 commit.")
  expect(w.asked.some(x => x.includes('-n20 --'))).toBe(true)
  git.isRepo = false
  // the chat folder lost its git: the project used last is shown instead, and named
  w.saved.projects = []
  expect(((await $.command.run({ command: 'whatsnew', args: '' } as any)) as any).text).toBe("No git history could be read in this chat's folder.")
})

test('from a chat without git, the last project is shown and named', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, { log: 'Add a thing\n', only: '/home/someone/app' }, { projects: ['/home/someone/app'] })
  await $.session.start(START)
  const done = (await $.command.run({ command: 'whatsnew', args: '' } as any)) as any

  expect(done.text).toBe("What's new: app · Latest 1 commit.")
  expect(w.saved.projects).toEqual(['/home/someone/app'])
  const ui = await $.ui.mount(PANE)
  expect(await words(ui)).toContain('• Add a thing')
  await ui.unmount()
})

test('a folder can be typed, with ~ and a range', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, { log: 'Fix it\n', only: '/home/someone/my app' })
  await $.session.start(START)
  expect(splitArgs('~/my app 7d')).toEqual({ folder: '~/my app', rest: '7d' })
  expect(splitArgs('30')).toEqual({ folder: '', rest: '30' })
  const done = (await $.command.run({ command: 'whatsnew', args: '~/my app 7d' } as any)) as any

  expect(done.text).toBe("What's new: my app · 1 commit in the last 7 days.")
  expect(w.saved.projects).toEqual(['/home/someone/my app'])
  const ui = await $.ui.mount(PANE)
  await ui.input({ key: 'news-folder', text: '~/nowhere', kind: 'submit' } as any)
  expect(await words(ui)).toContain('No git history could be read in nowhere.')
  await ui.press({ key: 'news-project-0' })
  expect(await words(ui)).toContain('my app · Latest 1 commit')
  await ui.unmount()
})

test('the banner holds any folder name and says the counts', async () => {
  const picture = bannerSvg("What's new", '<a&b> "x" · Latest 2 commits', { stats: [{ n: 2, label: 'new', color: '#9FE1CB' }] })

  expect(picture.source).toContain('&lt;a&amp;b&gt; &quot;x&quot;')
  expect(picture.source).not.toContain('<a&b>')
  expect(picture.source).toContain('>2</text>')
  expect([picture.width, picture.height]).toEqual([360, 148])
})

test('the banner moves only when asked and shows commits per day', async () => {
  const now = new Date(2026, 10, 29, 12).getTime()
  const days = perDay(['2026-11-29', '2026-11-29', '2026-11-28', '2026-01-01'], now)

  expect(days.length).toBe(14)
  expect(days.slice(-2)).toEqual([1, 2])
  const still = bannerSvg("What's new", 'x', { bars: days })
  const moving = bannerSvg("What's new", 'x', { bars: days, isMoving: true })
  expect(still.source).not.toContain('<animate')
  expect(moving.source).toContain('repeatCount="indefinite"')
  expect(still.source).toContain('commits per day')
  expect(still.height).toBe(210)
  expect(bannerSvg('Go', 'x', { bars: [0, 0] }).height).toBe(96)
})

test('the chosen range is marked and moving banners can be switched off', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, { log: 'Add a\n' }, { off: ['banners'] })
  await $.session.start(START)
  await $.command.run({ command: 'whatsnew', args: '7d' } as any)
  const ui = await $.ui.mount(PANE)

  expect((await ui.find({ type: 'Button', key: 'news-7d' }))?.props.variant).toBe('primary')
  expect((await ui.find({ type: 'Button', key: 'news-auto' }))?.props.variant).toBeUndefined()
  expect(String((await ui.find({ type: 'Svg' }))?.props.source)).not.toContain('<animate')
  expect(w.opened).toEqual(['studio-news'])
  await ui.unmount()
})
