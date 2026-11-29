import { atom, read, update } from 'claude-code'
import type { ElementTable, Hook, Register } from 'claude-code'

import {
  addSite,
  baseName,
  boardAfter,
  compare,
  dayOf,
  DEFAULT_OFF,
  drawingOf,
  drawingSvg,
  FEATURES,
  isTestCommand,
  keyOf,
  LONG_REPLY,
  NOTHING,
  petSvg,
  safeAsk,
  SAYS,
  tailOf,
  touchedBy,
  trailLine,
  WHITEBOARD_SCHEMA,
} from './pure'
import type { Card, Compared, Drawing, Mood, Touched } from './pure'

type Dollar = Parameters<Hook<'session.start'>>[0]
type Tab = 'board' | 'compare' | 'changed' | 'briefing'

const PANE = 'studio'
const BOARD_PANE = 'studio-whiteboard'
const TOOL = 'mcp__studio__whiteboard'
const EDITS = new Set(['Edit', 'Write', 'NotebookEdit'])
const TABS = [
  ['board', 'Task board'],
  ['compare', 'Before and after'],
  ['changed', 'What changed'],
  ['briefing', 'Briefing'],
] as const
const NO_DRAWING: Drawing = { title: '', nodes: [], edges: [], note: '' }

const panelQuery = atom({ plugin: 'studio', key: 'panelQuery' } as const, '')
const off = atom({ plugin: 'studio', key: 'off' } as const, [...DEFAULT_OFF] as string[], { shape: 'off-1' })
const tab = atom({ plugin: 'studio', key: 'tab' } as const, 'board' as Tab)
const cards = atom({ plugin: 'studio', key: 'cards' } as const, [] as Card[], { shape: 'cards-1' })
const compared = atom({ plugin: 'studio', key: 'compared' } as const, [] as Compared[], { shape: 'compared-1' })
const picked = atom({ plugin: 'studio', key: 'picked' } as const, 0)
const touched = atom({ plugin: 'studio', key: 'touched' } as const, NOTHING as Touched, { shape: 'touched-1' })
const files = atom({ plugin: 'studio', key: 'files' } as const, [] as string[], { shape: 'files-1' })
const briefing = atom({ plugin: 'studio', key: 'briefing' } as const, [] as string[], { shape: 'briefing-1' })
const drawing = atom({ plugin: 'studio', key: 'drawing' } as const, NO_DRAWING as Drawing, { shape: 'drawing-1' })
const mood = atom({ plugin: 'studio', key: 'mood' } as const, 'asleep' as Mood)
const under = atom({ plugin: 'studio', key: 'under' } as const, [] as { tail: string; short: string; trail: string }[], { shape: 'under-1' })

// This turn only; nothing redraws when these change.
let project = 'all'
let ask = ''
let turnTouched: Touched = NOTHING

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
const isOn = async (d: Dollar, id: string) => !(await read(d, off)).includes(id)

const setMood = async (d: Dollar, next: Mood) => {
  if ((await read(d, mood)) !== next) {
    await update(d, mood, () => next)
  }
}

const toggle = async (d: Dollar, id: string) => {
  const list = await read(d, off)
  const next = list.includes(id) ? list.filter(x => x !== id) : [...list, id]
  await update(d, off, () => next)
  await d.store.set('off', next)
}

const applyPreset = async (d: Dollar, name: string) => {
  const next =
    name === 'calm' ? [...new Set([...(await read(d, off)), 'pet', 'trail', 'briefing', 'summary'])] : name === 'careful' || name === 'everything' ? [...DEFAULT_OFF] : null

  if (next !== null) {
    await update(d, off, () => next)
    await d.store.set('off', next)
  }
}

const openTab = async (d: Dollar, to: Tab) => {
  await update(d, tab, () => to)
  await d.ui.open({ id: PANE, title: 'Studio' })
}

const fill = async (d: Dollar, text: string) => {
  await d.prompt.fill({ text, mode: 'insert' })
}

const registerWhiteboard = async (d: Dollar) => {
  await d.tool.register({
    name: 'whiteboard',
    description:
      'Draw a boxes-and-arrows diagram on the whiteboard panel the person can see. Use it when explaining how parts connect, an order of steps or a structure, if a picture helps more than prose. Keep to at most 12 boxes with short labels.',
    inputSchema: WHITEBOARD_SCHEMA as unknown as Record<string, unknown>,
  })
}

/** What to say when a project is opened for the first time today: where things were left. */
const brief = async (d: Dollar) => {
  const today = dayOf(await d.clock.now())

  if ((await d.store.get(`briefed:${project}`)) === today) {
    return
  }
  const last = (await d.store.get(`last:${project}`)) as { ask?: string; files?: string[] } | undefined
  const git = await d.process.run(['git', '--no-optional-locks', 'status', '--porcelain=v1', '-b'], { timeoutMs: 5000 }).catch(() => null)
  const rows = git?.exitCode === 0 ? git.stdout.split('\n').filter(Boolean) : []
  const branch = /^## ([^.\s]+)/.exec(rows[0] ?? '')?.[1]
  const lines = [
    last?.ask ? `Last time you asked: ${last.ask}` : '',
    last?.files?.length ? `Files changed then: ${strings(last.files).join(', ')}` : '',
    branch ? `Now on branch ${branch}, ${rows.length - 1} uncommitted file${rows.length === 2 ? '' : 's'}.` : '',
  ].filter(Boolean)

  if (lines.length === 0) {
    return
  }
  await update(d, briefing, () => lines)
  await d.store.set(`briefed:${project}`, today)

  if (await isOn(d, 'briefing')) {
    d.ui.toast(`Briefing: ${lines[0]} (/brief for more)`.slice(0, 200))
  }
}

const summarize = async (d: Dollar, answer: string): Promise<string> => {
  const reply = await d.model.complete({
    model: 'claude-haiku-5-5',
    system: 'Say the single most important point of the text in one short plain sentence. Output only the sentence.',
    prompt: answer.slice(0, 8000),
    maxTokens: 120,
    timeoutMs: 20_000,
  })

  return reply.isAnswered ? reply.text.replace(/\s+/g, ' ').trim().slice(0, 220) : ''
}

export const register: Register = on => {
  // This mod's section in the shared "Mod manager" panel, following its search box and presets.
  on('ui.render', { component: 'Pane', plugin: '*', requestId: 'mod-settings' }, async ($, e, next) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const list = await read($, off)
    const query = await read($, panelQuery)
    const rows = [...FEATURES.map(f => ({ key: `st-${f.id}`, label: f.label, value: list.includes(f.id) ? 'Off' : 'On', press: () => toggle($, f.id) })), { key: 'st-open', label: 'Task board and comparisons', value: 'Open', press: () => openTab($, 'board') }]
      .filter(r => query === '' || r.label.toLowerCase().includes(query))

    return (
      <Box flexDirection="column">
        {await next(e)}
        {rows.length > 0 && (
          <Box flexDirection="column" marginTop="md" gap="sm">
            <Text weight="bold">Studio</Text>
            {rows.map(r => (
              <Box justifyContent="space-between" gap="sm">
                <Text>{r.label}</Text>
                <Button key={r.key} variant={r.value === 'On' ? 'primary' : undefined} label={r.value} onPress={r.press} />
              </Box>
            ))}
          </Box>
        )}
      </Box>
    )
  })

  on('ui.input', { plugin: 'mod-manager', element: 'find-setting' }, async ($, e, next) => {
    const done = await next(e)
    await update($, panelQuery, () => String((e as unknown as { value?: unknown }).value ?? '').toLowerCase().trim())

    return done
  })

  on('ui.press', { plugin: 'mod-manager', element: /^preset-(calm|careful|everything)$/ }, async ($, e, next) => {
    const done = await next(e)
    await applyPreset($, String((e as unknown as { element?: unknown }).element ?? '').replace('preset-', ''))

    return done
  })

  on('session.start', async ($, e, next) => {
    for (const [name, description] of [
      ['studio', 'Task board, before and after, what changed, briefing'],
      ['board', "Claude's tasks as a board"],
      ['compare', 'Before and after of recent edits'],
      ['changed', 'What this chat installed, deleted and contacted'],
      ['brief', 'Where this project was left'],
      ['whiteboard', "Claude's last diagram"],
    ] as const) {
      await $.command.register({ name, description }).catch(() => undefined)
    }
    project = keyOf(e.cwd)
    ask = ''
    turnTouched = NOTHING
    const saved = await $.store.get('off').catch(() => undefined)
    await update($, off, () => (saved === undefined ? [...DEFAULT_OFF] : strings(saved)))
    await registerWhiteboard($).catch(() => undefined)
    await brief($).catch(() => undefined)

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.command === undefined && e.isMeta !== true && e.text.trim() !== '') {
      ask = safeAsk(e.text)
    }

    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      turnTouched = NOTHING
      await setMood($, 'watching')
    }

    return next(e)
  })

  // Claude's own tool: answered here, so nothing runs and nothing needs allowing.
  on('tool.call', { tool: TOOL }, async ($, e) => {
    if (!(await isOn($, 'whiteboard'))) {
      return { result: 'The whiteboard is switched off. Explain in words instead.' }
    }
    const next = drawingOf(e as unknown as Record<string, unknown>)

    if (next === null) {
      return { result: 'Nothing was drawn: give at least one node with an id and a label.' }
    }
    await update($, drawing, () => next)
    await $.ui.open({ id: BOARD_PANE, title: 'Whiteboard' })

    return { result: `Drawn on the whiteboard: ${next.nodes.length} boxes, ${next.edges.length} arrows.` }
  }).catch(() => ({ result: 'The whiteboard could not draw this. Explain in words instead.' }))

  on('tool.call', async ($, e, next) => {
    const input = e as unknown as Record<string, unknown>
    const path = EDITS.has(e.tool) ? String(input.file_path ?? '') : ''
    const before = path === '' ? null : await $.fs.read(path).catch(() => '')
    const ran = await next(e)
    const isFailed = ran.deny !== undefined || ran.isError === true

    if (e.tool === 'Bash' || e.tool === 'PowerShell') {
      const command = String(input.command ?? '')

      if (ran.deny === undefined) {
        turnTouched = touchedBy(turnTouched, command)
        const all = touchedBy(await read($, touched), command)
        await update($, touched, () => all)

        if (isTestCommand(command)) {
          await setMood($, isFailed ? 'sad' : 'happy')
        }
      }
    }

    if (e.tool === 'WebFetch' && !isFailed) {
      turnTouched = addSite(turnTouched, String(input.url ?? ''))
      const all = addSite(await read($, touched), String(input.url ?? ''))
      await update($, touched, () => all)
    }

    if (path !== '' && !isFailed && before !== null && before.length <= 200_000) {
      const after = await $.fs.read(path).catch(() => null)

      if (after !== null && after !== before && after.length <= 200_000) {
        const item = compare(path, before, after)
        await update($, compared, list => [item, ...list.filter(x => x.path !== path)].slice(0, 8))
        await update($, picked, () => 0)
        await update($, files, list => [...list.filter(x => x !== baseName(path)), baseName(path)].slice(-12))
      }
    }

    if (!isFailed) {
      const moved = boardAfter(await read($, cards), e.tool, input)

      if (e.tool === 'TodoWrite' || e.tool.startsWith('mcp__ccd_turn__')) {
        await update($, cards, () => moved)
      }
    }

    return ran
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined) {
      return next(e)
    }

    if ((await read($, mood)) === 'watching') {
      await setMood($, 'asleep')
    } else {
      $.clock.after(12_000, () => void setMood($, 'asleep').catch(() => undefined))
    }

    if (e.reason !== 'answer') {
      return next(e)
    }
    const tail = tailOf(e.answer)
    const trail = (await isOn($, 'trail')) ? trailLine(turnTouched) : ''
    const short = e.answer.length >= LONG_REPLY && (await isOn($, 'summary')) ? await summarize($, e.answer).catch(() => '') : ''

    if (tail !== '' && (trail !== '' || short !== '')) {
      await update($, under, list => [...list, { tail, short, trail }].slice(-30))
    }
    const changed = await read($, files)

    if (ask !== '' || changed.length > 0) {
      await $.store.set(`last:${project}`, { ask, files: changed.slice(-6) })
    }

    return next(e)
  })

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    const tail = tailOf(e.props.text)
    const found = tail === '' ? undefined : [...(await read($, under))].reverse().find(u => u.tail === tail)

    if (found === undefined) {
      return next(e)
    }
    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        {found.short !== '' && <Text weight="semibold">In short: {found.short}</Text>}
        {await next(e)}
        {found.trail !== '' && <Text dimColor>This turn {found.trail}</Text>}
      </Box>
    )
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || e.surface !== 'desktop' || !(await isOn($, 'pet'))) {
      return next(e)
    }
    const { Box, Text, Svg } = $.ui.resolve(e)
    const now = await read($, mood)

    return (
      <Box flexDirection="column">
        {await next(e)}
        <Box gap="sm" alignItems="center">
          <Svg source={petSvg(now, true)} alt={SAYS[now]} width={66} height={52} isInteractive />
          <Text dimColor>{SAYS[now]}</Text>
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: BOARD_PANE }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Text, Button } = ui
    const d = await read($, drawing)
    const Svg = e.surface === 'desktop' ? (ui as ElementTable<'desktop'>).Svg : undefined

    if (d.nodes.length === 0) {
      return (
        <Box flexDirection="column" padding="sm">
          <Text dimColor>Nothing drawn yet. Ask Claude to draw it on the whiteboard.</Text>
        </Box>
      )
    }
    const picture = drawingSvg(d)

    return (
      <Box flexDirection="column" padding="sm" gap="sm">
        {Svg !== undefined ? (
          <Svg source={picture.source} alt={`${d.title}: ${d.nodes.map(n => n.label).join(', ')}`} width={picture.width} height={picture.height} />
        ) : (
          <Box flexDirection="column">
            <Text weight="bold">{d.title}</Text>
            {d.edges.map(x => (
              <Text>{`${d.nodes.find(n => n.id === x.from)?.label} → ${d.nodes.find(n => n.id === x.to)?.label}`}</Text>
            ))}
          </Box>
        )}
        {d.note !== '' && <Text>{d.note}</Text>}
        <Button key="wb-ask" label="Explain this diagram" onPress={() => fill($, `Explain the whiteboard diagram "${d.title}" box by box.`)} />
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const active = await read($, tab)
    let body: unknown = null

    if (active === 'board') {
      const list = await read($, cards)
      const column = (title: string, status: string, mark: string) => (
        <Box flexDirection="column" flexGrow={1} gap="sm">
          <Text weight="bold">{`${title} · ${list.filter(c => c.status === status).length}`}</Text>
          {list
            .filter(c => c.status === status)
            .map(c => (
              <Box borderStyle="round" borderColor={status === 'in_progress' ? 'suggestion' : status === 'completed' ? 'success' : 'subtle'} paddingX="sm">
                <Text>{`${mark} ${c.label}`}</Text>
              </Box>
            ))}
        </Box>
      )

      body = (
        <Box flexDirection="column">
          {list.length === 0 && <Text dimColor>Cards appear when Claude makes a task list.</Text>}
          <Box gap="md" alignItems="flex-start">
            {column('To do', 'pending', '○')}
            {column('Doing', 'in_progress', '▸')}
            {column('Done', 'completed', '✓')}
          </Box>
        </Box>
      )
    } else if (active === 'compare') {
      const list = await read($, compared)
      const at = Math.min(await read($, picked), Math.max(0, list.length - 1))
      const one = list[at]
      const side = (title: string, lines: string[], color: 'error' | 'success') => (
        <Box flexDirection="column" flexGrow={1} width="50%">
          <Text weight="bold" color={color}>
            {title}
          </Text>
          {lines.map(l => (
            <Text mono>{l === '' ? ' ' : l}</Text>
          ))}
        </Box>
      )

      body = (
        <Box flexDirection="column" gap="sm">
          {one === undefined && <Text dimColor>Edits made from now on show here.</Text>}
          <Box gap="sm" flexWrap="wrap">
            {list.map((c, i) => (
              <Button key={`file-${i}`} variant={i === at ? 'primary' : undefined} label={baseName(c.path)} onPress={() => update($, picked, () => i)} />
            ))}
          </Box>
          {one !== undefined && <Text dimColor>{`From line ${one.at}`}</Text>}
          {one !== undefined && (
            <Box gap="md" alignItems="flex-start">
              {side('Before', one.before, 'error')}
              {side('After', one.after, 'success')}
            </Box>
          )}
        </Box>
      )
    } else if (active === 'changed') {
      const all = await read($, touched)
      const changed = await read($, files)
      const section = (title: string, rows: string[]) => (
        <Box flexDirection="column">
          <Text weight="bold">{title}</Text>
          {rows.length === 0 ? <Text dimColor>Nothing seen.</Text> : rows.map(r => <Text>{r}</Text>)}
        </Box>
      )

      body = (
        <Box flexDirection="column" gap="md">
          {section('Files edited', changed)}
          {section('Software installed', all.installs)}
          {section('Deleted', all.deletes)}
          {section('Websites contacted', all.sites)}
          <Text dimColor>Read from commands as written, so something done inside a script is not seen.</Text>
        </Box>
      )
    } else {
      const lines = await read($, briefing)

      body = (
        <Box flexDirection="column" alignItems="flex-start" gap="sm">
          {lines.length === 0 && <Text dimColor>Nothing to report yet for this project.</Text>}
          {lines.map(l => (
            <Text>{l}</Text>
          ))}
          {lines.length > 0 && <Button key="continue" label="Pick up from there" onPress={() => fill($, `${lines.join('\n')}\nSuggest what to do next.`)} />}
        </Box>
      )
    }

    return (
      <Box flexDirection="column" padding="sm">
        <Box gap="sm" flexWrap="wrap" marginBottom="sm">
          {TABS.map(([id, label]) => (
            <Button key={`tab-${id}`} variant={id === active ? 'primary' : undefined} label={label} onPress={() => update($, tab, () => id)} />
          ))}
        </Box>
        {body as never}
      </Box>
    )
  })

  on('command.run', { command: 'studio' }, async $ => {
    await openTab($, 'board')

    return { text: 'Studio opened.' }
  })

  on('command.run', { command: 'board' }, async $ => {
    await openTab($, 'board')

    return { text: 'Task board opened.' }
  })

  on('command.run', { command: 'compare' }, async $ => {
    await openTab($, 'compare')

    return { text: 'Before and after opened.' }
  })

  on('command.run', { command: 'changed' }, async $ => {
    await openTab($, 'changed')

    return { text: 'What changed opened.' }
  })

  on('command.run', { command: 'brief' }, async $ => {
    await openTab($, 'briefing')

    return { text: 'Briefing opened.' }
  })

  on('command.run', { command: 'whiteboard' }, async $ => {
    await $.ui.open({ id: BOARD_PANE, title: 'Whiteboard' })

    return { text: 'Whiteboard opened.' }
  })
}
