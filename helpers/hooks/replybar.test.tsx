import { expect, mock, test } from 'claude-code/testing'

import { askFor, languageOf } from './pure'

const START = { cwd: '/work/demo', surface: 'desktop', isInteractive: true } as const
const reply = (text: string) => ({ plugin: 'helpers', component: 'AssistantMessage', surface: 'desktop', requestId: text, props: { text, isFirstOfReply: true } }) as any
const done = (answer: string) => ({ answer, durationMs: 5, isAborted: false, turnId: 't', reason: 'answer' }) as any

const world = (on: (...args: any[]) => unknown, saved: Record<string, unknown> = {}) => {
  const w = { saved, filled: [] as string[] }
  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: w.saved[e.key] }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    w.saved[e.key] = e.value

    return { value: undefined }
  })
  on('env.get', () => ({ value: '/home/someone' }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: '', stderr: '' } }))
  on('prompt.fill', (_: unknown, e: { text: string }) => {
    w.filled.push(e.text)

    return { isFilled: true }
  })
  on('turn.start', (_: unknown, e: { turnId: string }) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('ui.toast', () => ({ value: undefined }))
  on('ui.render', () => ({ type: 'Text', props: {}, children: ['app row'] }))

  return w
}

const keys = async (ui: any) => (await ui.findAll({ type: 'Button' })).length

test('the request texts and language names are plain', async () => {
  expect(askFor('translate')).toBe('Translate your last reply into ')
  expect(askFor('translate', 'Persian')).toBe('Translate your last reply into Persian.')
  expect(languageOf('  Persian\n')).toBe('Persian')
  expect(languageOf('فارسی')).toBe('فارسی')
  expect(languageOf('हिन्दी')).toBe('हिन्दी')
  expect(languageOf('x"; rm -rf /')).toBe('x rm -rf')
  expect(languageOf(7)).toBe('')
})

test('only the newest answer gets buttons, and they only fill the box', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start(START)
  await $.turn.complete(done('The first answer.'))
  await $.turn.complete(done('The second answer.'))
  const old = await $.ui.mount(reply('The first answer.'))
  expect(await keys(old)).toBe(0)
  const ui = await $.ui.mount(reply('The second answer.'))
  expect(await keys(ui)).toBe(5)

  await ui.press({ key: 'reply-simpler' })
  await ui.press({ key: 'reply-translate' })
  expect(w.filled[0]).toContain('simpler words')
  expect(w.filled[1]).toBe('Translate your last reply into ')

  await $.turn.start({ text: 'go', turnId: 't2' })
  expect(await keys(ui)).toBe(0)
  await old.unmount()
  await ui.unmount()
})

test('ratings are counted here, and a poor one starts a note', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on, { language: 'Persian', ratings: { good: 2, bad: 0 } })
  await $.session.start(START)
  await $.turn.complete(done('An answer.'))
  const ui = await $.ui.mount(reply('An answer.'))
  await ui.press({ key: 'reply-translate' })
  expect(w.filled[0]).toBe('Translate your last reply into Persian.')
  await ui.press({ key: 'reply-bad' })
  expect(w.saved.ratings).toEqual({ good: 2, bad: 1 })
  expect(w.filled[1]).toBe('Your last reply missed what I needed: ')
  expect(await ui.find({ key: 'reply-good' })).toBeUndefined()
  expect(((await $.command.run({ command: 'helpers', args: 'ratings' } as any)) as any).text).toContain('2 good, 1 not good')
  await ui.unmount()
})

test('the buttons can be switched off', async ($, on) => {
  mock.clock(on, { now: 1000 })
  world(on, { off: ['replybar'] })
  await $.session.start(START)
  await $.turn.complete(done('An answer.'))
  const ui = await $.ui.mount(reply('An answer.'))
  expect(await keys(ui)).toBe(0)
  await ui.unmount()
})
