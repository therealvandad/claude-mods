import { expect, mock, test } from 'claude-code/testing'

import { commitMessage, commitSvg, isPushCommand, levelUpSvg, passedCount, pushSvg, pushTarget, squashSvg, testsSvg } from './moments'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
const BAND = { plugin: 'studio', component: 'AbovePrompt', surface: 'desktop', props: { hasSurvey: false, isWorking: false, maxRows: 40, bodyColumns: 80 } } as any
const row = (id: string, tool = 'Bash') => ({ plugin: 'studio', component: 'ToolUse', surface: 'desktop', requestId: id, props: { tool_use_id: id, tool, input: {}, isRunning: false, isErrored: false, isInterrupted: false } }) as any

const world = (on: (...args: any[]) => unknown, init: Record<string, unknown> = {}) => {
  const w = { saved: { ...init } as Record<string, unknown>, fail: false, out: '' }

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
  on('fs.exists', () => ({ value: true }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.toast', () => ({ value: undefined }))
  on('turn.start', (_: unknown, e: { turnId: string }) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('tool.call', () => (w.fail ? { result: {}, isError: true, text: 'boom' } : { result: { stdout: w.out }, text: w.out }))
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }))

  return w
}

const bash = ($: any, id: string, command: string, agentId?: string) => $.tool.call({ tool: 'Bash', tool_use_id: id, command, ...(agentId === undefined ? {} : { agentId }) } as any)
const picture = async (ui: any) => (await ui.findAll({ type: 'Svg' })).map((n: any) => String(n.props.source)).join('\n')

test('commits, pushes and passing counts are read from the words', () => {
  expect(commitMessage('git commit -m "Add stats tab"')).toBe('Add stats tab')
  expect(commitMessage("git commit -qm 'fix it'")).toBe('fix it')
  expect(commitMessage('git commit -F msg.txt')).toBe('')
  expect(isPushCommand('git -c credential.helper= push origin main')).toBe(true)
  expect(isPushCommand('git push --dry-run')).toBe(false)
  expect(isPushCommand('echo git push')).toBe(false)
  expect(pushTarget('git push origin main')).toBe('origin/main')
  expect(pushTarget('git push -u origin HEAD:feature/x')).toBe('origin/feature/x')
  expect(pushTarget('git push')).toBe('')
  expect(passedCount(' 48 pass\n 0 fail')).toBe(48)
  expect(passedCount('Tests: 12 passed, 12 total')).toBe(12)
  expect(passedCount('Ran 7 tests in 0.1s\n\nOK')).toBe(7)
  expect(passedCount('all good')).toBeNull()
})

test('each moment moves once, and is drawn still without movement', () => {
  for (const p of [commitSvg('Add <b> & co', true), pushSvg('origin/main', true), squashSvg(true), testsSvg(48, true), levelUpSvg(5, 'Builder', 520, true)]) {
    expect(p.source).toContain('fill="freeze"')
    expect(p.source).not.toContain('indefinite')
  }

  for (const p of [commitSvg('x', false), pushSvg('', false), squashSvg(false), testsSvg(null, false), levelUpSvg(5, 'Architect', 520, false)]) {
    expect(p.source).not.toContain('<animate')
  }
  expect(commitSvg('Add <b> & co', false).source).toContain('Add &lt;b&gt; &amp; co')
  expect(testsSvg(48, false).source).toContain('+48')
  expect(levelUpSvg(12, 'Architect', 520, false).source).toContain('You are now an Architect')
})

test('the right moment goes under each row, plays while fresh, then stays still', async ($, on) => {
  const clock = mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  await $.turn.start({ text: 'go', turnId: 't' })
  await bash($, 'c1', 'git commit -m "Add stats"')
  await bash($, 'p1', 'git push origin main')
  w.out = ' 48 pass\n 0 fail'
  await bash($, 't1', 'npm test')
  w.out = ''
  await bash($, 'x1', 'ls')
  await bash($, 's1', 'git commit -m sub', 'agent-1')

  const commit = await $.ui.mount(row('c1'))
  expect(await picture(commit)).toContain('COMMITTED')
  expect(await picture(commit)).toContain('<animate')
  await commit.unmount()
  const push = await $.ui.mount(row('p1'))
  expect(await picture(push)).toContain('Sent to origin/main')
  await push.unmount()
  const tests = await $.ui.mount(row('t1'))
  expect(await picture(tests)).toContain('48 passed')
  await tests.unmount()
  for (const id of ['x1', 's1']) {
    const plain = await $.ui.mount(row(id))
    expect(await picture(plain)).toBe('')
    await plain.unmount()
  }

  // a red run, then a green one: the bug is squashed
  w.fail = true
  await bash($, 't2', 'npm test')
  w.fail = false
  await bash($, 't3', 'npm test')
  const squash = await $.ui.mount(row('t3'))
  expect(await picture(squash)).toContain('Bug squashed')
  await squash.unmount()

  await clock.advance(25_000)
  const later = await $.ui.mount(row('c1'))
  expect(await picture(later)).toContain('COMMITTED')
  expect(await picture(later)).not.toContain('<animate')
  await later.unmount()
})

test('moments can be switched off', async ($, on) => {
  mock.clock(on, { now: 1000 })
  world(on, { off: ['moments'] })
  await $.session.start(START)
  await $.turn.start({ text: 'go', turnId: 't' })
  await bash($, 'c1', 'git commit -m x')
  const ui = await $.ui.mount(row('c1'))
  expect(await picture(ui)).toBe('')
  await ui.unmount()
})

test('a new level shows its card above the message box for eight seconds', async ($, on) => {
  const clock = mock.clock(on, { now: 1000 })
  // nine tasks done: the tenth reaches level 2
  world(on, { creatureTasks: 9 })
  await $.session.start(START)
  const ui = await $.ui.mount(BAND)
  await $.turn.start({ text: 'go', turnId: 't' })
  await $.turn.complete({ answer: 'ok', durationMs: 5, isAborted: false, turnId: 't', reason: 'answer' } as any)
  expect(await ui.find({ key: 'level-up' })).toBeDefined()
  expect(await picture(ui)).toContain('Level 2')
  await clock.advance(8_500)
  expect(await ui.find({ key: 'level-up' })).toBeUndefined()
  await ui.unmount()
})
