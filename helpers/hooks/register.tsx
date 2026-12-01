import { atom, read, update } from 'claude-code'
import type { Hook, Register } from 'claude-code'

import {
  addChange,
  baseName,
  closingQuestion,
  commandKey,
  commitPlan,
  deleteTargets,
  factsLine,
  FEATURES,
  footerFor,
  isBuildCommand,
  isTestCommand,
  keyOf,
  lineDelta,
  LONG_TURN_MS,
  looksSecret,
  parseShortcut,
  plainWords,
  quote,
  remember,
  riskyFiles,
  SOUND_TURN_MS,
  stepsDone,
  spanOf,
  stepsAfter,
  summaryLines,
  tailOf,
  askFor,
  languageOf,
  usual,
  needsYou,
} from './pure'
import { DEFAULT_SOUND, gainOf, HOUR_CHOICES, hoursName, hoursOf, isQuietAt, nextOf, rangeOf, VOLUMES, volumeOf } from './sounds'
import type { SoundSet } from './sounds'
import type { Change, Footer, Shortcut, Step } from './pure'
import { addedByFile, expand, joinDir, privateIn, uploadsOf } from './upload'
import type { Mine, Upload } from './upload'

type Dollar = Parameters<Hook<'session.start'>>[0]
type Tab = 'switches' | 'changes' | 'steps' | 'notes'
type Show = { off: string[]; quiet: boolean }

const PANE = 'helpers'
const EDITS = new Set(['Edit', 'Write', 'NotebookEdit'])
const rung = new Set<string>()
// steps finished this turn, so each tick is a note higher; the last task list's done count
let turnSteps = 0
let doneBefore = 0
const STEP_TOOLS = new Set(['TodoWrite', 'mcp__ccd_turn__update_plan', 'mcp__ccd_turn__wrap_up'])
const AWAY_MS = 3 * 3_600_000

const panelQuery = atom({ plugin: 'helpers', key: 'panelQuery' } as const, '')
const show = atom({ plugin: 'helpers', key: 'show' } as const, { off: [], quiet: false } as Show, { shape: 'show-1' })
const tab = atom({ plugin: 'helpers', key: 'tab' } as const, 'switches' as Tab)
const changes = atom({ plugin: 'helpers', key: 'changes' } as const, [] as Change[], { shape: 'changes-1' })
const sound = atom({ plugin: 'helpers', key: 'sound' } as const, DEFAULT_SOUND, { shape: 'sound-1' })
const latest = atom({ plugin: 'helpers', key: 'latest' } as const, { tail: '', rated: '' as '' | 'good' | 'bad', language: '' }, { shape: 'latest-1' })
const turn = atom({ plugin: 'helpers', key: 'turn' } as const, { usd: null as number | null, failed: 0, isTested: false }, { shape: 'turn-1' })
const steps = atom({ plugin: 'helpers', key: 'steps' } as const, [] as Step[], { shape: 'steps-1' })
const footers = atom({ plugin: 'helpers', key: 'footers' } as const, [] as Footer[], { shape: 'footers-1' })
const notes = atom({ plugin: 'helpers', key: 'notes' } as const, [] as string[], { shape: 'notes-1' })
const shortcuts = atom({ plugin: 'helpers', key: 'shortcuts' } as const, [] as Shortcut[], { shape: 'shortcuts-1' })
const testCommand = atom({ plugin: 'helpers', key: 'testCommand' } as const, '')
const lastTime = atom({ plugin: 'helpers', key: 'lastTime' } as const, '')
const usualFor = atom({ plugin: 'helpers', key: 'usualFor' } as const, {} as Record<string, number>, { shape: 'usual-1' })
const diff = atom({ plugin: 'helpers', key: 'diff' } as const, { path: '', lines: [] as string[] }, { shape: 'diff-1' })

// Not state: nothing redraws when these change.
const replyTexts = new Map<string, string>()
const editPaths = new Map<string, string>()
let project = 'all'
let lastAsk = ''
let heldPrompt = ''
let isCommitAllowed = false
let isUploadAllowed = false

// Switched off in the app's settings (userConfig): it stays off whatever the pane's switch says.
let setOff: readonly string[] = []
const isOn = (s: Show, id: string) => !s.off.includes(id) && !setOff.includes(id)
const isShown = (s: Show, id: string) => !s.quiet && isOn(s, id)

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])

const load = async (d: Dollar) => {
  const off = strings(await d.store.get('off'))
  const quiet = (await d.store.get('quiet')) === true
  await update(d, show, () => ({ off, quiet }))
  const kept = strings(await d.store.get('notes'))
  await update(d, notes, () => kept)
  const mine = await d.store.get('shortcuts')
  await update(d, shortcuts, () =>
    Array.isArray(mine) ? (mine as Shortcut[]).filter(x => typeof x?.label === 'string' && typeof x?.text === 'string').slice(0, 8) : [],
  )
  const test = await d.store.get(`test:${project}`)
  await update(d, testCommand, () => (typeof test === 'string' ? test : ''))
}

const tellLastTime = async (d: Dollar) => {
  const recap = (await d.store.get(`recap:${project}`)) as { at?: number; ask?: string; files?: string[] } | undefined

  if (recap === undefined || typeof recap.at !== 'number') {
    return
  }
  const files = strings(recap.files)
  const line = [recap.ask ?? '', files.length === 0 ? '' : `changed ${files.join(', ')}`].filter(Boolean).join(' · ')
  await update(d, lastTime, () => line)
  const how = await read(d, show)

  if (line !== '' && isShown(how, 'tomorrow') && (await d.clock.now()) - recap.at > AWAY_MS) {
    d.ui.toast(`Last time here: ${line}`.slice(0, 200))
  }
}

const setSound = async (d: Dollar, patch: Partial<SoundSet>) => {
  const next = { ...(await read(d, sound)), ...patch }
  await update(d, sound, () => next)
  await d.store.set('soundVolume', next.volume)
  await d.store.set('soundHours', next.hours)

  return next
}

/** One sound at the chosen volume. Quiet hours hold it back, except when the person asks to hear it. */
const ring = async (d: Dollar, file: string, isAsked = false) => {
  const how = await read(d, sound)

  if (!isAsked && isQuietAt(how.hours, new Date(await d.clock.now()).getHours())) {
    return
  }
  await d.audio.play({ asset: `sounds/${file}.wav` }, { gain: gainOf(how.volume) })
}

const cycleVolume = async (d: Dollar) => {
  const next = await setSound(d, { volume: nextOf(VOLUMES.map(v => v.id), (await read(d, sound)).volume) })
  await ring(d, 'done', true).catch(() => undefined)

  return next
}

const cycleHours = async (d: Dollar) => setSound(d, { hours: nextOf<string>(HOUR_CHOICES, (await read(d, sound)).hours) })

const setShow = async (d: Dollar, patch: Partial<Show>) => {
  const next = { ...(await read(d, show)), ...patch }
  await update(d, show, () => next)
  await d.store.set('off', next.off)
  await d.store.set('quiet', next.quiet)
}

const toggle = async (d: Dollar, id: string) => {
  const { off } = await read(d, show)
  await setShow(d, { off: off.includes(id) ? off.filter(x => x !== id) : [...off, id] })
}

const toggleQuiet = async (d: Dollar) => {
  const quiet = !(await read(d, show)).quiet
  await setShow(d, { quiet })
  // The cockpit's row notes are the other thing on screen, so they follow. The call is queued until the
  // session is idle, so it is not waited for; without the cockpit it is simply refused.
  void d.command.run({ command: 'bar', args: quiet ? 'rows off' : 'rows on' }).catch(() => undefined)

  return quiet
}

const openTab = async (d: Dollar, to: Tab) => {
  await update(d, tab, () => to)
  await d.ui.open({ id: PANE, title: 'Helpers' })
}

const fill = async (d: Dollar, text: string) => {
  const filled = await d.prompt.fill({ text, mode: 'insert' })

  if (filled?.isFilled === false) {
    d.ui.toast('Could not fill the prompt box.')
  }
}

const saveNotes = async (d: Dollar, list: string[]) => {
  await update(d, notes, () => list)
  await d.store.set('notes', list)
}

const saveShortcuts = async (d: Dollar, list: Shortcut[]) => {
  await update(d, shortcuts, () => list)
  await d.store.set('shortcuts', list)
}

const showDiff = async (d: Dollar, path: string) => {
  const out = await d.process
    .run(['git', '--no-optional-locks', 'diff', '--no-color', '--', path], { timeoutMs: 5000 })
    .catch(() => null)
  const body = out === null || out.exitCode !== 0 ? [] : out.stdout.split('\n').filter(l => /^[-+@ ]/.test(l) && !/^(\+\+\+|---) /.test(l))
  await update(d, diff, () => ({ path, lines: body.slice(0, 60) }))
}

/** What a delete would take, as far as it can be listed. */
const deletePreview = async (d: Dollar, command: string): Promise<string> => {
  const { paths, hasPattern } = deleteTargets(command)
  const found: string[] = []

  for (const path of paths) {
    const entries = await d.fs.list(path).catch(() => null)

    if (entries !== null) {
      const names = entries.slice(0, 3).map(x => x.name)
      found.push(`${baseName(path)}/ holds ${entries.length} item${entries.length === 1 ? '' : 's'}${names.length > 0 ? ` (${names.join(', ')}${entries.length > 3 ? ', …' : ''})` : ''}`)
    } else if (!(await d.fs.exists(path).catch(() => true))) {
      found.push(`${baseName(path)} is not there`)
    }
  }

  if (hasPattern) {
    found.push('a pattern, so the full list is not known')
  }

  return found.join('; ')
}

const gitNames = async (d: Dollar, ...argv: string[]): Promise<string[]> => {
  const out = await d.process.run(['git', '--no-optional-locks', ...argv], { timeoutMs: 5000 })

  return out.exitCode === 0 ? out.stdout.split('\n').filter(Boolean) : []
}

/** The secret-looking files a commit command would include, as far as git can say beforehand. */
const riskyInCommit = async (d: Dollar, command: string): Promise<string[]> => {
  const plan = commitPlan(command)

  if (!plan.isCommit) {
    return []
  }
  const files = [...(await gitNames(d, 'diff', '--cached', '--name-only', '--diff-filter=d')), ...plan.added]

  if (plan.isAll) {
    files.push(...(await gitNames(d, 'diff', '--name-only', '--diff-filter=d')))
  }

  if (plan.isAddAll) {
    const gone = new Set(await gitNames(d, 'ls-files', '--deleted', '--exclude-standard'))
    files.push(...(await gitNames(d, 'ls-files', '--others', '--modified', '--exclude-standard')).filter(f => !gone.has(f)))
  }

  return [...new Set(riskyFiles(files))]
}

type Checked = { found: string[]; said: string }
type Look = { found: Set<string>; mine: Mine; isPartial: boolean }

const MAX_READ = 1_000_000

const note = (look: Look, text: string, file: string) => {
  look.isPartial ||= text.length > MAX_READ

  for (const kind of privateIn(text.slice(0, MAX_READ), look.mine)) {
    look.found.add(`${kind} in ${baseName(file)}`)
  }
}

/** git's output, or an error: a check that could not read must not look like a clean one. */
const gitRead = async (d: Dollar, cwd: string, argv: readonly string[]): Promise<string> => {
  const out = await d.process.run(['git', '--no-optional-locks', '-c', 'core.quotepath=off', ...argv], {
    timeoutMs: 8000,
    ...(cwd === '' ? {} : { cwd }),
  })

  if (out.exitCode !== 0) {
    throw new Error('git could not answer')
  }

  return out.stdout
}

const listed = (out: string): string[] => out.split('\n').filter(Boolean)

const lookInFile = async (d: Dollar, look: Look, cwd: string, path: string) => {
  const full = expand(joinDir(cwd, path), look.mine.home)
  const text = full === null ? undefined : await d.fs.read(full).catch(() => undefined)

  if (riskyFiles([path]).length > 0) {
    look.found.add(`the file ${baseName(path)}`)
  }

  if (typeof text === 'string') {
    note(look, text, path)
  } else {
    look.isPartial = true
  }
}

/** The commits a push would add to the remote, and anything the same command commits first. */
const lookAtPush = async (d: Dollar, look: Look, cwd: string, u: Extract<Upload, { kind: 'push' }>): Promise<string> => {
  const range = [...u.refs, '--not', u.remote === '' ? '--remotes' : `--remotes=${u.remote}`]
  const diff = ['--no-color', '--no-ext-diff', '--no-textconv', '-U0']
  const commits = listed(await gitRead(d, cwd, ['log', '--format=%h', ...range, '--'])).length
  const files: string[] = []
  const patches: string[] = []

  if (commits > 0) {
    files.push(...listed(await gitRead(d, cwd, ['log', '--name-only', '--diff-filter=d', '--format=', ...range, '--'])))
    patches.push(await gitRead(d, cwd, ['log', '-p', ...diff, '--format=', ...range, '--']))
    note(look, await gitRead(d, cwd, ['log', '--format=%B', ...range, '--']), 'a commit message')
  }

  if (u.commits) {
    files.push(...listed(await gitRead(d, cwd, ['diff', '--cached', '--name-only', '--diff-filter=d'])))
    patches.push(await gitRead(d, cwd, ['diff', '--cached', ...diff]))

    if (u.isAll || u.adds !== null) {
      const only = ['--', ...(u.isAll ? [] : (u.adds ?? []))]
      files.push(...listed(await gitRead(d, cwd, ['diff', '--name-only', '--diff-filter=d', ...only])))
      patches.push(await gitRead(d, cwd, ['diff', ...diff, ...only]))
    }

    if (u.adds !== null) {
      const fresh = listed(await gitRead(d, cwd, ['ls-files', '--others', '--exclude-standard', '--', ...u.adds]))
      look.isPartial ||= fresh.length > 20

      for (const path of fresh) {
        files.push(path)
      }

      for (const path of fresh.slice(0, 20)) {
        await lookInFile(d, look, cwd, path)
      }
    }
  }

  for (const path of riskyFiles(files)) {
    look.found.add(`the file ${baseName(path)}`)
  }

  for (const patch of patches) {
    look.isPartial ||= patch.length > MAX_READ

    for (const [file, text] of addedByFile(patch.slice(0, MAX_READ))) {
      note(look, text, file)
    }
  }
  const count = new Set(files).size
  const many = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

  return commits === 0 && count === 0 ? '' : `${commits > 0 ? `${many(commits, 'commit')}, ` : ''}${many(count, 'file')}`
}

/** What the uploads in a command would send. Null when it uploads nothing. */
const checkUpload = async (d: Dollar, command: string): Promise<Checked | null> => {
  const uploads = uploadsOf(command)

  if (uploads.length === 0) {
    return null
  }
  const home = (await d.env.get('HOME').catch(() => undefined)) ?? ''
  const email = await gitRead(d, '', ['config', '--global', 'user.email']).catch(() => '')
  const look: Look = { found: new Set(), mine: { home, email: email.trim() }, isPartial: false }
  const sizes: string[] = []
  const unread: string[] = []

  for (const u of uploads) {
    if (u.kind === 'package') {
      unread.push(u.what)
      continue
    }
    const cwd = u.dir === '' ? '' : expand(u.dir, home)

    try {
      if (cwd === null) {
        throw new Error('folder unknown')
      }

      if (u.kind === 'push') {
        sizes.push(await lookAtPush(d, look, cwd, u))
      } else {
        for (const path of u.paths.slice(0, 20)) {
          await lookInFile(d, look, cwd, path)
        }
        look.isPartial ||= u.paths.length > 20
        sizes.push(`${u.paths.length} file${u.paths.length === 1 ? '' : 's'}`)
      }
    } catch {
      unread.push(u.kind === 'push' ? 'this push' : u.what)
    }
  }
  const size = sizes.filter(Boolean).join(', ')
  const said = [
    size === '' ? '' : `Upload check: ${size}${look.found.size === 0 ? ', no keys or personal paths found' : ''}.`,
    look.isPartial ? 'Only part of it could be read.' : '',
    unread.length === 0 ? '' : `Upload check could not look inside ${unread.join(' or ')}.`,
  ]
    .filter(Boolean)
    .join(' ')

  return { found: [...look.found], said }
}

const restoreDraft = (d: Dollar, text: string) => {
  d.clock.after(150, () => {
    void d.prompt
      .read()
      .then(box => (box.text === '' ? d.prompt.fill({ text, mode: 'replace' }) : undefined))
      .catch(() => undefined)
  })
}

/** Every sound, one after the other, so they can be told apart and checked. */
const playSounds = async (d: Dollar) => {
  await ring(d, 'done', true).catch(() => d.ui.toast('This app did not play the sound.'))
  ;['needs', 'error', 'tests', 'whoosh'].forEach((file, i) => d.clock.after(1300 * (i + 1), () => void ring(d, file, true).catch(() => undefined)))
  // then the step ticks, climbing
  ;[1, 2, 3, 4, 5, 6, 7, 8].forEach(k => d.clock.after(1300 * 5 + 220 * k, () => void ring(d, `tick${k}`, true).catch(() => undefined)))
}

/** Each sound on its own, to hear it at the chosen volume. */
const SOUND_TESTS: readonly { file: string; label: string }[] = [
  { file: 'done', label: 'Done' },
  { file: 'needs', label: 'Needs you' },
  { file: 'error', label: 'Failed' },
  { file: 'tests', label: 'Tests pass' },
  { file: 'tick4', label: 'Step tick' },
  { file: 'whoosh', label: 'Whoosh' },
]

const askAgain = async (d: Dollar, what: 'simpler' | 'shorter' | 'translate' | 'missed') => {
  const { language } = await read(d, latest)

  await fill(d, askFor(what, language))
}

/** Ratings stay on this computer. A poor one also starts a line saying what was missing. */
const rate = async (d: Dollar, rated: 'good' | 'bad') => {
  const saved = (await d.store.get('ratings')) as { good?: number; bad?: number } | undefined
  const counts = { good: saved?.good ?? 0, bad: saved?.bad ?? 0 }
  counts[rated] += 1
  await d.store.set('ratings', counts)
  await update(d, latest, l => ({ ...l, rated }))

  if (rated === 'bad') {
    await askAgain(d, 'missed')
  }
}

// Presets never switch a guard off: Calm only hides the extra lines and sounds.
const applyPreset = async (d: Dollar, name: string) => {
  const how = await read(d, show)

  if (name === 'calm') {
    await setShow(d, { quiet: false, off: [...new Set([...how.off, 'footer', 'question', 'summary', 'sound', 'needs', 'oops', 'tada', 'replybar', 'usual', 'tomorrow'])] })
  } else if (name === 'careful' || name === 'everything') {
    await setShow(d, { quiet: false, off: [] })
  }
}

export const register: Register = (on, options) => {
  // This mod's own section in the shared "Mod manager" settings panel.
  on('ui.render', { component: 'Pane', plugin: '*', requestId: 'mod-settings' }, async ($, e, next) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const how = await read($, show)
    const loud = await read($, sound)
    const query = await read($, panelQuery)
    const hit = (label: string) => query === '' || label.toLowerCase().includes(query)
    const Row = (key: string, label: string, value: string, press: () => unknown) =>
      hit(label) ? (
        <Box justifyContent="space-between" gap="sm">
          <Text>{label}</Text>
          <Button key={key} variant={value === 'On' ? 'primary' : undefined} label={value} onPress={press} />
        </Box>
      ) : null
    const rows = [
      Row('hp-quiet', 'Quiet mode', how.quiet ? 'On' : 'Off', () => toggleQuiet($)),
      ...FEATURES.map(f => Row(`hp-${f.id}`, f.label, setOff.includes(f.id) || !isOn(how, f.id) ? 'Off' : 'On', () => toggle($, f.id))),
      Row('hp-volume', 'Sound volume', VOLUMES.find(v => v.id === loud.volume)!.name, () => cycleVolume($)),
      Row('hp-hours', 'Quiet hours (no sound)', hoursName(loud.hours), () => cycleHours($)),
      Row('hp-play', 'Hear every sound', 'Play', () => playSounds($)),
    ].filter(Boolean)
    const tests = hit('Test one sound') ? (
      <Box gap="xs" flexWrap="wrap" alignItems="center">
        <Text>Test one sound:</Text>
        {SOUND_TESTS.map(t => (
          <Button key={`hp-test-${t.file}`} label={t.label} onPress={() => ring($, t.file, true)} />
        ))}
      </Box>
    ) : null

    return (
      <Box flexDirection="column">
        {await next(e)}
        {(rows.length > 0 || tests !== null) && (
          <Box flexDirection="column" marginTop="md" gap="sm">
            <Text weight="bold">Helpers</Text>
            {rows}
            {tests}
          </Box>
        )}
      </Box>
    )
  })

  // The panel's search box and preset buttons belong to mod-manager; this mod follows them.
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

  setOff = ['footer', 'question', 'sound'].filter(id => options?.[id] === false)

  on('session.start', async ($, e, next) => {
    for (const [name, description] of [
      ['helpers', 'Helpers: switches, changes, steps and notes. /helpers allow-commit or allow-upload lets one held one through. /helpers sounds plays them; volume low; quiet 22-8; language <name>; ratings'],
      ['changes', 'Files changed in the last turn, with diffs'],
      ['steps', "Claude's task list with how long each step took"],
      ['mynotes', 'Replies you saved as notes'],
      ['shortcut', 'Your right-click actions: /shortcut add <name> = <what to ask>'],
      ['quietmode', 'Hide extra lines, sounds and pop-ups (safety checks stay)'],
    ] as const) {
      await $.command.register({ name, description }).catch(() => undefined)
    }
    project = keyOf(e.cwd)
    lastAsk = ''
    heldPrompt = ''
    isCommitAllowed = false
    isUploadAllowed = false
    await load($).catch(() => undefined)
    rung.clear()
    const volume = volumeOf(await $.store.get('soundVolume').catch(() => undefined))
    const hours = hoursOf(await $.store.get('soundHours').catch(() => undefined))
    await update($, sound, () => ({ volume, hours }))
    const language = languageOf(await $.store.get('language').catch(() => undefined))
    await update($, latest, () => ({ tail: '', rated: '' as const, language }))
    await tellLastTime($).catch(() => undefined)

    return next(e)
  })

  // ------------------------------------------------------------ safety

  on('prompt.submit', async ($, e, next) => {
    const isTyped = e.command === undefined && e.isMeta !== true && (e.origin === undefined || e.origin.kind === 'composer' || e.origin.kind === 'bridge')

    if (!isTyped) {
      return next(e)
    }

    if (looksSecret(e.text)) {
      const key = keyOf(e.text)

      if (key !== heldPrompt && isOn(await read($, show), 'secrets')) {
        heldPrompt = key
        restoreDraft($, e.text)

        return { drop: 'Held: this looks like it contains a key or password. Send the same text again to send it anyway.' }
      }
    } else {
      lastAsk = e.text.replace(/\s+/g, ' ').trim().slice(0, 100)
    }

    return next(e)
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const command = String((e as { command?: unknown }).command ?? '')
    const how = await read($, show)

    if (isOn(how, 'commitguard') && commitPlan(command).isCommit) {
      const risky = await riskyInCommit($, command)

      if (risky.length > 0 && !isCommitAllowed) {
        return {
          deny: `helpers held this commit: it would include ${risky.slice(0, 3).join(', ')}, which usually holds secrets. Unstage it, or ask the person to type /helpers allow-commit if it is meant.`,
        }
      }
      isCommitAllowed = false
    }
    const upload = isOn(how, 'uploadguard') ? await checkUpload($, command) : null
    const parts: string[] = []

    if (upload !== null && upload.found.length > 0) {
      if (!isUploadAllowed) {
        const what = `${upload.found.slice(0, 4).join(', ')}${upload.found.length > 4 ? ` and ${upload.found.length - 4} more` : ''}`
        $.ui.toast(`Upload held: it would send ${what}.`.slice(0, 200))

        return {
          deny: `helpers held this upload: it would send ${what}. Nothing was sent. Take it out of what is uploaded, or ask the person to type /helpers allow-upload if it is meant.`,
        }
      }
      isUploadAllowed = false
      $.ui.toast('Upload let through once.')
    } else if (upload !== null && upload.said !== '') {
      $.ui.toast(upload.said.slice(0, 200))
      parts.push(upload.said)
    }
    const plain = isOn(how, 'approvals') ? plainWords(command) : null

    if (plain !== null) {
      parts.push(`In plain words (a guess): ${plain}`)
    }
    const preview = isOn(how, 'delpreview') ? await deletePreview($, command) : ''

    if (preview !== '') {
      parts.push(`Delete: ${preview}.`)
    }

    if (parts.length > 0 && e.tool_use_id !== undefined) {
      // shows only while a permission dialog is open for this call
      try {
        $.ui.notice(e.tool_use_id, parts.join(' '))
      } catch {
        // a surface that cannot show it simply does not
      }
    }

    return next(e)
  }).catch(($, e, next) => next(e))

  // ------------------------------------------------------------ watching

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      const usd = await $.session
        .usage()
        .then(u => u.cost?.usd ?? null)
        .catch(() => null)
      await update($, changes, () => [])
      await update($, turn, () => ({ usd, failed: 0, isTested: false }))
      rung.clear()
      turnSteps = 0
      await update($, latest, l => ({ ...l, tail: '', rated: '' as const }))
    }

    return next(e)
  })

  on('tool.call', async ($, e, next) => {
    const input = e as unknown as Record<string, unknown>
    const id = e.tool_use_id ?? ''
    const isShell = e.tool === 'Bash' || e.tool === 'PowerShell'
    const command = isShell ? String(input.command ?? '') : ''
    const key = isShell && input.run_in_background !== true ? commandKey(command) : ''
    let startedAt = 0

    if (key !== '') {
      startedAt = await $.clock.now()
      const times = ((await $.store.get('times')) ?? {}) as Record<string, number[]>
      const typical = usual(times[key])

      if (typical !== null && id !== '') {
        await update($, usualFor, m => ({ ...m, [id]: typical }))
      }
    }

    // not waited for, so the question is not held back while the tone plays
    if (e.agentId === undefined && needsYou(e.tool, input) && isShown(await read($, show), 'needs')) {
      rung.add('needs')
      void ring($, 'needs').catch(() => undefined)
    }
    const ran = await next(e)
    const isFailed = ran.deny !== undefined || ran.isError === true

    if (key !== '') {
      const times = ((await $.store.get('times')) ?? {}) as Record<string, number[]>
      const kept = remember(times, key, (await $.clock.now()) - startedAt)

      if (kept !== times && !isFailed) {
        await $.store.set('times', kept)
      }
      await update($, usualFor, m => Object.fromEntries(Object.entries(m).filter(([k]) => k !== id)))
    }

    if (isShell && isFailed && ran.deny === undefined) {
      await update($, turn, t => ({ ...t, failed: t.failed + 1 }))
    }

    // a finished step of the task list: a tick, a note higher each time
    if (!isFailed && input.agentId === undefined && isShown(await read($, show), 'ticks')) {
      const steps = stepsDone(e.tool, input, doneBefore)
      doneBefore = steps.doneNow

      if (steps.finished > 0) {
        turnSteps += steps.finished
        void ring($, `tick${Math.min(8, Math.max(1, turnSteps))}`).catch(() => undefined)
      }
    }

    // a push that went through
    if (isShell && !isFailed && input.agentId === undefined && !rung.has('whoosh') && uploadsOf(command).some(u => u.kind === 'push') && isShown(await read($, show), 'whoosh')) {
      rung.add('whoosh')
      void ring($, 'whoosh').catch(() => undefined)
    }

    // once a turn each, so a long hunt for a bug does not keep sounding
    if (isShell && ran.deny === undefined && input.agentId === undefined) {
      const heard = isFailed ? (isTestCommand(command) || isBuildCommand(command) ? 'error' : '') : isTestCommand(command) ? 'tests' : ''

      if (heard !== '' && !rung.has(heard) && isShown(await read($, show), heard === 'error' ? 'oops' : 'tada')) {
        rung.add(heard)
        void ring($, heard).catch(() => undefined)
      }
    }

    if (isShell && ran.deny === undefined && isTestCommand(command)) {
      await update($, turn, t => ({ ...t, isTested: !isFailed }))

      if (!looksSecret(command) && command.length <= 300) {
        await update($, testCommand, () => command)
        await $.store.set(`test:${project}`, command)
      }
    }

    if (EDITS.has(e.tool) && !isFailed) {
      const path = String(input.file_path ?? input.notebook_path ?? '')

      if (path !== '') {
        editPaths.set(id, path)

        if (editPaths.size > 200) {
          editPaths.delete(editPaths.keys().next().value as string)
        }
        await update($, changes, list => addChange(list, { path, ...lineDelta(e.tool, input, ran.result) }))
        await update($, turn, t => ({ ...t, isTested: false }))
      }
    }

    if (STEP_TOOLS.has(e.tool) && !isFailed && input.agentId === undefined) {
      const at = await $.clock.now()
      await update($, steps, list => stepsAfter(list, e.tool, input, at))
    }

    return ran
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined || e.reason !== 'answer') {
      return next(e)
    }
    const how = await read($, show)
    const t = await read($, turn)
    const files = await read($, changes)
    const at = await $.clock.now()
    const usd = await $.session
      .usage()
      .then(u => u.cost?.usd ?? null)
      .catch(() => null)
    const spent = usd === null || t.usd === null ? null : Math.max(0, usd - t.usd)
    const extra =
      isOn(how, 'summary') && e.durationMs >= LONG_TURN_MS
        ? summaryLines({ files: files.length, isTested: t.isTested, failed: t.failed, answer: e.answer })
        : []
    const line = isOn(how, 'footer') ? factsLine(e.durationMs, spent) : ''
    const tail = tailOf(e.answer)
    await update($, latest, l => ({ ...l, tail, rated: '' as const }))

    if (tail !== '' && (line !== '' || extra.length > 0)) {
      await update($, footers, list => [...list, { tail, line, extra }].slice(-30))
    }

    if (isShown(how, 'sound') && e.durationMs >= SOUND_TURN_MS && !rung.has('needs')) {
      void ring($, 'done').catch(() => undefined)
    }

    if (lastAsk !== '' || files.length > 0) {
      await $.store.set(`recap:${project}`, { at, ask: lastAsk, files: files.slice(-6).map(f => baseName(f.path)) })
    }

    return next(e)
  })

  // ------------------------------------------------------------ on the transcript

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    replyTexts.delete(e.requestId)
    replyTexts.set(e.requestId, e.props.text.slice(0, 1200))

    if (replyTexts.size > 200) {
      replyTexts.delete(replyTexts.keys().next().value as string)
    }
    const how = await read($, show)

    if (how.quiet) {
      return next(e)
    }
    const question = isOn(how, 'question') ? closingQuestion(e.props.text) : null
    const footer = footerFor(await read($, footers), e.props.text)
    const last = await read($, latest)
    // only the newest answer, so older replies stay clean
    const hasButtons = isOn(how, 'replybar') && last.tail !== '' && tailOf(e.props.text) === last.tail

    if (question === null && footer === undefined && !hasButtons) {
      return next(e)
    }
    const { Box, Text, Button } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        {await next(e)}
        {question !== null && (
          <Text color="warning" weight="semibold">
            Claude asks: {question}
          </Text>
        )}
        {footer?.extra.map(x => <Text>{x}</Text>)}
        {footer !== undefined && footer.line !== '' && <Text dimColor>{footer.line}</Text>}
        {hasButtons && (
          <Box key="reply-bar" gap="xs" flexWrap="wrap" alignItems="center">
            <Button key="reply-simpler" label="Simpler" onPress={() => askAgain($, 'simpler')} />
            <Button key="reply-shorter" label="Shorter" onPress={() => askAgain($, 'shorter')} />
            <Button key="reply-translate" label={last.language === '' ? 'Translate' : `Translate to ${last.language}`} onPress={() => askAgain($, 'translate')} />
            {last.rated === '' ? <Button key="reply-good" label="Good" onPress={() => rate($, 'good')} /> : <Text dimColor>{last.rated === 'good' ? 'Marked good' : 'Marked not good'}</Text>}
            {last.rated === '' && <Button key="reply-bad" label="Not good" onPress={() => rate($, 'bad')} />}
          </Box>
        )}
      </Box>
    )
  })

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    if (!e.props.isRunning || (e.props.tool !== 'Bash' && e.props.tool !== 'PowerShell')) {
      return next(e)
    }
    const typical = (await read($, usualFor))[e.props.tool_use_id]

    if (typical === undefined || !isShown(await read($, show), 'usual')) {
      return next(e)
    }
    const { Box, Text } = $.ui.resolve(e)

    return (
      <Box flexDirection="column">
        {await next(e)}
        <Text dimColor>Usually takes about {spanOf(typical)}</Text>
      </Box>
    )
  })

  on('ui.render', { component: 'ContextMenu' }, async ($, e, next) => {
    if (!isOn(await read($, show), 'menu')) {
      return next(e)
    }
    const row = e.props.row
    const code = e.props.code?.text.trim() ?? ''
    const selected = e.props.selection?.text.trim() ?? ''
    const text = selected !== '' ? selected : row?.component === 'AssistantMessage' ? (replyTexts.get(row.requestId) ?? '').trim() : ''
    const path = row?.component === 'ToolUse' ? editPaths.get(row.requestId) : undefined

    if (code === '' && text === '' && path === undefined) {
      return next(e)
    }
    const mine = text === '' ? [] : await read($, shortcuts)
    const { Box, Button } = $.ui.resolve(e)
    const block = `\`\`\`\n${code.slice(0, 1500)}\n\`\`\`\n`

    return (
      <Box flexDirection="column">
        {code !== '' && <Button key="h-explain" label="Explain this code" onPress={() => fill($, `Explain this:\n${block}`)} />}
        {code !== '' && <Button key="h-safe" label="Is this safe to run?" onPress={() => fill($, `Is this safe to run? Say what it changes.\n${block}`)} />}
        {path !== undefined && (
          <Button key="h-undo" label="Undo this change" onPress={() => fill($, `Undo your last change to ${path}, and show me what you restore.`)} />
        )}
        {text !== '' && (
          <Button
            key="h-note"
            label="Save as note"
            onPress={async () => {
              await saveNotes($, [...(await read($, notes)), text.slice(0, 600)].slice(-50))
              $.ui.toast('Saved. See it with /mynotes.')
            }}
          />
        )}
        {mine.map((s, i) => (
          <Button key={`h-short-${i}`} label={s.label} onPress={() => fill($, `${s.text}\n${quote(text)}\n`)} />
        ))}
        {await next(e)}
      </Box>
    )
  })

  // ------------------------------------------------------------ pane

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const active = await read($, tab)
    const how = await read($, show)
    let body: unknown = null

    if (active === 'changes') {
      const files = await read($, changes)
      const test = await read($, testCommand)
      const shown = await read($, diff)

      body = (
        <Box flexDirection="column">
          {files.length === 0 && <Text dimColor>No files changed in the last turn.</Text>}
          {files.map((f, i) => (
            <Box gap="sm">
              <Text>{baseName(f.path)}</Text>
              <Text color="success">+{f.added}</Text>
              <Text color="error">−{f.removed}</Text>
              <Button key={`diff-${i}`} dimColor label="Show diff" onPress={() => showDiff($, f.path)} />
            </Box>
          ))}
          {shown.path !== '' && (
            <Box flexDirection="column" marginTop="sm">
              <Text weight="semibold">{baseName(shown.path)}</Text>
              {shown.lines.length === 0 && <Text dimColor>No diff to show: a new file, already committed, or not a git project.</Text>}
              {shown.lines.map(l => (
                <Text mono color={l.startsWith('+') ? 'success' : l.startsWith('-') ? 'error' : undefined}>
                  {l.slice(0, 200)}
                </Text>
              ))}
            </Box>
          )}
          <Box gap="sm" flexWrap="wrap" marginTop="sm">
            {files.length > 0 && (
              <Button
                key="commit"
                label="Write commit message"
                onPress={() => fill($, `Write a short commit message for your changes to ${files.map(f => baseName(f.path)).slice(0, 12).join(', ')}. Do not commit.`)}
              />
            )}
            {test !== '' && <Button key="tests" label="Run my tests" onPress={() => fill($, `Run \`${test}\` and tell me what fails.`)} />}
          </Box>
          {test !== '' && <Text dimColor>Test command here: {test}</Text>}
        </Box>
      )
    } else if (active === 'steps') {
      const list = await read($, steps)

      body = (
        <Box flexDirection="column">
          {list.length === 0 && <Text dimColor>No task list yet.</Text>}
          {list.map(s => (
            <Box gap="sm">
              <Text color={s.status === 'completed' ? 'success' : undefined}>{s.status === 'completed' ? '✓' : s.status === 'in_progress' ? '▸' : '○'}</Text>
              <Text weight={s.status === 'in_progress' ? 'semibold' : undefined}>{s.label}</Text>
              {s.startedAt !== null && s.endedAt !== null && <Text dimColor>{spanOf(Math.round((s.endedAt - s.startedAt) / 1000))}</Text>}
            </Box>
          ))}
        </Box>
      )
    } else if (active === 'notes') {
      const list = await read($, notes)

      body = (
        <Box flexDirection="column">
          {list.length === 0 && <Text dimColor>Right-click a reply and choose Save as note.</Text>}
          {list.map((n, i) => (
            <Box flexDirection="column" marginBottom="sm">
              <Text>{n.length > 200 ? `${n.slice(0, 199)}…` : n}</Text>
              <Box gap="sm">
                <Button key={`use-${i}`} label="Put in prompt" onPress={() => fill($, n)} />
                <Button key={`del-${i}`} dimColor label="Delete" onPress={async () => saveNotes($, (await read($, notes)).filter((_, j) => j !== i))} />
              </Box>
            </Box>
          ))}
        </Box>
      )
    } else {
      const before = await read($, lastTime)
      const mine = await read($, shortcuts)

      body = (
        <Box flexDirection="column" alignItems="flex-start">
          {before !== '' && <Text dimColor>Last time here: {before}</Text>}
          <Button key="quiet" label={`Quiet mode: ${how.quiet ? 'on' : 'off'}`} onPress={() => toggleQuiet($)} />
          {FEATURES.map(f => (
            <Button key={`sw-${f.id}`} label={`${f.label}: ${setOff.includes(f.id) ? 'off in Settings' : isOn(how, f.id) ? 'on' : 'off'}`} onPress={() => toggle($, f.id)} />
          ))}
          <Text dimColor>
            {mine.length === 0 ? 'Add your own right-click action: /shortcut add Persian = Translate this into Persian:' : `Your actions: ${mine.map(s => s.label).join(', ')}`}
          </Text>
        </Box>
      )
    }

    return (
      <Box flexDirection="column" padding="sm">
        <Box gap="sm" flexWrap="wrap" marginBottom="sm">
          {(['switches', 'changes', 'steps', 'notes'] as const).map(id => (
            <Button
              key={`tab-${id}`}
              variant={id === active ? 'primary' : undefined}
              label={`${id.charAt(0).toUpperCase()}${id.slice(1)}`}
              onPress={() => update($, tab, () => id)}
            />
          ))}
        </Box>
        {body as never}
      </Box>
    )
  })

  // ------------------------------------------------------------ commands

  on('command.run', { command: 'helpers' }, async ($, e) => {
    if (e.args.trim() === 'allow-commit') {
      isCommitAllowed = true

      return { text: 'The next commit that includes a secret-looking file will be let through, once.' }
    }
    if (e.args.trim() === 'allow-upload') {
      isUploadAllowed = true

      return { text: 'The next upload that holds something private will be let through, once.' }
    }
    if (e.args.trim() === 'sounds') {
      void playSounds($)

      return { text: 'Playing: done, needs you, failed, tests passed.' }
    }
    const [word = '', value = ''] = e.args.trim().toLowerCase().split(/\s+/)

    if (word === 'language') {
      const language = languageOf(e.args.trim().slice(word.length))
      await $.store.set('language', language)
      await update($, latest, l => ({ ...l, language }))

      return { text: language === '' ? 'The Translate button now asks for the language each time.' : `The Translate button now asks for ${language}.` }
    }

    if (word === 'ratings') {
      const counts = (await $.store.get('ratings')) as { good?: number; bad?: number } | undefined

      return { text: `Replies you marked here: ${counts?.good ?? 0} good, ${counts?.bad ?? 0} not good. This stays on your computer.` }
    }

    if (word === 'volume') {
      if (!VOLUMES.some(v => v.id === value)) {
        return { text: 'Type /helpers volume low, medium, normal or loud.' }
      }
      await setSound($, { volume: volumeOf(value) })
      void ring($, 'done', true).catch(() => undefined)

      return { text: `Volume: ${value}.` }
    }

    if (word === 'quiet') {
      if (value !== 'off' && rangeOf(value) === null) {
        return { text: 'Type /helpers quiet 22-8 (hours from 0 to 23), or /helpers quiet off.' }
      }
      const next = await setSound($, { hours: hoursOf(value) })

      return { text: `Quiet hours: ${hoursName(next.hours)}.` }
    }
    await openTab($, 'switches')

    return { text: 'Helpers opened.' }
  })

  on('command.run', { command: 'changes' }, async $ => {
    await openTab($, 'changes')

    return { text: 'Changes opened.' }
  })

  on('command.run', { command: 'steps' }, async $ => {
    await openTab($, 'steps')

    return { text: 'Steps opened.' }
  })

  on('command.run', { command: 'mynotes' }, async $ => {
    await openTab($, 'notes')

    return { text: 'Notes opened.' }
  })

  on('command.run', { command: 'shortcut' }, async ($, e) => {
    const wanted = parseShortcut(e.args)
    const list = await read($, shortcuts)

    if (wanted.add !== undefined) {
      const added = wanted.add
      await saveShortcuts($, [...list.filter(s => s.label !== added.label), added].slice(-8))

      return { text: `"${added.label}" is now in the right-click menu.` }
    }

    if (wanted.remove !== undefined) {
      const next = list.filter(s => s.label !== wanted.remove)
      await saveShortcuts($, next)

      return { text: next.length === list.length ? `No action called "${wanted.remove}".` : `Removed "${wanted.remove}".` }
    }

    return { text: wanted.error ?? '' }
  })

  on('command.run', { command: 'quietmode' }, async $ => {
    const quiet = await toggleQuiet($)

    return { text: quiet ? 'Quiet mode on. Safety checks still work.' : 'Quiet mode off.' }
  })
}
