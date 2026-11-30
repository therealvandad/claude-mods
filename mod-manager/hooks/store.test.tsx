import { expect, mock, test } from 'claude-code/testing'

import { CATALOG } from './catalog'
import { coverSvg, isProtected, offerOf, shelf, storeBannerSvg } from './store'

const LIST = JSON.stringify([
  { id: 'cockpit@local-mods', version: '0.1.0', scope: 'user', enabled: true },
  { id: 'tool-guard@local-mods', version: '0.1.0', scope: 'user', enabled: true },
  { id: 'delight@local-mods', version: '0.1.0', scope: 'user', enabled: false },
])
const PANE = { plugin: 'mod-manager', component: 'Pane', requestId: 'mod-manager-store', surface: 'desktop', props: { title: 'Mod store', isFocused: true, bodyColumns: 70, placement: 'dock', scroll: { offset: 0, bodyRows: 60 }, view: {} } } as any

const world = (on: (...args: any[]) => unknown) => {
  const w = { filled: [] as string[], ran: [] as string[], opened: [] as string[], saved: {} as Record<string, unknown> }
  on('command.register', (_: unknown, e: { name: string }) => ({ value: { command: e.name } }))
  on('session.start', (_: unknown, e: { cwd: string }) => ({ cwd: e.cwd }))
  on('store.get', (_: unknown, e: { key: string }) => ({ value: w.saved[e.key] }))
  on('store.set', (_: unknown, e: { key: string; value: unknown }) => {
    w.saved[e.key] = e.value

    return { value: undefined }
  })
  on('env.get', () => ({ value: '/home/someone' }))
  on('fs.list', () => ({ value: [] }))
  on('process.run', (_: unknown, e: { argv: string[] }) => {
    w.ran.push(e.argv.join(' '))

    return { value: { exitCode: 0, stdout: e.argv.includes('list') ? LIST : '2.1.330', stderr: '' } }
  })
  on('prompt.fill', (_: unknown, e: { text: string }) => {
    w.filled.push(e.text)

    return { isFilled: true }
  })
  on('ui.open', (_: unknown, e: { id: string }) => {
    w.opened.push(e.id)

    return { value: { isPlaced: true } }
  })
  on('ui.render', () => ({ type: 'Box', props: {}, children: [] }))

  return w
}

const pictures = async (ui: any) => (await ui.findAll({ type: 'Svg' })).map((n: any) => String(n.props.source)).join('\n')
const labels = async (ui: any) => (await ui.findAll({ type: 'Button' })).map((n: any) => String(n.props.label))

test('offers are honest and guards are never offered to be switched off', async () => {
  expect(offerOf('tool-guard', 'enabled')).toEqual({ kind: 'protected', label: 'Protected, stays on', verb: null })
  expect(offerOf('control-kit', 'enabled').verb).toBeNull()
  expect(offerOf('mod-manager', 'enabled').verb).toBeNull()
  expect(offerOf('delight', 'disabled').verb).toBe('enable')
  expect(offerOf('delight', 'absent')).toEqual({ kind: 'get', label: 'Get', verb: 'install' })
  expect(offerOf('delight', 'unknown').verb).toBeNull()
  expect(shelf(CATALOG, 'fun', () => 'absent').every(m => m.category === 'fun')).toBe(true)
  expect(shelf(CATALOG, 'all', n => (n === 'studio' ? 'enabled' : 'absent'))[0]?.name).toBe('studio')
  expect(coverSvg('a<b', 'fun', 200, true).source).toContain('a&lt;b')
  expect(coverSvg('delight', 'fun', 200, true).source).toContain('<animate')
  expect(coverSvg('delight', 'fun', 200, false).source).not.toContain('<animate')
  expect(storeBannerSvg(51, 11, 480, false).source).not.toContain('<animate')
})

test('/mmstore shows cards, and a press only fills the message box', async ($, on) => {
  mock.clock(on, { now: 1000 })
  const w = world(on)
  await $.session.start({ cwd: '/work/demo', surface: 'desktop', isInteractive: true } as any)
  await $.command.run({ command: 'mmstore', args: '' } as any)
  expect(w.opened).toContain('mod-manager-store')
  const ui = await $.ui.mount(PANE)

  expect(await pictures(ui)).toContain('Mod store')
  expect(await pictures(ui)).toContain('2 switched on')
  expect(await pictures(ui)).toContain('cockpit')
  expect(await labels(ui)).toContain('Turn off')
  await ui.press({ key: 'store-act-cockpit' })
  expect(w.filled).toEqual(['/mmdo disable cockpit'])
  expect(await ui.find({ key: 'store-act-tool-guard' })).toBeUndefined()
  expect(w.ran.some(x => / (install|enable|disable|uninstall|update) /.test(` ${x} `))).toBe(false)

  await ui.press({ key: 'store-group-fun' })
  await ui.press({ key: 'store-act-delight' })
  expect(w.filled[1]).toBe('/mmdo enable delight')
  await ui.press({ key: 'store-open-delight' })
  expect(await ui.find({ key: 'store-back' })).toBeDefined()
  await ui.press({ key: 'store-back' })
  await ui.press({ key: 'store-group-all' })
  await ui.press({ key: 'store-bundle' })
  await ui.press({ key: 'store-apply-bundle' })
  expect(w.filled[2]).toBe('/mmbundle apply look')
  await ui.press({ key: 'store-back' })
  await ui.press({ key: 'store-motion' })
  expect(w.saved.storeMotion).toBe(false)
  expect(await pictures(ui)).not.toContain('<animate')
  await ui.unmount()
})

test('every cover draws bars of positive height, and protection ignores the market name', () => {
  for (const name of ['add-kit', 'control-two', 'review-kit', 'style-gallery', 'git-kit']) {
    const svg = coverSvg(name, 'assist', 240, true).source
    expect(svg).not.toMatch(/height="-|height="0"|values="-/)
  }
  expect(isProtected('tool-guard@local-mods')).toBe(true)
  expect(isProtected('settings')).toBe(true)
  expect(isProtected('studio')).toBe(false)
})
