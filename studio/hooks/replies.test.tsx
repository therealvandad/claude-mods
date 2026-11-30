import { expect, mock, test } from 'claude-code/testing'

import { ageOf, choicesIn, headingsOf, headlineOf, readMinutes, sectionsOf, starredOf, wordCount } from './replies'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
const PRESENT = { plugin: 'studio', component: 'Pane', requestId: 'studio-present', surface: 'desktop', props: { title: 'Present', isFocused: true, bodyColumns: 80, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} } } as any
const STARRED = { ...PRESENT, requestId: 'studio-starred' } as any
const reply = (text: string) => ({ plugin: 'studio', component: 'AssistantMessage', surface: 'desktop', requestId: 'r', props: { text, isFirstOfReply: true } }) as any

const LONG = ['# How the badge wall works', 'word '.repeat(120), '## Streaks', 'word '.repeat(120), '## Quests', 'word '.repeat(60), '```', '# not a heading', '```'].join('\n\n')

const world = (on: (...args: any[]) => unknown, init: Record<string, unknown> = {}) => {
  const w = { saved: { ...init } as Record<string, unknown>, filled: [] as { text: string; mode: string }[], opened: [] as string[], box: '' }

  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('tool.register', (_: unknown, e: { name: string }) => ({ value: { tool: e.name } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: w.saved[e.key] }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    w.saved[e.key] = e.value

    return { value: undefined }
  })
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('fs.read', () => {
    throw new Error('missing')
  })
  on('ui.open', (_: unknown, e: { id: string }) => {
    w.opened.push(e.id)

    return { value: { isPlaced: true } }
  })
  on('ui.toast', () => ({ value: undefined }))
  on('prompt.read', () => ({ value: { text: w.box } }))
  on('prompt.fill', (_: unknown, e: { text: string; mode: string }) => {
    w.filled.push({ text: e.text, mode: e.mode })

    return { isFilled: true }
  })
  on('turn.start', (_: unknown, e: { turnId: string }) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => ({ result: {}, text: 'ok' }))
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['the reply'] }))

  return w
}

const words = async (ui: any) => (await ui.findAll({ type: 'Text' })).map((n: any) => (n.children ?? []).join('')).join('\n')

test('a reply is read for its length, headings, sections and closing choices', () => {
  expect(wordCount('one two ``` code code code ``` three')).toBe(3)
  expect([readMinutes(10), readMinutes(460), readMinutes(920)]).toEqual([1, 2, 4])
  expect(headingsOf(LONG)).toEqual(['How the badge wall works', 'Streaks', 'Quests'])
  expect(headlineOf(LONG)).toBe('How the badge wall works')
  expect(headlineOf('First sentence here. Second one.')).toBe('First sentence here.')
  const parts = sectionsOf(LONG)
  expect(parts.map(p => p.title)).toEqual(['How the badge wall works', 'Streaks', 'Quests'])
  expect(parts[2]!.body).toContain('# not a heading')
  // no headings: about a hundred and twenty words a part
  expect(sectionsOf(['word '.repeat(100), 'word '.repeat(100), 'word '.repeat(100)].join('\n\n'))).toHaveLength(3)
  expect(choicesIn('Done.\n\nWhich batch next: **Reply extras** or **More sounds**?')).toEqual(['Reply extras', 'More sounds'])
  expect(choicesIn('**Bold** in a statement.')).toEqual([])
  expect(choicesIn('Pick: **only one**?')).toEqual([])
  expect(ageOf(Date.UTC(2026, 0, 1), Date.UTC(2026, 0, 2))).toBe('yesterday')
  expect(starredOf([{ key: 'a', text: 'x', at: 1, title: 't' }, { key: 2 }, null])).toHaveLength(1)
})

test('a long reply gets its header: star, collapse, contents and present', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  const ui = await $.ui.mount(reply(LONG))
  expect(await words(ui)).toContain('1 min read · 307 words')
  const head = (await ui.findAll({ type: 'Button' })).map((b: any) => String(b.props.key))
  const key = head.find((k: string) => k.startsWith('reply-star-'))!.replace('reply-star-', '')

  await ui.press({ key: `reply-star-${key}` })
  expect(starredOf(w.saved.starred).map(s => s.title)).toEqual(['How the badge wall works'])
  await ui.press({ key: `reply-contents-${key}` })
  expect(await ui.find({ key: `reply-toc-${key}-1` })).toBeDefined()
  await ui.press({ key: `reply-toc-${key}-1` })
  expect(w.opened).toContain('studio-present')

  await ui.press({ key: `reply-fold-${key}` })
  expect(await words(ui)).toContain('How the badge wall works · 307 words hidden')
  expect(await words(ui)).not.toContain('the reply')
  await ui.press({ key: `reply-unfold-${key}` })
  expect(await words(ui)).toContain('the reply')
  await ui.unmount()

  const pane = await $.ui.mount(PRESENT)
  expect(await words(pane)).toContain('section 2 of 3')
  expect(await words(pane)).toContain('Streaks')
  await pane.press({ key: 'present-next' })
  expect(await words(pane)).toContain('section 3 of 3')
  await pane.press({ key: 'present-next' })
  expect(await words(pane)).toContain('section 3 of 3')
  await pane.unmount()

  expect(String(((await $.command.run({ command: 'starred', args: '' } as any)) as any).text)).toBe('1 starred reply.')
  const list = await $.ui.mount(STARRED)
  expect(await words(list)).toContain('★ How the badge wall works')
  await list.unmount()
})

test('short replies stay as they are; choices become buttons that keep a draft', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  const plain = await $.ui.mount(reply('A short answer.'))
  expect(await plain.findAll({ type: 'Button' })).toHaveLength(0)
  await plain.unmount()

  const ask = await $.ui.mount(reply('All done.\n\nShall I go on: **Yes, upload it** or **Not yet**?'))
  const keys = (await ask.findAll({ type: 'Button' })).map((b: any) => String(b.props.key))
  expect(keys.filter((k: string) => k.startsWith('reply-choice-'))).toHaveLength(2)
  await ask.press({ key: keys[0]! })
  expect(w.filled.at(-1)).toEqual({ text: 'Yes, upload it', mode: 'replace' })
  w.box = 'also check the tests'
  await ask.press({ key: keys[1]! })
  expect(w.filled.at(-1)).toEqual({ text: '\nNot yet', mode: 'append' })
  await ask.unmount()
})

test('/present shows the latest long reply, and the extras can be switched off', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, { off: ['replies'] })
  await $.session.start(START)
  expect(String(((await $.command.run({ command: 'present', args: '' } as any)) as any).text)).toContain('No long reply')
  await $.turn.start({ text: 'go', turnId: 't' })
  await $.turn.complete({ answer: LONG, durationMs: 5, isAborted: false, turnId: 't', reason: 'answer' } as any)
  expect(String(((await $.command.run({ command: 'present', args: '' } as any)) as any).text)).toBe('Presenting the latest long reply.')
  expect(w.opened).toContain('studio-present')
  const ui = await $.ui.mount(reply(LONG))
  expect(await ui.findAll({ type: 'Button' })).toHaveLength(0)
  await ui.unmount()
})
