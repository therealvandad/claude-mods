import { atom, read, update } from 'claude-code'
import type { ElementTable, Hook, Register } from 'claude-code'

import {
  addBuilding,
  addSite,
  addTodoItem,
  BREAK_EVERY_MS,
  baseName,
  boardAfter,
  CHART_SCHEMA,
  chartOf,
  chartSvg,
  citySvg,
  compare,
  branchOf,
  dayOf,
  DEFAULT_OFF,
  drawingOf,
  drawingSvg,
  failingTests,
  FEATURES,
  gardenSvg,
  keepUnique,
  keptCommand,
  linksIn,
  TODO_SCHEMA,
  todoText,
  isTestCommand,
  keyOf,
  LONG_REPLY,
  NOTHING,
  petSvg,
  safeAsk,
  SAYS,
  saysOf,
  tailOf,
  touchedBy,
  trailLine,
  warningsIn,
  WHITEBOARD_SCHEMA,
} from './pure'
import { available, groupsOf, matching, mostUsed, usesOf } from './launch'
import type { Entry } from './launch'
import { folderName, groupNews, LAST, MOST_COMMITS, newsText, NO_NEWS, splitArgs, wantedOf, withProject } from './notes'
import type { News } from './notes'
import { bannerSvg, barSvg, colorOf, DAYS_SHOWN, perDay, STAT_COLORS } from './look'
import { barSvgOf, cardSvg, finishSvg, IDLE, isBig, isPlanTool, kindOf, LINGER_MS, lineOf, ringSvg, started, viewOf, withAction, withPlan } from './progress'
import type { Progress, Tests } from './progress'
import { CREATURES, creatureOf } from './creatures'
import type { Creature } from './creatures'
import { DEFAULT_NAME, HATS, hatOf, isUnlocked, justUnlocked, nameOf, walkSvg } from './hats'
import { badgesOf, dayNumber, gained, levelOf, NOTHING_YET, record, runNow, savedOf, trophySvg, wallSvg, xpOf } from './badges'
import type { Saved } from './badges'
import { advance, challengeOf, DAILY, isCommitCommand, isDocsPath, NO_QUESTS, profileSvg, questsOf, questsSvg, rankName, RANKS, ranksOf, recordsSvg, rolled, spanOf, titleOf } from './quests'
import type { Quests } from './quests'
import { addFinish, addTurn, langOf, toolName, addTyped, busiestHour, dateOf, emptyStats, favouriteDay, hourName, inYear, moveOnShelf, shelfOf, SLIDES, statsOf, statsSvg, thousands, WEEKDAYS, wordsIn, yearSvg } from './stats'
import type { ShelfMove, Stats } from './stats'
import { commitMessage, commitSvg, crashSvg, createdSvg, deletedBy, deletedSvg, exitCodeOf, FRESH_MS, goodbyeSvg, isPushCommand, levelUpSvg, passedCount, pushSvg, pushTarget, squashSvg, stepSvg, testsSvg } from './moments'
import type { Moment } from './moments'
import { BUCKETS, bucketOf, buyPlot, choicesOf, DEFAULT_CHOICES, diceOf, farmOf, farmSvg, growFarm, GUESS_WINDOW_MS, guessScoreOf, harvest, NEW_FARM, NO_GUESSES, plotPrice, FARM_MAX, RIPE, rollSvg, rollText, scoreGuess, wheelSvg } from './games'
import type { Bucket, Farm, GuessScore, Roll } from './games'
import { ageOf, choicesIn, headingsOf, headlineOf, LONG_WORDS, readMinutes, sectionsOf, starredOf, STARS_KEPT, wordCount } from './replies'
import type { Section, Starred } from './replies'
import type { Hat } from './hats'
import type { Building, Card, Chart, Compared, Drawing, Mood, Todo, Touched } from './pure'

type Dollar = Parameters<Hook<'session.start'>>[0]
type Tab = 'board' | 'compare' | 'changed' | 'briefing' | 'failing' | 'city' | 'focus' | 'links' | 'commands' | 'todo' | 'garden'
type Focus = { phase: 'off' | 'work' | 'break'; left: number }

const PANE = 'studio'
const BOARD_PANE = 'studio-whiteboard'
const TOOL = 'mcp__studio__whiteboard'
const CHART_TOOL = 'mcp__studio__chart'
const TODO_TOOL = 'mcp__studio__todos'
const CHART_PANE = 'studio-chart'
const GO_PANE = 'studio-go'
const NEWS_PANE = 'studio-news'
const CREATURE_PANE = 'studio-creature'
const TROPHY_PANE = 'studio-trophies'
const BREAK_MINUTES = 5
const NO_CHART: Chart = { title: '', kind: 'bar', labels: [], values: [] }
const EDITS = new Set(['Edit', 'Write', 'NotebookEdit'])
const TABS = [
  ['board', 'Task board'],
  ['compare', 'Before and after'],
  ['changed', 'What changed'],
  ['briefing', 'Briefing'],
  ['failing', 'Failing tests'],
  ['city', 'City'],
  ['focus', 'Focus'],
  ['links', 'Links'],
  ['commands', 'Commands'],
  ['todo', 'To-do'],
  ['garden', 'Garden'],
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
const failing = atom({ plugin: 'studio', key: 'failing' } as const, [] as { name: string; isFixed: boolean }[], { shape: 'failing-1' })
const chart = atom({ plugin: 'studio', key: 'chart' } as const, NO_CHART as Chart, { shape: 'chart-1' })
const city = atom({ plugin: 'studio', key: 'city' } as const, [] as Building[], { shape: 'city-1' })
const focus = atom({ plugin: 'studio', key: 'focus' } as const, { phase: 'off', left: 0 } as Focus, { shape: 'focus-1' })
const links = atom({ plugin: 'studio', key: 'links' } as const, [] as string[], { shape: 'links-1' })
const runs = atom({ plugin: 'studio', key: 'runs' } as const, [] as string[], { shape: 'runs-1' })
const todos = atom({ plugin: 'studio', key: 'todos' } as const, [] as Todo[], { shape: 'todos-1' })
const flowers = atom({ plugin: 'studio', key: 'flowers' } as const, 0)
const goQuery = atom({ plugin: 'studio', key: 'goQuery' } as const, '')
const goUses = atom({ plugin: 'studio', key: 'goUses' } as const, {} as Record<string, number>, { shape: 'uses-1' })
const goNames = atom({ plugin: 'studio', key: 'goNames' } as const, [] as string[], { shape: 'names-1' })
const news = atom({ plugin: 'studio', key: 'news' } as const, NO_NEWS as News, { shape: 'news-2' })
const projects = atom({ plugin: 'studio', key: 'projects' } as const, [] as string[], { shape: 'projects-1' })
const progress = atom({ plugin: 'studio', key: 'progress' } as const, IDLE as Progress, { shape: 'progress-2' })
const creature = atom({ plugin: 'studio', key: 'creature' } as const, 'pip' as Creature)
const friend = atom({ plugin: 'studio', key: 'friend' } as const, { name: DEFAULT_NAME, hat: 'none' as Hat, tasks: 0, isPetted: false }, { shape: 'friend-1' })
const pinned = atom({ plugin: 'studio', key: 'pinned' } as const, false)
const tally = atom({ plugin: 'studio', key: 'tally' } as const, { tasks: 0, today: 0, saved: NOTHING_YET as Saved, quests: NO_QUESTS as Quests }, { shape: 'tally-4' })
const trophy = atom({ plugin: 'studio', key: 'trophy' } as const, false)
const trophyTab = atom({ plugin: 'studio', key: 'trophyTab' } as const, 'profile' as 'profile' | 'quests' | 'records' | 'badges' | 'stats' | 'year')
const stats = atom({ plugin: 'studio', key: 'stats' } as const, emptyStats(0) as Stats, { shape: 'stats-2' })
const shelf = atom({ plugin: 'studio', key: 'shelf' } as const, [] as string[], { shape: 'shelf-1' })
const yearSlide = atom({ plugin: 'studio', key: 'yearSlide' } as const, 0)
const moments = atom({ plugin: 'studio', key: 'moments' } as const, {} as Record<string, Moment>, { shape: 'moments-1' })
const levelUp = atom({ plugin: 'studio', key: 'levelUp' } as const, { level: 0, title: '', at: 0 }, { shape: 'levelup-1' })
type GameTab = 'snake' | '2048' | 'shooter' | 'farm' | 'wheel' | 'dice' | 'guess'
const gamesTab = atom({ plugin: 'studio', key: 'gamesTab' } as const, 'snake' as GameTab)
const snakeBest = atom({ plugin: 'studio', key: 'snakeBest' } as const, 0)
const bests = atom({ plugin: 'studio', key: 'bests' } as const, { tiles: 0, shooter: 0 }, { shape: 'bests-1' })
const fails = atom({ plugin: 'studio', key: 'fails' } as const, [] as string[], { shape: 'fails-1' })
const farm = atom({ plugin: 'studio', key: 'farm' } as const, NEW_FARM as Farm, { shape: 'farm-1' })
const secretFound = atom({ plugin: 'studio', key: 'secretFound' } as const, false)
const wheel = atom({ plugin: 'studio', key: 'wheel' } as const, { choices: [] as string[], picked: -1, at: 0 }, { shape: 'wheel-1' })
const roll = atom({ plugin: 'studio', key: 'roll' } as const, { kind: 'coin' as 'coin' | 'dice', faces: [] as number[], sides: 2, at: 0 }, { shape: 'roll-1' })
const guessNow = atom({ plugin: 'studio', key: 'guessNow' } as const, '' as '' | Bucket)
const guessScore = atom({ plugin: 'studio', key: 'guessScore' } as const, NO_GUESSES as GuessScore, { shape: 'guess-1' })
const GAMES_PANE = 'studio-games'
// a fresh spin or roll moves; drawn again later, it is shown where it stopped
const FRESH_GAME_MS = 4000
const collapsed = atom({ plugin: 'studio', key: 'collapsed' } as const, [] as string[], { shape: 'collapsed-1' })
const starred = atom({ plugin: 'studio', key: 'starred' } as const, [] as Starred[], { shape: 'starred-1' })
const presenting = atom({ plugin: 'studio', key: 'presenting' } as const, { title: '', sections: [] as Section[], at: 0 }, { shape: 'present-1' })
const tocOpen = atom({ plugin: 'studio', key: 'tocOpen' } as const, [] as string[], { shape: 'toc-1' })
const lastLong = atom({ plugin: 'studio', key: 'lastLong' } as const, '')
const PRESENT_PANE = 'studio-present'
const STARRED_PANE = 'studio-starred'
const goodbye = atom({ plugin: 'studio', key: 'goodbye' } as const, false)
const ranks = atom({ plugin: 'studio', key: 'ranks' } as const, [] as string[], { shape: 'ranks-1' })
const TROPHY_TABS = [
  ['profile', 'Profile'],
  ['quests', 'Quests'],
  ['records', 'Records'],
  ['badges', 'Badges'],
  ['stats', 'Stats'],
  ['year', 'Year'],
] as const
const under = atom({ plugin: 'studio', key: 'under' } as const, [] as { tail: string; short: string; trail: string }[], { shape: 'under-1' })

// This turn only; nothing redraws when these change.
let project = 'all'
let here = ''
let ask = ''
let turnTouched: Touched = NOTHING
let turnFiles = new Set<string>()
let turnTests: 'passed' | 'failed' | 'none' = 'none'
let turnSawFailure = false
let turnWords = 0
// tool calls by tool, files edited by language, files made new, and steps that failed, this turn
let turnTools: Record<string, number> = {}
let turnLangFiles = new Map<string, string>()
let turnCreated = 0
let turnErrors = 0
// for the quests and records
let turnCommitted = false
let turnDocs = false
let turnMs = 0
let focusTimer: { cancel: () => unknown } | undefined
let breakTimer: { cancel: () => unknown } | undefined
let tickTimer: { cancel: () => unknown } | undefined
let lingerTimer: { cancel: () => unknown } | undefined
let petTimer: { cancel: () => unknown } | undefined
let levelTimer: { cancel: () => unknown } | undefined
let sleepTimer: { cancel: () => unknown } | undefined

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [])
// stored buildings, keeping only well-formed ones
const cityOf = (v: unknown): Building[] =>
  (Array.isArray(v) ? v : [])
    .filter((b): b is Building => typeof b === 'object' && b !== null && Number.isFinite((b as Building).floors) && (b as Building).floors > 0)
    .map((b): Building => ({ floors: Math.min(12, Math.round(b.floors)), state: b.state === 'flag' || b.state === 'fire' ? b.state : 'plain' }))
    .slice(-24)
const isOn = async (d: Dollar, id: string) => !(await read(d, off)).includes(id)

const setMood = async (d: Dollar, next: Mood) => {
  if ((await read(d, mood)) !== next) {
    await update(d, mood, () => next)
  }
}

/** The stretch reminder runs only while its switch is on. */
const syncBreaks = async (d: Dollar) => {
  breakTimer?.cancel()
  breakTimer = undefined

  if (!(await read(d, off)).includes('breaks')) {
    breakTimer = d.clock.every(BREAK_EVERY_MS, () => d.ui.toast('Time to stretch and drink some water.'))
  }
}

const toggle = async (d: Dollar, id: string) => {
  const list = await read(d, off)
  const next = list.includes(id) ? list.filter(x => x !== id) : [...list, id]
  await update(d, off, () => next)
  await d.store.set('off', next)

  if (id === 'breaks') {
    await syncBreaks(d)
  }
}

const stopProgressTimers = () => {
  tickTimer?.cancel()
  tickTimer = undefined
  lingerTimer?.cancel()
  lingerTimer = undefined
}

const tickProgress = async (d: Dollar) => {
  const now = await d.clock.now()
  await update(d, progress, p => (p.state === 'working' ? { ...p, now } : p))
}

/** A turn began: count from zero, and move the clock once a second while it runs. */
const startProgress = async (d: Dollar) => {
  stopProgressTimers()

  if (!(await isOn(d, 'progress'))) {
    await update(d, progress, () => IDLE)

    return
  }
  const now = await d.clock.now()
  await update(d, progress, () => started(now))
  tickTimer = d.clock.every(1000, () => void tickProgress(d).catch(() => undefined))
}

/** The turn ended: the result stays for a moment, then the strip leaves. */
const endProgress = async (d: Dollar, isAnswered: boolean, edited: number, tests: Tests) => {
  stopProgressTimers()

  if ((await read(d, progress)).state !== 'working') {
    return
  }
  const now = await d.clock.now()
  await update(d, progress, p => ({ ...p, now, files: edited, tests, state: isAnswered ? ('done' as const) : ('stopped' as const) }))
  // a big task's card opens by itself, so it stays a little longer
  lingerTimer = d.clock.after(isBig(await read(d, progress)) ? LINGER_MS + 10_000 : LINGER_MS, () => void update(d, progress, () => IDLE).catch(() => undefined))
}

const noteAction = async (d: Dollar, tool: string, command: string) => {
  if (!isPlanTool(tool) && (await read(d, progress)).state === 'working') {
    const now = await d.clock.now()
    await update(d, progress, p => ({ ...withAction(p, kindOf(tool, isTestCommand(command))), now }))
  }
}

const pickCreature = async (d: Dollar, id: Creature) => {
  if (CREATURES.find(c => c.id === id)?.isSecret === true && !(await read(d, secretFound))) {
    return
  }
  await update(d, creature, () => id)
  await d.store.set('creature', id)
}

const renameCreature = async (d: Dollar, wanted: string) => {
  const name = nameOf(wanted)
  await update(d, friend, f => ({ ...f, name }))
  await d.store.set('creatureName', name)

  return name
}

const wear = async (d: Dollar, hat: Hat) => {
  const now = await read(d, friend)

  if (!isUnlocked(hat, now.tasks, await read(d, secretFound))) {
    const at = HATS.find(item => item.id === hat)?.at ?? 0
    d.ui.toast(at < 0 ? 'That one is a secret. Try a famous code on a game board.' : `That hat unlocks at ${at} finished tasks.`)

    return
  }
  await update(d, friend, f => ({ ...f, hat }))
  await d.store.set('creatureHat', hat)
}

/** Hearts for a few seconds. */
const petCreature = async (d: Dollar) => {
  if (await isOn(d, 'noises')) {
    void d.audio.play({ asset: `sounds/creature-${await read(d, creature)}.wav` }, { gain: 0.8 }).catch(() => undefined)
  }
  petTimer?.cancel()
  await update(d, friend, f => ({ ...f, isPetted: true }))
  petTimer = d.clock.after(4000, () => void update(d, friend, f => ({ ...f, isPetted: false })).catch(() => undefined))
}

const loadTally = async (d: Dollar) => {
  const tasks = await d.store.get('creatureTasks')
  const saved = savedOf(await d.store.get('badges'))
  const today = dayNumber(await d.clock.now())
  const quests = rolled(questsOf(await d.store.get('quests')), today)
  await update(d, tally, () => ({ tasks: typeof tasks === 'number' ? tasks : 0, today, saved, quests }))
  const year = new Date(await d.clock.now()).getFullYear()
  const kept = inYear(statsOf(await d.store.get('stats')), year)
  await update(d, stats, () => kept)
  const earned = badgesOf(typeof tasks === 'number' ? tasks : 0, saved).filter(b => b.isEarned).map(b => b.id)
  const placed = shelfOf(await d.store.get('shelf'), earned)
  await update(d, shelf, () => placed)
  const named = ranksOf(await d.store.get('ranks'))
  await update(d, ranks, () => named)
}

/** A turn's tool calls, languages and new files, kept even when the turn was stopped. */
const countTurn = async (d: Dollar) => {
  const at = new Date(await d.clock.now())
  const langs: Record<string, number> = {}

  for (const lang of turnLangFiles.values()) {
    langs[lang] = (langs[lang] ?? 0) + 1
  }
  const calls = Object.values(turnTools).reduce((sum, n) => sum + n, 0)

  if (calls > 0) {
    const grown = growFarm(farmOf(await d.store.get('farm')), calls)
    await d.store.set('farm', grown)
    await update(d, farm, () => grown)
  }
  const next = addTurn(statsOf(await d.store.get('stats')), { year: at.getFullYear(), month: at.getMonth() + 1, tools: turnTools, langs, created: turnCreated })
  await d.store.set('stats', next)
  await update(d, stats, () => next)
}

/** When the task finished, the streak this year and the words Claude wrote. */
const countYear = async (d: Dollar, run: number) => {
  const now = await d.clock.now()
  const at = new Date(now)
  const next = addFinish(statsOf(await d.store.get('stats')), { year: at.getFullYear(), hour: at.getHours(), weekday: at.getDay(), day: dayNumber(now), run, words: turnWords })
  await d.store.set('stats', next)
  await update(d, stats, () => next)
}

const setShelf = async (d: Dollar, id: string, move: ShelfMove) => {
  const next = moveOnShelf(await read(d, shelf), id, move)
  await update(d, shelf, () => next)
  await d.store.set('shelf', next)
}

/** Experience, the streak and the badges for the task that just finished. */
const scoreTask = async (d: Dollar, tasks: number) => {
  const before = savedOf(await d.store.get('badges'))
  const now = await d.clock.now()
  const day = dayNumber(now)
  const isPassed = turnTests === 'passed'
  let saved = record(before, { day, hour: new Date(now).getHours(), isPassed, isSlain: isPassed && turnSawFailure })
  const quest = advance(questsOf(await d.store.get('quests')), { day, isPassed, isCommit: turnCommitted, isDocs: turnDocs, ms: turnMs, files: turnFiles.size, errors: turnErrors })
  saved = { ...saved, extra: saved.extra + quest.xp }

  // three tasks today and not one failed step
  if (quest.next.dayTasks >= 3 && quest.next.dayErrors === 0) {
    saved = { ...saved, clean: true }
  }
  await d.store.set('quests', quest.next)
  const isShown = await isOn(d, 'badges')
  // the card waits while badges are off, and shows once
  const isHundred = isShown && tasks >= 100 && !saved.century

  if (isHundred) {
    saved = { ...saved, century: true }
  }
  await d.store.set('badges', saved)
  await update(d, tally, () => ({ tasks, today: day, saved, quests: quest.next }))
  await countYear(d, saved.run).catch(() => undefined)

  if (isHundred) {
    await update(d, trophy, () => true)
  }
  const was = levelOf(xpOf(tasks - 1, before))
  const level = levelOf(xpOf(tasks, saved))

  if (level > was && isShown) {
    const title = titleOf(level, ranksOf(await d.store.get('ranks').catch(() => undefined)))
    const at = await d.clock.now()
    await update(d, levelUp, () => ({ level, title, at }))
    levelTimer?.cancel()
    levelTimer = d.clock.after(8000, () => void update(d, levelUp, () => ({ level: 0, title: '', at: 0 })).catch(() => undefined))
  }
  const said = [quest.said, gained({ tasks: tasks - 1, saved: before }, { tasks, saved }) ?? ''].filter(Boolean).join(' ')

  if (isShown && said !== '') {
    d.ui.toast(said)
  }
}

/** `/trophies rank`, `/trophies rank 3 Code Wizard` or `/trophies rank 3 reset`. */
const renameRank = async (d: Dollar, rest: string): Promise<string> => {
  await loadTally(d)
  const names = await read(d, ranks)
  const list = () => RANKS.map((r, i) => `${i + 1}. Level ${r.from}+: ${names[i] || r.name}${names[i] ? ` (was ${r.name})` : ''}`).join('\n')
  const asked = /^(\d+)\s*(.*)$/.exec(rest)

  if (rest === '' || asked === null) {
    return `Your ranks:\n${list()}\nRename one: /trophies rank 3 Code Wizard. Put it back: /trophies rank 3 reset.`
  }
  const at = Number(asked[1]) - 1

  if (at < 0 || at >= RANKS.length) {
    return `Choose a rank from 1 to ${RANKS.length}. /trophies rank lists them.`
  }
  const wanted = (asked[2] ?? '').trim()
  const name = wanted.toLowerCase() === 'reset' ? '' : rankName(wanted)

  if (wanted === '' || (name === '' && wanted.toLowerCase() !== 'reset')) {
    return `Give a name after the number, for example /trophies rank ${at + 1} Code Wizard.`
  }
  const next = names.map((x, i) => (i === at ? name : x))
  await update(d, ranks, () => next)
  await d.store.set('ranks', next)

  return name === '' ? `Rank ${at + 1} is ${RANKS[at]!.name} again.` : `Rank ${at + 1} is now ${name}.`
}

const addMoment = async (d: Dollar, id: string, found: Moment) => {
  await update(d, moments, m => Object.fromEntries([...Object.entries(m), [id, found] as const].slice(-30)))
}

/** The /goodbye card: the creature waving and today's totals. */
const byeCard = async (d: Dollar, width: number, isMoving: boolean, Svg: ElementTable<'desktop'>['Svg']) => {
  const { tasks, saved, quests } = await read(d, tally)
  const today = dayNumber(await d.clock.now())
  const day = rolled(quests, today)
  const pal = await read(d, friend)
  const totals = { tasks: day.dayTasks, files: day.dayFiles, passed: day.dayPassed, streak: runNow(saved, today) }
  const card = goodbyeSvg(petSvg('happy', isMoving, await read(d, creature), pal.hat, false), pal.name, totals, width, isMoving)

  return <Svg source={card.source} alt={`Goodbye from ${pal.name}: ${totals.tasks} tasks today, ${totals.files} files, ${totals.passed} test runs passed, ${totals.streak} day streak. ${tasks} tasks in all.`} width={card.width} height={card.height} isInteractive={isMoving} />
}

const saveFarm = async (d: Dollar, f: Farm) => {
  await update(d, farm, () => f)
  await d.store.set('farm', f)
}

const harvestFarm = async (d: Dollar) => {
  const done = harvest(farmOf(await d.store.get('farm')))

  if (done.crops > 0) {
    await saveFarm(d, done.farm)
    d.ui.toast(`Harvested ${done.crops}: ${done.farm.coins} coins.`)
  }
}

const buyFarmPlot = async (d: Dollar) => {
  const kept = farmOf(await d.store.get('farm'))
  const bought = buyPlot(kept)

  if (bought === null) {
    d.ui.toast(kept.plots.length >= FARM_MAX ? 'The farm is full.' : `A plot costs ${plotPrice(kept.plots.length)} coins; you have ${kept.coins}.`)

    return
  }
  await saveFarm(d, bought)
}

/** The guess made on the strip, scored against how long the task really took. */
const scoreTheGuess = async (d: Dollar, ms: number) => {
  const guessed = await read(d, guessNow)

  if (guessed === '') {
    return
  }
  const { next, isRight } = scoreGuess(guessScoreOf(await d.store.get('guess')), guessed, ms)
  await d.store.set('guess', next)
  await update(d, guessScore, () => next)
  await update(d, guessNow, () => '')
  const took = BUCKETS.find(b => b.id === bucketOf(ms))?.label.toLowerCase() ?? ''
  d.ui.toast(isRight ? `Right: it took ${took}. +10 points (${next.points}), ${next.streak} in a row.` : `It took ${took}. No points this time; ${next.points} in all.`)
}

const openGames = async (d: Dollar, to?: GameTab) => {
  const best = await d.store.get('snakeBest').catch(() => undefined)
  await update(d, snakeBest, () => (typeof best === 'number' ? best : 0))
  const kept = (await d.store.get('bests').catch(() => undefined)) as { tiles?: unknown; shooter?: unknown } | undefined
  await update(d, bests, () => ({ tiles: typeof kept?.tiles === 'number' ? kept.tiles : 0, shooter: typeof kept?.shooter === 'number' ? kept.shooter : 0 }))
  const failed = await d.store.get('fails').catch(() => undefined)
  await update(d, fails, () => strings(failed).slice(-12))
  const grown = farmOf(await d.store.get('farm').catch(() => undefined))
  await update(d, farm, () => grown)
  const score = guessScoreOf(await d.store.get('guess').catch(() => undefined))
  await update(d, guessScore, () => score)

  if (to !== undefined) {
    await update(d, gamesTab, () => to)
  }
  await d.ui.open({ id: GAMES_PANE, title: 'Games' })
}

/** The open items of the to-do list, or the usual choices. */
const spinChoices = async (d: Dollar, said: string): Promise<string[]> => {
  const given = choicesOf(said)

  if (given.length >= 2) {
    return given
  }
  const open = (await read(d, todos)).filter(t => !t.isDone).map(t => t.text.slice(0, 40)).slice(0, 12)

  return open.length >= 2 ? open : [...DEFAULT_CHOICES]
}

const spin = async (d: Dollar, said: string): Promise<string> => {
  const choices = await spinChoices(d, said)
  const picked = Math.floor(Math.random() * choices.length)
  const at = await d.clock.now()
  await update(d, wheel, () => ({ choices, picked, at }))

  return choices[picked] ?? ''
}

const throwDice = async (d: Dollar, kind: 'coin' | 'dice', count = 1, sides = 6): Promise<Roll> => {
  const r: Roll = kind === 'coin' ? { kind, faces: [Math.random() < 0.5 ? 1 : 2], sides: 2 } : { kind, faces: Array.from({ length: count }, () => 1 + Math.floor(Math.random() * sides)), sides }
  const at = await d.clock.now()
  await update(d, roll, () => ({ ...r, at }))

  return r
}

// a choice goes into the message box for the person to send; a draft already there is kept
const fillChoice = async (d: Dollar, text: string) => {
  const draft = await d.prompt.read().then(box => box.text).catch(() => '')
  await d.prompt.fill(draft.trim() === '' ? { text, mode: 'replace' } : { text: `\n${text}`, mode: 'append' })
}

const present = async (d: Dollar, text: string, at = 0) => {
  const sections = sectionsOf(text)
  await update(d, presenting, () => ({ title: headlineOf(text), sections, at: Math.max(0, Math.min(at, sections.length - 1)) }))
  await d.ui.open({ id: PRESENT_PANE, title: 'Present' })
}

const toggleStar = async (d: Dollar, key: string, text: string) => {
  const kept = starredOf(await d.store.get('starred'))
  const now = await d.clock.now()
  const next = kept.some(s => s.key === key) ? kept.filter(s => s.key !== key) : [...kept, { key, title: headlineOf(text), text: text.slice(0, 20_000), at: now }].slice(-STARS_KEPT)
  await update(d, starred, () => next)
  await d.store.set('starred', next)
}

const openStarred = async (d: Dollar) => {
  const kept = starredOf(await d.store.get('starred'))
  await update(d, starred, () => kept)
  await d.ui.open({ id: STARRED_PANE, title: 'Starred replies' })
}

const openTrophies = async (d: Dollar) => {
  await loadTally(d)
  await d.ui.open({ id: TROPHY_PANE, title: 'Trophies' })
}

/** One more finished task counts toward the hats and the badges, in every project. */
const countTask = async (d: Dollar) => {
  const saved = await d.store.get('creatureTasks')
  const tasks = (typeof saved === 'number' ? saved : 0) + 1
  await d.store.set('creatureTasks', tasks)
  await update(d, friend, f => ({ ...f, tasks }))
  await scoreTask(d, tasks).catch(() => undefined)
  const gift = justUnlocked(tasks)

  if (gift !== undefined && (await isOn(d, 'pet'))) {
    d.ui.toast(`New hat for ${(await read(d, friend)).name}: ${gift.name}. Type /creature to wear it.`)
  }
}

const loadFriend = async (d: Dollar) => {
  const tasks = await d.store.get('creatureTasks')
  const name = nameOf(await d.store.get('creatureName'))
  const hat = hatOf(await d.store.get('creatureHat'))
  await update(d, friend, () => ({ name, hat, tasks: typeof tasks === 'number' ? tasks : 0, isPetted: false }))
  const found = (await d.store.get('secret')) === true
  await update(d, secretFound, () => found)
}

const saveTodos = async (d: Dollar, list: Todo[]) => {
  const before = await read(d, todos)
  const stored = await d.store.get(`todos:${project}`).catch(() => undefined)
  // items another chat added since this one loaded are kept, unless this chat removed them
  const others = (Array.isArray(stored) ? (stored as Todo[]) : []).filter(t => typeof t?.text === 'string' && !before.some(b => b.id === t.id) && !list.some(b => b.id === t.id))
  const merged = [...list, ...others].slice(-40)
  await update(d, todos, () => merged)
  await d.store.set(`todos:${project}`, merged)
}

const openGo = async (d: Dollar) => {
  const names = (await d.command.list().catch(() => [])).map(c => c.name)
  const uses = usesOf(await d.store.get('uses').catch(() => undefined))
  await update(d, goNames, () => names)
  await update(d, goUses, () => uses)
  await update(d, goQuery, () => '')
  await d.ui.open({ id: GO_PANE, title: 'Go' })

  return available(names).length
}

/** Runs an entry's command and remembers it was used. A command that cannot be run is put in the box. */
const launch = async (d: Dollar, entry: Entry) => {
  const uses = { ...(await read(d, goUses)), [entry.id]: ((await read(d, goUses))[entry.id] ?? 0) + 1 }
  await update(d, goUses, () => uses)
  await d.store.set('uses', uses)

  // the app runs it once Claude is idle, so say so instead of seeming to do nothing
  if ((await read(d, mood)) === 'watching') {
    d.ui.toast(`${entry.label} opens when Claude finishes.`)
  }
  // not waited for: the call settles only when the session is idle
  void d.command
    .run({ command: entry.command, args: entry.args })
    .catch(() => d.prompt.fill({ text: `/${entry.command} ${entry.args}`.trim(), mode: 'replace' }))
}

const gitLines = async (d: Dollar, argv: readonly string[], folder: string): Promise<string[] | null> => {
  const out = await d.process
    .run(['git', '--no-optional-locks', ...argv], { timeoutMs: 5000, ...(folder === '' ? {} : { cwd: folder }) })
    .catch(() => null)

  return out === null || out.exitCode !== 0 ? null : out.stdout.split('\n').filter(Boolean)
}

/** Commit subjects: since the last tag when there is one, else the latest ones, or as asked. */
const readNews = async (d: Dollar, args: string, folder: string): Promise<News> => {
  const wanted = wantedOf(args)
  const tag = wanted.kind === 'auto' ? (await gitLines(d, ['describe', '--tags', '--abbrev=0'], folder))?.[0] : undefined
  const range =
    wanted.kind === 'days'
      ? [`--since=${wanted.n}.days`, `-n${MOST_COMMITS}`]
      : wanted.kind === 'count'
        ? [`-n${wanted.n}`]
        : tag === undefined
          ? [`-n${LAST}`]
          : [`-n${MOST_COMMITS}`, `${tag}..HEAD`]
  const subjects = await gitLines(d, ['log', '--no-merges', '--format=%s', ...range, '--'], folder)

  if (subjects === null) {
    const where = folder === '' ? "this chat's folder" : folderName(folder)

    return { scope: '', subjects: [], problem: `No git history could be read in ${where}.`, folder, asked: args, days: [] }
  }
  const count = `${subjects.length} commit${subjects.length === 1 ? '' : 's'}`
  const scope =
    wanted.kind === 'days' ? `${count} in the last ${wanted.n} day${wanted.n === 1 ? '' : 's'}` : tag !== undefined ? `${count} since ${tag}` : `Latest ${count}`

  const dates = (await gitLines(d, ['log', '--no-merges', '--format=%cs', `--since=${DAYS_SHOWN}.days`, '-n500', '--'], folder)) ?? []

  return { scope, subjects, problem: '', folder, asked: args, days: perDay(dates, await d.clock.now()) }
}

const rememberProject = async (d: Dollar, path: string) => {
  if (path === '') {
    return
  }
  const next = withProject(strings(await d.store.get('projects').catch(() => undefined)), path)
  await update(d, projects, () => next)
  await d.store.set('projects', next)
}

/** The folder asked for; else this chat's; and when that has no git, the project used last. */
const loadNews = async (d: Dollar, args: string, asked: string) => {
  const home = asked.startsWith('~') ? ((await d.env.get('HOME').catch(() => undefined)) ?? '~') : ''
  const folder = asked.startsWith('~') ? asked.replace('~', home) : asked
  const known = strings(await d.store.get('projects').catch(() => undefined))
  await update(d, projects, () => known)
  let found = await readNews(d, args, folder)

  if (found.problem === '') {
    await rememberProject(d, folder === '' ? here : folder)
  } else if (folder === '' && known[0] !== undefined) {
    const last = await readNews(d, args, known[0])

    if (last.problem === '') {
      found = last
    }
  }
  const shown = found.problem === '' && found.folder !== '' ? { ...found, scope: `${folderName(found.folder)} · ${found.scope}` } : found
  await update(d, news, () => shown)

  return shown
}

const registerTodos = async (d: Dollar) => {
  await d.tool.register({
    name: 'todos',
    description: "The person's own to-do list for this folder. Use action list when they ask about their to-dos, add when they ask you to note something for later, done when an item is finished. It is theirs: do not add your own task steps to it.",
    inputSchema: TODO_SCHEMA as unknown as Record<string, unknown>,
  })
}

const applyPreset = async (d: Dollar, name: string) => {
  const next =
    name === 'calm'
      ? [...new Set([...(await read(d, off)), 'pet', 'trail', 'briefing', 'summary', 'city', 'breaks', 'garden', 'banners', 'progress', 'walk', 'badges', 'moments'])]
      : name === 'careful'
        ? [...DEFAULT_OFF]
        : name === 'everything'
          ? ['summary']
          : null

  if (next !== null) {
    await update(d, off, () => next)
    await d.store.set('off', next)
    await syncBreaks(d)
  }
}

const openTab = async (d: Dollar, to: Tab) => {
  await update(d, tab, () => to)
  await d.ui.open({ id: PANE, title: 'Studio' })
}

const fill = async (d: Dollar, text: string) => {
  await d.prompt.fill({ text, mode: 'insert' })
}

const stopFocus = async (d: Dollar) => {
  focusTimer?.cancel()
  focusTimer = undefined
  await update(d, focus, () => ({ phase: 'off' as const, left: 0 }))
}

/** One minute of the focus timer: counts down, offers a break, then ends. */
const tickFocus = async (d: Dollar) => {
  const now = await read(d, focus)

  if (now.phase === 'off') {
    return
  }

  if (now.left > 1) {
    await update(d, focus, () => ({ ...now, left: now.left - 1 }))
  } else if (now.phase === 'work') {
    await update(d, focus, () => ({ phase: 'break' as const, left: BREAK_MINUTES }))
    d.ui.toast(`Time for a ${BREAK_MINUTES} minute break.`)
  } else {
    await stopFocus(d)
    d.ui.toast('Break over. Back to it when you are ready.')
  }
}

const startFocus = async (d: Dollar, minutes: number) => {
  await stopFocus(d)
  await update(d, focus, () => ({ phase: 'work' as const, left: minutes }))
  focusTimer = d.clock.every(60_000, () => void tickFocus(d).catch(() => undefined))
}

const registerChart = async (d: Dollar) => {
  await d.tool.register({
    name: 'chart',
    description: 'Show a bar or line chart in a panel the person can see, when numbers over time or across a few categories are clearer as a picture. Up to 20 values, none negative.',
    inputSchema: CHART_SCHEMA as unknown as Record<string, unknown>,
  })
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
  const branch = branchOf(rows[0] ?? '')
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
      ['chart', "Claude's last chart"],
      ['pomodoro', 'Focus timer with a break: /pomodoro [minutes] or /pomodoro stop'],
      ['failing', 'Failing tests as a checklist'],
      ['city', 'Your code city'],
      ['mytodo', 'Your to-do list, which Claude can read: /mytodo <item>'],
      ['links', 'Links from this chat'],
      ['ran', 'Commands that worked in this chat'],
      ['garden', 'Your task garden'],
      ['breaks', 'Switch the stretch reminder on or off'],
      ['go', 'Launcher: every tool in one searchable panel'],
      ['whatsnew', "What's new, from your commits: /whatsnew [folder] [7d | 30]"],
      ['creature', 'Your creature: /creature [cat | fox | axolotl | robot | dragon | pip | pet | name <new name>]'],
      ['goodbye', "A goodbye card with today's totals"],
      ['present', 'The latest long reply, one section at a time, in large text'],
      ['starred', 'Replies you starred'],
      ['games', 'Games while Claude works: Snake, 2048, a bug shooter, an idle farm, a spin wheel, coin and dice, guess the time'],
      ['spin', 'Spin a wheel: /spin a, b, c (your open to-dos when none are given)'],
      ['flip', 'Flip a coin'],
      ['roll', 'Roll dice: /roll, /roll 2d6, /roll d20'],
      ['trophies', 'Profile, quests, records, badges, stats and your year: /trophies rank to rename ranks'],
    ] as const) {
      await $.command.register({ name, description }).catch(() => undefined)
    }
    project = keyOf(e.cwd)
    here = e.cwd

    // a folder with git is kept, so /whatsnew has somewhere to look from a chat that has none
    if ((await gitLines($, ['rev-parse', '--is-inside-work-tree'], ''))?.[0] === 'true') {
      await rememberProject($, e.cwd).catch(() => undefined)
    }
    ask = ''
    turnTouched = NOTHING
    const saved = await $.store.get('off').catch(() => undefined)
    await update($, off, () => (saved === undefined ? [...DEFAULT_OFF] : strings(saved)))
    await registerWhiteboard($).catch(() => undefined)
    await registerChart($).catch(() => undefined)
    await registerTodos($).catch(() => undefined)
    const listed = (await $.store.get(`todos:${project}`).catch(() => undefined)) as Todo[] | undefined
    await update($, todos, () => (Array.isArray(listed) ? listed.filter(t => typeof t?.text === 'string').slice(-40) : []))
    const grown = await $.store.get(`flowers:${project}`).catch(() => undefined)
    await update($, flowers, () => (typeof grown === 'number' ? grown : 0))
    await syncBreaks($).catch(() => undefined)
    stopProgressTimers()
    await update($, progress, () => IDLE)
    const kept = await $.store.get('creature').catch(() => undefined)
    await update($, creature, () => creatureOf(kept))
    petTimer?.cancel()
    await loadFriend($).catch(() => undefined)
    await loadTally($).catch(() => undefined)
    await update($, starred, () => [])
    const stars = starredOf(await $.store.get('starred').catch(() => undefined))
    await update($, starred, () => stars)
    await update($, trophy, () => false)
    const built = cityOf(await $.store.get(`city:${project}`).catch(() => undefined))
    await update($, city, () => built)
    focusTimer?.cancel()
    focusTimer = undefined
    await update($, focus, () => ({ phase: 'off' as const, left: 0 }))
    await brief($).catch(() => undefined)

    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    if (e.command === undefined && e.isMeta !== true && e.text.trim() !== '') {
      ask = safeAsk(e.text)
      // only the count is kept, never the words
      const year = new Date(await $.clock.now()).getFullYear()
      const typed = addTyped(statsOf(await $.store.get('stats').catch(() => undefined)), year, wordsIn(e.text))
      await $.store.set('stats', typed).catch(() => undefined)
      await update($, stats, () => typed)
    }

    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      turnTouched = NOTHING
      turnFiles = new Set()
      turnTests = 'none'
      turnSawFailure = false
      turnTools = {}
      turnLangFiles = new Map()
      turnCreated = 0
      turnErrors = 0
      turnCommitted = false
      turnDocs = false
      sleepTimer?.cancel()
      sleepTimer = undefined
      await update($, trophy, () => false)
      await update($, goodbye, () => false)
      await update($, guessNow, () => '')
      await setMood($, 'watching')
      await startProgress($).catch(() => undefined)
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

  on('tool.call', { tool: TODO_TOOL }, async ($, e) => {
    if (!(await isOn($, 'todos'))) {
      return { result: 'The to-do list is switched off.' }
    }
    const input = e as unknown as { action?: unknown; text?: unknown; id?: unknown }
    let list = await read($, todos)

    if (input.action === 'add') {
      list = addTodoItem(list, String(input.text ?? ''))
      await saveTodos($, list)
    } else if (input.action === 'done') {
      list = list.map(t => (t.id === Number(input.id) ? { ...t, isDone: true } : t))
      await saveTodos($, list)
    }

    return { result: todoText(list) }
  }).catch(() => ({ result: 'The to-do list could not be read.' }))

  on('tool.call', { tool: CHART_TOOL }, async ($, e) => {
    if (!(await isOn($, 'charts'))) {
      return { result: 'Charts are switched off. Give the numbers in words or a table.' }
    }
    const next = chartOf(e as unknown as Record<string, unknown>)

    if (next === null) {
      return { result: 'Nothing was drawn: give matching labels and non-negative values.' }
    }
    await update($, chart, () => next)
    await $.ui.open({ id: CHART_PANE, title: 'Chart' })

    return { result: `Chart shown with ${next.values.length} values.` }
  }).catch(() => ({ result: 'The chart could not be drawn. Give the numbers as a table instead.' }))

  on('tool.call', async ($, e, next) => {
    const input = e as unknown as Record<string, unknown>
    const path = EDITS.has(e.tool) ? String(input.file_path ?? '') : ''
    const before = path === '' ? null : await $.fs.read(path).catch(() => '')

    // counted as it starts, so the strip names what is running now
    if (e.agentId === undefined) {
      await noteAction($, e.tool, String(input.command ?? '')).catch(() => undefined)
    }
    const isNewFile = e.tool === 'Write' && path !== '' && !(await $.fs.exists(path).catch(() => true))
    const ran = await next(e)
    const isFailed = ran.deny !== undefined || ran.isError === true
    const plain = toolName(e.tool)
    turnTools = { ...turnTools, [plain]: (turnTools[plain] ?? 0) + 1 }

    if (isFailed && ran.deny === undefined && e.agentId === undefined) {
      turnErrors += 1
      const kept = (e.tool === 'Bash' || e.tool === 'PowerShell') ? keptCommand(String(input.command ?? '')) : ''

      if (kept !== '') {
        const list = [...strings(await $.store.get('fails').catch(() => undefined)).filter(x => x !== kept), kept].slice(-12)
        await $.store.set('fails', list).catch(() => undefined)
      }
    }

    if (path !== '' && !isFailed) {
      turnLangFiles.set(path, langOf(path))
      turnCreated += isNewFile ? 1 : 0

      if (isNewFile && e.agentId === undefined && e.tool_use_id !== undefined && (await isOn($, 'moments'))) {
        await addMoment($, e.tool_use_id, { kind: 'created', at: await $.clock.now(), note: baseName(path), n: 0 })
      }
    }

    if (e.tool === 'Bash' || e.tool === 'PowerShell') {
      const command = String(input.command ?? '')

      if (!isFailed && (await isOn($, 'collect'))) {
        await update($, runs, list => keepUnique(list, [keptCommand(command)]))
      }

      if (ran.deny === undefined && e.agentId === undefined && e.tool_use_id !== undefined && (await isOn($, 'moments'))) {
        const output = `${ran.text ?? ''}\n${typeof ran.result === 'string' ? ran.result : JSON.stringify(ran.result ?? '')}`
        const at = await $.clock.now()
        const gone = deletedBy(command)
        const found: Moment | null = isFailed
          ? { kind: 'crash', at, note: '', n: exitCodeOf(output) ?? 0 }
          : isTestCommand(command)
          ? turnSawFailure
            ? { kind: 'squash', at, note: '', n: 0 }
            : { kind: 'tests', at, note: '', n: passedCount(output) ?? 0 }
          : isPushCommand(command)
            ? { kind: 'push', at, note: pushTarget(command), n: 0 }
            : isCommitCommand(command)
              ? { kind: 'commit', at, note: commitMessage(command), n: 0 }
              : gone.length > 0
                ? { kind: 'deleted', at, note: gone.slice(0, 4).join(', ') + (gone.length > 4 ? ', …' : ''), n: gone.length }
                : null

        if (found !== null) {
          await addMoment($, e.tool_use_id, found)
        }
      }

      if (ran.deny === undefined) {
        turnTouched = touchedBy(turnTouched, command)
        turnCommitted = turnCommitted || (!isFailed && isCommitCommand(command))
        const all = touchedBy(await read($, touched), command)
        await update($, touched, () => all)

        if (isTestCommand(command) && e.agentId === undefined) {
          turnTests = isFailed ? 'failed' : 'passed'
          turnSawFailure = turnSawFailure || isFailed
          await setMood($, isFailed ? 'sad' : 'happy')
          const names = failingTests(`${ran.text ?? ''}\n${typeof ran.result === 'string' ? ran.result : ''}`)

          if (isFailed && names.length > 0 && (await isOn($, 'checklist'))) {
            await update($, failing, () => names.map(name => ({ name, isFixed: false })))
          } else if (!isFailed) {
            await update($, failing, list => list.map(x => ({ ...x, isFixed: true })))
          }
        }
      }
    }

    if (e.tool === 'WebFetch' && !isFailed) {
      turnTouched = addSite(turnTouched, String(input.url ?? ''))
      const all = addSite(await read($, touched), String(input.url ?? ''))
      await update($, touched, () => all)
    }

    if (path !== '' && !isFailed) {
      turnFiles.add(path)
      turnDocs = turnDocs || isDocsPath(path)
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
      const had = await read($, cards)
      const moved = boardAfter(had, e.tool, input)

      if (isPlanTool(e.tool) && e.agentId === undefined) {
        await update($, cards, () => moved)
        const finished = moved.filter(c => c.status === 'completed' && had.find(was => was.label === c.label)?.status !== 'completed')

        // wrap_up closes every step at once; that is the end of the task, not a step done
        if (finished.length > 0 && e.tool !== 'mcp__ccd_turn__wrap_up' && e.tool_use_id !== undefined && (await isOn($, 'moments'))) {
          const done = moved.filter(c => c.status === 'completed').length
          await addMoment($, e.tool_use_id, { kind: 'step', at: await $.clock.now(), note: finished[finished.length - 1]!.label, n: done * 100 + moved.length })
        }

        // wrap_up alone is not a plan made in this turn
        if (e.tool !== 'mcp__ccd_turn__wrap_up') {
          const now = await $.clock.now()
          await update($, progress, p => (p.state === 'working' ? withPlan(p, had, moved, now) : p))
        }
      }
    }

    return ran
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined) {
      return next(e)
    }
    await endProgress($, e.reason === 'answer', turnFiles.size, turnTests).catch(() => undefined)

    if ((await read($, mood)) === 'watching') {
      await setMood($, 'asleep')
    } else {
      sleepTimer?.cancel()
      sleepTimer = $.clock.after(12_000, () => void setMood($, 'asleep').catch(() => undefined))
    }
    await countTurn($).catch(() => undefined)

    if (e.reason !== 'answer') {
      return next(e)
    }

    if (await isOn($, 'collect')) {
      await update($, links, list => keepUnique(list, linksIn(e.answer)))
    }
    if (await isOn($, 'garden')) {
      const grown = await $.store.get(`flowers:${project}`).catch(() => undefined)
      const count = Math.max(typeof grown === 'number' ? grown : 0, await read($, flowers)) + 1
      await update($, flowers, () => count)
      await $.store.set(`flowers:${project}`, count)
    }
    turnMs = e.durationMs
    turnWords = wordsIn(e.answer)

    if (wordCount(e.answer) >= LONG_WORDS) {
      await update($, lastLong, () => e.answer.slice(0, 40_000))
    }
    await scoreTheGuess($, e.durationMs).catch(() => undefined)
    await countTask($).catch(() => undefined)
    const tail = tailOf(e.answer)
    const trail = (await isOn($, 'trail')) ? trailLine(turnTouched) : ''
    const short = e.answer.length >= LONG_REPLY && (await isOn($, 'summary')) ? await summarize($, e.answer).catch(() => '') : ''

    if (tail !== '' && (trail !== '' || short !== '')) {
      await update($, under, list => [...list, { tail, short, trail }].slice(-30))
    }
    if (turnFiles.size > 0 && (await isOn($, 'city'))) {
      const kept = cityOf(await $.store.get(`city:${project}`).catch(() => undefined))
      const built = addBuilding(kept.length > 0 ? kept : await read($, city), turnFiles.size, turnTests)
      await update($, city, () => built)
      await $.store.set(`city:${project}`, built)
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
    const said = warningsIn(e.props.text)
    const warnings = said.length > 0 && (await isOn($, 'warnings')) ? said : []
    const hasExtras = await isOn($, 'replies')
    const words = hasExtras ? wordCount(e.props.text) : 0
    const isLong = words >= LONG_WORDS
    const choices = hasExtras ? choicesIn(e.props.text) : []

    if (found === undefined && warnings.length === 0 && !isLong && choices.length === 0) {
      return next(e)
    }
    const { Box, Text, Button } = $.ui.resolve(e)
    const key = keyOf(e.props.text)
    const isCollapsed = isLong && (await read($, collapsed)).includes(key)
    const isStarred = isLong && (await read($, starred)).some(s => s.key === key)
    const headings = isLong ? headingsOf(e.props.text) : []
    const isTocOpen = headings.length >= 3 && (await read($, tocOpen)).includes(key)
    const text = e.props.text

    return (
      <Box flexDirection="column">
        {isLong && (
          <Box key={`reply-head-${key}`} gap="xs" alignItems="center" flexWrap="wrap">
            <Text dimColor>{`${readMinutes(words)} min read · ${words} words`}</Text>
            <Button key={`reply-star-${key}`} label={isStarred ? 'Starred' : 'Star'} {...(isStarred ? { variant: 'primary' as const } : {})} onPress={() => toggleStar($, key, text)} />
            <Button key={`reply-fold-${key}`} label={isCollapsed ? 'Expand' : 'Collapse'} onPress={() => update($, collapsed, list => (list.includes(key) ? list.filter(x => x !== key) : [...list, key].slice(-200)))} />
            {headings.length >= 3 && <Button key={`reply-contents-${key}`} label={isTocOpen ? 'Hide contents' : 'Contents'} onPress={() => update($, tocOpen, list => (list.includes(key) ? list.filter(x => x !== key) : [...list, key].slice(-100)))} />}
            <Button key={`reply-present-${key}`} label="Present" onPress={() => present($, text)} />
          </Box>
        )}
        {isLong && !isCollapsed && isTocOpen && (
          <Box key={`reply-toc-${key}`} gap="xs" flexWrap="wrap" alignItems="center">
            <Text dimColor>Contents:</Text>
            {headings.map((heading, i) => (
              <Button key={`reply-toc-${key}-${i}`} label={`${i + 1}. ${heading}`} plain onPress={() => present($, text, sectionsOf(text).findIndex(s => s.title === heading))} />
            ))}
          </Box>
        )}
        {warnings.map(w => (
          <Box borderStyle="round" borderColor="warning" paddingX="sm">
            <Text color="warning" weight="semibold">{`⚠ ${w}`}</Text>
          </Box>
        ))}
        {found !== undefined && found.short !== '' && <Text weight="semibold">In short: {found.short}</Text>}
        {isCollapsed ? (
          <Box key={`reply-folded-${key}`} flexDirection="column" gap="xs">
            <Text weight="semibold">{`${headlineOf(text)} · ${words} words hidden`}</Text>
            <Box>
              <Button key={`reply-unfold-${key}`} label="Show the whole reply" onPress={() => update($, collapsed, list => list.filter(x => x !== key))} />
            </Box>
          </Box>
        ) : (
          await next(e)
        )}
        {choices.length > 0 && (
          <Box key={`reply-choices-${key}`} gap="xs" flexWrap="wrap">
            {choices.map((c, i) => (
              <Button key={`reply-choice-${key}-${i}`} label={c} {...(i === 0 ? { variant: 'primary' as const } : {})} onPress={() => fillChoice($, c)} />
            ))}
          </Box>
        )}
        {found !== undefined && found.trail !== '' && <Text dimColor>This turn {found.trail}</Text>}
      </Box>
    )
  })

  on('ui.render', { component: 'ToolUse' }, async ($, e, next) => {
    const found = e.props.isRunning ? undefined : (await read($, moments))[e.props.tool_use_id]

    if (found === undefined || e.surface !== 'desktop' || !(await isOn($, 'moments'))) {
      return next(e)
    }
    const { Box, Svg } = $.ui.resolve(e) as ElementTable<'desktop'>
    const isMoving = (await isOn($, 'banners')) && (await $.clock.now()) - found.at < FRESH_MS
    const shown = {
      commit: () => ({ picture: commitSvg(found.note, isMoving), said: `Committed${found.note === '' ? '' : `: ${found.note}`}` }),
      push: () => ({ picture: pushSvg(found.note, isMoving), said: `Pushed${found.note === '' ? '' : ` to ${found.note}`}` }),
      squash: () => ({ picture: squashSvg(isMoving), said: 'Bug squashed: the failing tests now pass' }),
      tests: () => ({ picture: testsSvg(found.n === 0 ? null : found.n, isMoving), said: `Tests passed${found.n === 0 ? '' : `: ${found.n}`}` }),
      // a step's count is kept as done times a hundred plus the total
      step: () => ({ picture: stepSvg(found.note, Math.floor(found.n / 100), found.n % 100, isMoving), said: `Step done: ${found.note}` }),
      created: () => ({ picture: createdSvg(found.note, isMoving), said: `New file: ${found.note}` }),
      deleted: () => ({ picture: deletedSvg(found.note, found.n, isMoving), said: `Deleted: ${found.note}` }),
      crash: () => ({ picture: crashSvg(found.n === 0 ? null : found.n, isMoving), said: `Command failed${found.n === 0 ? '' : `, exit code ${found.n}`}` }),
    }[found.kind]()
    const { picture, said } = shown

    return (
      <Box flexDirection="column">
        {await next(e)}
        <Box key={`moment-${e.props.tool_use_id}`}>
          <Svg source={picture.source} alt={said} width={picture.width} height={picture.height} isInteractive={isMoving} />
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || e.surface !== 'desktop') {
      return next(e)
    }
    const hasPet = await isOn($, 'pet')
    const timer = await read($, focus)
    const run = await read($, progress)
    const isRunning = run.state !== 'idle' && (await isOn($, 'progress'))

    const isHundred = (await read($, trophy)) && (await isOn($, 'badges'))
    const isBye = await read($, goodbye)
    const guessed = await read($, guessNow)
    const isGuessing = isRunning && run.state === 'working' && guessed === '' && run.now - run.startedAt < GUESS_WINDOW_MS && (await isOn($, 'guess'))
    const reached = await read($, levelUp)
    const isLevel = reached.level > 0 && !isHundred && (await isOn($, 'badges'))

    if (!hasPet && timer.phase === 'off' && !isRunning && !isHundred && !isLevel && !isBye) {
      return next(e)
    }
    const { Box, Text, Svg, Button } = $.ui.resolve(e)
    const feeling = await read($, mood)
    const pal = await read($, friend)
    // petting cheers it up for a moment, whatever else is going on
    const now: Mood = pal.isPetted ? 'happy' : feeling
    const clockText = timer.phase === 'off' ? '' : `${timer.phase === 'work' ? 'Focus' : 'Break'}: ${timer.left} min left`

    // about eight pixels to a cell; the card never gets too narrow to read or wider than it needs
    const width = Math.max(420, Math.min(560, Math.floor((e.props.bodyColumns ?? 70) * 8)))
    const view = viewOf(run, await read($, cards))
    const line = lineOf(view)
    const isPinned = await read($, pinned)
    const isFinish = isBig(run)
    const isMoving = await isOn($, 'banners')
    // a step finished in the last moment lets the ring sweep up to its new place
    const motion = isMoving && run.state === 'working' ? { seconds: (run.now - run.startedAt) / 1000, fromShare: run.now - run.stepAt < 900 && view.done > 0 ? (view.done - 1) / view.total : null } : undefined
    const card = isFinish ? finishSvg(run, width, await isOn($, 'fireworks'), isMoving) : cardSvg(view, width, motion)
    const isOpen = isPinned || isFinish
    const kind = await read($, creature)
    const ring = ringSvg(view.share, motion)
    const strip = barSvgOf(view.parts, width, motion)
    const said = `${line.main}, ${line.side}`

    const isAnimated = await isOn($, 'banners')
    const words = pal.isPetted ? `${pal.name} loves that` : saysOf(pal.name, now)
    const drawn = petSvg(now, isAnimated, kind, pal.hat, pal.isPetted)
    // it takes a walk while Claude works, unless it was just petted or walking is off
    const stroll = hasPet && isAnimated && now === 'watching' && (await isOn($, 'walk')) ? walkSvg(drawn, width) : null

    return (
      <Box flexDirection="column">
        {await next(e)}
        {isHundred && (
          <Box key="century" flexDirection="column" gap="sm">
            <Svg source={trophySvg(width, isMoving).source} alt="100 tasks finished" width={width} height={trophySvg(width, isMoving).height} isInteractive={isMoving} />
            <Box>
              <Button key="century-close" label="Close the card" onPress={() => update($, trophy, () => false)} />
            </Box>
          </Box>
        )}
        {isBye && (
          <Box key="goodbye" flexDirection="column" gap="sm">
            {await byeCard($, width, isMoving, Svg)}
            <Box>
              <Button key="goodbye-close" label="Close" onPress={() => update($, goodbye, () => false)} />
            </Box>
          </Box>
        )}
        {isLevel && (
          <Box key="level-up">
            <Svg source={levelUpSvg(reached.level, reached.title, width, isMoving).source} alt={`Level up: level ${reached.level}, ${reached.title}`} width={width} height={levelUpSvg(reached.level, reached.title, width, isMoving).height} isInteractive={isMoving} />
          </Box>
        )}
        {isRunning && (
          <Box key="progress" flexDirection="column">
            {/* the card sits above the strip, so the strip stays under the pointer when it opens */}
            <Box display={isOpen ? 'flex' : 'none'} {...(isOpen ? {} : { hover: { display: 'flex' as const } })}>
              <Svg source={card.source} alt={said} width={card.width} height={card.height} isInteractive={isFinish} />
            </Box>
            <Box gap="sm" alignItems="center">
              <Svg source={ring.source} alt={`${view.done} of ${view.total} steps`} width={ring.width} height={ring.height} />
              <Button key="progress-pin" label={isPinned ? 'Close the progress card' : 'Keep the progress card open'} plain onPress={() => update($, pinned, x => !x)}>
                <Text weight="semibold">{line.main}</Text>
                <Text dimColor>{`   ${line.side}`}</Text>
              </Button>
            </Box>
            <Svg source={strip.source} alt="Timeline of this task" width={strip.width} height={strip.height} />
            {isGuessing && (
              <Box gap="xs" alignItems="center" flexWrap="wrap">
                <Text dimColor>How long will this take?</Text>
                {BUCKETS.map(b => (
                  <Button key={`guess-${b.id}`} label={b.label} onPress={() => update($, guessNow, () => b.id)} />
                ))}
              </Box>
            )}
            {guessed !== '' && run.state === 'working' && <Text dimColor>{`You guessed: ${BUCKETS.find(b => b.id === guessed)?.label.toLowerCase()}`}</Text>}
          </Box>
        )}
        {stroll !== null && <Svg source={stroll.source} alt={words} width={stroll.width} height={stroll.height} isInteractive />}
        <Box gap="sm" alignItems="center">
          {hasPet && stroll === null && <Svg source={drawn} alt={words} width={66} height={52} isInteractive />}
          {hasPet && <Text dimColor>{words}</Text>}
          {hasPet && <Button key="band-pet" label={`Pet ${pal.name}`} onPress={() => petCreature($)} />}
          {clockText !== '' && <Text weight="semibold">{clockText}</Text>}
          <Button key="band-go" label="All tools" onPress={() => openGo($)} />
        </Box>
      </Box>
    )
  })

  on('command.run', { command: 'games' }, async $ => {
    await openGames($)

    return { text: 'Games opened. Click the Snake board, then use the arrow keys.' }
  })

  on('command.run', { command: 'spin' }, async ($, e) => {
    const won = await spin($, e.args)
    await openGames($, 'wheel')

    return { text: `The wheel says: ${won}` }
  })

  on('command.run', { command: 'flip' }, async $ => {
    const r = await throwDice($, 'coin')
    await openGames($, 'dice')

    return { text: `${rollText(r)}.` }
  })

  on('command.run', { command: 'roll' }, async ($, e) => {
    const asked = diceOf(e.args)

    if (asked === null) {
      return { text: 'Roll one to ten dice of 2 to 100 sides: /roll, /roll 2d6, /roll d20.' }
    }
    const r = await throwDice($, 'dice', asked.count, asked.sides)
    await openGames($, 'dice')

    return { text: `${rollText(r)}.` }
  })

  // Snake posts its score when a game ends; the best one is kept
  on('ui.message', async ($, e, next) => {
    const data = (e as unknown as { data?: { score?: unknown; game?: unknown; secret?: unknown } }).data
    const board = (e as unknown as { element?: string }).element
    const score = typeof data?.score === 'number' && Number.isFinite(data.score) ? Math.max(0, Math.floor(data.score)) : null

    if (board !== 'snake' && board !== 'tiles' && board !== 'shooter') {
      return next(e)
    }

    if (data?.secret === true && !(await read($, secretFound))) {
      await update($, secretFound, () => true)
      await $.store.set('secret', true).catch(() => undefined)
      $.ui.toast('You found the secret: the rainbow pixel creature and the rainbow halo. Type /creature to try them.')
    }

    if (score === null) {
      return next(e)
    }

    if (board === 'snake' && score > (await read($, snakeBest))) {
      await update($, snakeBest, () => score)
      await $.store.set('snakeBest', score).catch(() => undefined)
    }

    if (board === 'tiles' || board === 'shooter') {
      const key = board === 'tiles' ? 'tiles' : 'shooter'
      const was = await read($, bests)

      if (score > was[key]) {
        const next_ = { ...was, [key]: score }
        await update($, bests, () => next_)
        await $.store.set('bests', next_).catch(() => undefined)
      }
    }

    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: GAMES_PANE }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Text, Button } = ui
    const desktop = e.surface === 'desktop' ? (ui as ElementTable<'desktop'>) : undefined
    const Client = (ui as unknown as { Client?: ElementTable<'desktop'>['Client'] }).Client
    const shown = await read($, gamesTab)
    const now = await $.clock.now()
    const isAnimated = await isOn($, 'banners')
    const tabs = [
      ['snake', 'Snake'],
      ['2048', '2048'],
      ['shooter', 'Shooter'],
      ['farm', 'Farm'],
      ['wheel', 'Wheel'],
      ['dice', 'Coin and dice'],
      ['guess', 'Guess'],
    ] as const
    let body: unknown = null

    if (shown === 'snake') {
      body =
        Client === undefined ? (
          <Text dimColor>Snake plays in the desktop app and the terminal.</Text>
        ) : (
          <Client key="snake" module="./snake.tsx" props={{ best: await read($, snakeBest) }} width={36} height={14} />
        )
    } else if (shown === '2048') {
      body =
        Client === undefined ? (
          <Text dimColor>2048 plays in the desktop app and the terminal.</Text>
        ) : (
          <Client key="tiles" module="./tiles.tsx" props={{ best: (await read($, bests)).tiles }} width={28} height={18} />
        )
    } else if (shown === 'shooter') {
      body =
        Client === undefined ? (
          <Text dimColor>The shooter plays in the desktop app and the terminal.</Text>
        ) : (
          <Client key="shooter" module="./shooter.tsx" props={{ best: (await read($, bests)).shooter, labels: await read($, fails) }} width={40} height={16} />
        )
    } else if (shown === 'farm') {
      const f = await read($, farm)
      const picture = farmSvg(f, isAnimated)
      const ripe = f.plots.filter(v => v >= RIPE).length
      const price = plotPrice(f.plots.length)

      body = (
        <Box flexDirection="column" gap="sm">
          {desktop?.Svg !== undefined ? (
            <desktop.Svg source={picture.source} alt={`Farm: ${f.plots.length} plots, ${ripe} ripe, ${f.coins} coins`} width={picture.width} height={picture.height} isInteractive={isAnimated} />
          ) : (
            <Text>{`Farm: ${f.plots.length} plots, ${ripe} ripe, ${f.coins} coins`}</Text>
          )}
          <Box gap="sm" flexWrap="wrap">
            {ripe > 0 && <Button key="farm-harvest" label={`Harvest ${ripe}`} variant="primary" onPress={() => harvestFarm($)} />}
            {f.plots.length < FARM_MAX && <Button key="farm-buy" label={`Buy a plot: ${price} coins`} onPress={() => buyFarmPlot($)} />}
          </Box>
        </Box>
      )
    } else if (shown === 'wheel') {
      const w = await read($, wheel)
      const picture = w.picked < 0 ? null : wheelSvg(w.choices, w.picked, isAnimated && now - w.at < FRESH_GAME_MS)
      const won = w.choices[w.picked] ?? ''

      body = (
        <Box flexDirection="column" gap="sm">
          {picture !== null && desktop?.Svg !== undefined && <desktop.Svg source={picture.source} alt={`The wheel stopped on ${won}`} width={picture.width} height={picture.height} isInteractive={isAnimated} />}
          {picture === null && <Text dimColor>Spin to pick from your open to-dos, or type /spin tests, docs, dark mode.</Text>}
          {picture !== null && desktop?.Svg === undefined && <Text weight="bold">{`The wheel says: ${won}`}</Text>}
          <Box gap="sm" flexWrap="wrap">
            <Button key="wheel-spin" label={picture === null ? 'Spin' : 'Spin again'} variant="primary" onPress={() => spin($, w.picked < 0 ? '' : w.choices.join(','))} />
            {won !== '' && <Button key="wheel-use" label="Work on this" onPress={() => fill($, `Let's work on this next: ${won}`)} />}
          </Box>
        </Box>
      )
    } else if (shown === 'dice') {
      const r = await read($, roll)
      const picture = r.faces.length === 0 ? null : rollSvg(r, isAnimated && now - r.at < FRESH_GAME_MS)

      body = (
        <Box flexDirection="column" gap="sm">
          {picture !== null && desktop?.Svg !== undefined && <desktop.Svg source={picture.source} alt={rollText(r)} width={picture.width} height={picture.height} isInteractive={isAnimated} />}
          {picture === null && <Text dimColor>Flip a coin or roll dice. /roll 2d6 and /roll d20 work too.</Text>}
          {picture !== null && desktop?.Svg === undefined && <Text weight="bold">{rollText(r)}</Text>}
          <Box gap="sm" flexWrap="wrap">
            <Button key="dice-flip" label="Flip a coin" onPress={() => throwDice($, 'coin')} />
            <Button key="dice-1d6" label="Roll a die" onPress={() => throwDice($, 'dice', 1, 6)} />
            <Button key="dice-2d6" label="Roll two dice" onPress={() => throwDice($, 'dice', 2, 6)} />
            <Button key="dice-d20" label="Roll a d20" onPress={() => throwDice($, 'dice', 1, 20)} />
          </Box>
        </Box>
      )
    } else {
      const s = await read($, guessScore)

      body = (
        <Box flexDirection="column" gap="xs">
          <Text>For the first 20 seconds of each task, the progress strip asks how long it will take.</Text>
          <Text weight="bold">{`${s.points} points · ${s.right} right of ${s.played} · streak ${s.streak}, best ${s.best}`}</Text>
          {!(await isOn($, 'guess')) && <Text dimColor>Guessing is switched off. Turn it on in /mmsettings, under Studio.</Text>}
        </Box>
      )
    }

    return (
      <Box flexDirection="column" padding="sm" gap="sm">
        <Box gap="xs" flexWrap="wrap">
          {tabs.map(([id, label]) => (
            <Button key={`games-tab-${id}`} label={label} {...(id === shown ? { variant: 'primary' as const } : {})} onPress={() => update($, gamesTab, () => id)} />
          ))}
        </Box>
        {body as never}
      </Box>
    )
  })

  on('command.run', { command: 'present' }, async $ => {
    const text = await read($, lastLong)

    if (text === '') {
      return { text: 'No long reply in this chat yet. Long replies get a Present button too.' }
    }
    await present($, text)

    return { text: 'Presenting the latest long reply.' }
  })

  on('command.run', { command: 'starred' }, async $ => {
    await openStarred($)
    const n = (await read($, starred)).length

    return { text: n === 0 ? 'No starred replies yet. Long replies have a Star button.' : `${n} starred ${n === 1 ? 'reply' : 'replies'}.` }
  })

  on('ui.render', { component: 'Pane', requestId: PRESENT_PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const p = await read($, presenting)
    const part = p.sections[p.at]

    if (part === undefined) {
      return <Text dimColor>Nothing to present. Press Present on a long reply, or type /present.</Text>
    }
    const isCode = (line: string) => /^\s{4}|^\s*```/.test(line)

    return (
      <Box flexDirection="column" padding="md" gap="md">
        <Text dimColor>{`${p.title} · section ${p.at + 1} of ${p.sections.length}`}</Text>
        {part.title !== '' && (
          <Text size="title" weight="bold">
            {part.title}
          </Text>
        )}
        <Box flexDirection="column" gap="sm">
          {part.body
            .split('\n')
            .filter(line => line.trim() !== '' && !/^\s*```/.test(line))
            .slice(0, 60)
            .map(line => (isCode(line) ? <Text mono>{line}</Text> : <Text size="heading">{line.replace(/\*\*([^*]+)\*\*/g, '$1').replace(/^#+\s*/, '')}</Text>))}
        </Box>
        <Box gap="sm">
          <Button key="present-back" label="Back" onPress={() => update($, presenting, x => ({ ...x, at: Math.max(0, x.at - 1) }))} />
          <Button key="present-next" label="Next" variant="primary" onPress={() => update($, presenting, x => ({ ...x, at: Math.min(x.sections.length - 1, x.at + 1) }))} />
        </Box>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: STARRED_PANE }, async ($, e) => {
    const { Box, Text, Button } = $.ui.resolve(e)
    const list = [...(await read($, starred))].reverse()
    const now = await $.clock.now()

    return (
      <Box flexDirection="column" padding="sm" gap="sm">
        {list.length === 0 && <Text dimColor>Long replies have a Star button. Starred ones are kept here, on this computer.</Text>}
        {list.map(s => (
          <Box flexDirection="column" gap="xs">
            <Text weight="bold">{`★ ${s.title}`}</Text>
            <Text dimColor>{`${ageOf(s.at, now)} · ${wordCount(s.text)} words`}</Text>
            <Box gap="xs">
              <Button key={`starred-read-${s.key}`} label="Present" onPress={() => present($, s.text)} />
              <Button key={`starred-remove-${s.key}`} label="Remove" onPress={() => toggleStar($, s.key, s.text)} />
            </Box>
          </Box>
        ))}
      </Box>
    )
  })

  on('command.run', { command: 'goodbye' }, async $ => {
    await loadTally($)
    await update($, goodbye, () => true)
    const day = rolled((await read($, tally)).quests, dayNumber(await $.clock.now()))

    return { text: day.dayTasks === 0 ? 'See you next time.' : `${day.dayTasks} ${day.dayTasks === 1 ? 'task' : 'tasks'} today. See you tomorrow.` }
  })

  on('command.run', { command: 'trophies' }, async ($, e) => {
    const words = e.args.trim()

    if (/^ranks?\b/i.test(words)) {
      return { text: await renameRank($, words.replace(/^ranks?\s*/i, '')) }
    }
    await openTrophies($)
    const { tasks, saved } = await read($, tally)

    return { text: `${titleOf(levelOf(xpOf(tasks, saved)), await read($, ranks))}, level ${levelOf(xpOf(tasks, saved))}, ${badgesOf(tasks, saved).filter(b => b.isEarned).length} badges. Opened your trophies.` }
  })

  on('ui.render', { component: 'Pane', requestId: TROPHY_PANE }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Text, Button } = ui
    const Svg = e.surface === 'desktop' ? (ui as ElementTable<'desktop'>).Svg : undefined
    const kept = await read($, tally)
    const today = dayNumber(await $.clock.now())
    const { tasks, saved } = kept
    const quests = rolled(kept.quests, today)
    const shown = await read($, trophyTab)
    const isMoving = await isOn($, 'banners')
    const badges = badgesOf(tasks, saved)
    const pal = await read($, friend)
    const level = levelOf(xpOf(tasks, saved))
    const hat = HATS.find(item => item.id === pal.hat)?.name ?? 'No hat'
    const week = challengeOf(quests)
    const year = await read($, stats)
    const slide = await read($, yearSlide)
    const placed = await read($, shelf)
    const named = await read($, ranks)
    const month = new Date(await $.clock.now()).getMonth() + 1
    const onShelf = placed.map(id => badges.find(b => b.id === id && b.isEarned)).filter((b): b is (typeof badges)[number] => b !== undefined)
    const top = busiestHour(year)
    const fav = favouriteDay(year)
    const picture =
      shown === 'stats'
        ? statsSvg(year, isMoving, month)
        : shown === 'year'
          ? yearSvg(year, slide, isMoving)
          : shown === 'quests'
        ? questsSvg(quests, today, isMoving)
        : shown === 'records'
          ? recordsSvg(quests, saved, isMoving)
          : shown === 'badges'
            ? wallSvg(tasks, saved, today, isMoving)
            : profileSvg({ tasks, today, saved, name: pal.name, hat, pet: petSvg('happy', isMoving, await read($, creature), pal.hat, false), shelf: onShelf, ranks: named }, isMoving)
    // the same facts in words, for screen readers and where drawings cannot show
    const said =
      shown === 'stats'
        ? `This year: ${year.tasks} tasks. Busiest hour ${top === null ? 'not known yet' : hourName(top)}. Words: ${thousands(year.wordsYou)} by you, ${thousands(year.wordsClaude)} by Claude.`
        : shown === 'year'
          ? [`${year.tasks} tasks this year`, `longest streak ${year.bestRun} days${year.bestRun > 0 ? `, ${dateOf(year.bestFrom)} to ${dateOf(year.bestTo)}` : ''}`, `busiest hour ${top === null ? 'not known yet' : hourName(top)}`, `favourite day ${fav === null ? 'not known yet' : WEEKDAYS[fav]}`, `${thousands(year.wordsYou + year.wordsClaude)} words written`][((slide % SLIDES) + SLIDES) % SLIDES]!
          : shown === 'quests'
        ? `Today: ${DAILY.map(d => `${d.label}, ${quests[d.id] ? 'done' : 'not yet'}`).join('; ')}. This week: ${week.label}, ${week.done} of ${week.goal}.`
        : shown === 'records'
          ? `Most tasks in a day ${quests.bestDay}, longest task ${spanOf(quests.longestMs)}, most files ${quests.mostFiles}, longest streak ${saved.best}.`
          : shown === 'badges'
            ? `Earned: ${badges.filter(b => b.isEarned).map(b => b.name).join(', ') || 'nothing yet'}.`
            : `${titleOf(level, named)}, level ${level}, ${xpOf(tasks, saved)} XP, ${tasks} tasks, ${runNow(saved, today)} days in a row.`
    const hundred = shown === 'badges' && tasks >= 100 ? trophySvg(picture.width, isMoving) : null

    return (
      <Box flexDirection="column" padding="sm" gap="sm">
        <Box gap="xs" flexWrap="wrap">
          {TROPHY_TABS.map(([id, label]) => (
            <Button key={`trophy-tab-${id}`} label={label} {...(id === shown ? { variant: 'primary' as const } : {})} onPress={() => update($, trophyTab, () => id)} />
          ))}
        </Box>
        {Svg !== undefined && hundred !== null && <Svg source={hundred.source} alt="100 tasks finished" width={hundred.width} height={hundred.height} isInteractive={isMoving} />}
        {Svg !== undefined ? <Svg source={picture.source} alt={said} width={picture.width} height={picture.height} isInteractive={isMoving} /> : <Text>{said}</Text>}
        {shown === 'year' && (
          <Box gap="sm">
            <Button key="year-back" label="Back" onPress={() => update($, yearSlide, n => (n + SLIDES - 1) % SLIDES)} />
            <Button key="year-next" label="Next" variant="primary" onPress={() => update($, yearSlide, n => (n + 1) % SLIDES)} />
          </Box>
        )}
        {shown === 'badges' && (
          <Box flexDirection="column" gap="xs">
            <Text weight="bold">{`Trophy shelf: ${placed.length} of 5 on your profile card`}</Text>
            {badges.filter(b => b.isEarned).length === 0 && <Text dimColor>Earn a badge to put it on the shelf.</Text>}
            {badges
              .filter(b => b.isEarned)
              .map(b => {
                const at = placed.indexOf(b.id)

                return (
                  <Box gap="xs" alignItems="center" flexWrap="wrap">
                    <Text>{at >= 0 ? `${at + 1}. ${b.name}` : b.name}</Text>
                    {at < 0 && placed.length < 5 && <Button key={`shelf-put-${b.id}`} label="Put on shelf" onPress={() => setShelf($, b.id, 'put')} />}
                    {at > 0 && <Button key={`shelf-left-${b.id}`} label="Move left" onPress={() => setShelf($, b.id, 'left')} />}
                    {at >= 0 && at < placed.length - 1 && <Button key={`shelf-right-${b.id}`} label="Move right" onPress={() => setShelf($, b.id, 'right')} />}
                    {at >= 0 && <Button key={`shelf-off-${b.id}`} label="Take off" onPress={() => setShelf($, b.id, 'off')} />}
                  </Box>
                )
              })}
          </Box>
        )}
        <Text dimColor>XP: 10 a finished task, 5 more when its tests pass, 15 a quest, 100 for the weekly challenge.</Text>
      </Box>
    )
  })

  on('command.run', { command: 'creature' }, async ($, e) => {
    const typed = e.args.trim()
    const wanted = typed.toLowerCase()

    if (wanted === 'pet') {
      await petCreature($)

      return { text: `${(await read($, friend)).name} loves that.` }
    }

    if (wanted === 'name' || wanted.startsWith('name ')) {
      const given = typed.slice(4).trim()

      return { text: given === '' ? 'Type the new name after it: /creature name Biscuit' : `Hello, ${await renameCreature($, given)}.` }
    }

    if (wanted === '') {
      await $.ui.open({ id: CREATURE_PANE, title: 'Creature' })

      return { text: 'Pick your creature in the panel.' }
    }
    const isFound = await read($, secretFound)
    const found = CREATURES.filter(c => c.isSecret !== true || isFound).find(c => c.id === wanted)

    if (found === undefined) {
      return { text: `Choose one of: ${CREATURES.filter(c => c.isSecret !== true || isFound).map(c => c.id).join(', ')}.` }
    }
    await pickCreature($, found.id)

    return { text: `${found.name} it is.` }
  })

  on('ui.render', { component: 'Pane', requestId: CREATURE_PANE }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Text, Button, Input } = ui
    const Svg = e.surface === 'desktop' ? (ui as ElementTable<'desktop'>).Svg : undefined
    const chosen = await read($, creature)
    const pal = await read($, friend)
    const isMoving = await isOn($, 'banners')
    const isFound = await read($, secretFound)

    return (
      <Box flexDirection="column" padding="sm" gap="sm">
        <Text size="title" weight="bold">{pal.name}</Text>
        {Svg !== undefined && <Svg source={petSvg('happy', isMoving, chosen, pal.hat, pal.isPetted)} alt={`${pal.name} the creature`} width={198} height={156} isInteractive />}
        <Box gap="sm" alignItems="center">
          <Button key="creature-pet" label={`Pet ${pal.name}`} variant="primary" onPress={() => petCreature($)} />
          <Text dimColor>{`${pal.tasks} finished ${pal.tasks === 1 ? 'task' : 'tasks'}`}</Text>
        </Box>
        <Input key="creature-name" label="Name" placeholder="New name, then Enter" value="" onSubmit={(v: string) => (v.trim() === '' ? undefined : renameCreature($, v))} />
        <Text weight="bold">Hats</Text>
        <Box gap="xs" flexWrap="wrap">
          {HATS.filter(item => item.at >= 0 || isFound).map(item => (
            <Button
              key={`hat-${item.id}`}
              label={isUnlocked(item.id, pal.tasks, isFound) ? item.name : `${item.name} (at ${item.at})`}
              {...(item.id === pal.hat ? { variant: 'primary' as const } : {})}
              onPress={() => wear($, item.id)}
            />
          ))}
        </Box>
        <Text weight="bold">Creatures</Text>
        {CREATURES.filter(c => c.isSecret !== true || isFound).map(c => (
          <Box gap="md" alignItems="center">
            {Svg !== undefined && <Svg source={petSvg('happy', isMoving, c.id)} alt={c.name} width={99} height={78} isInteractive />}
            <Button key={`creature-${c.id}`} label={c.id === chosen ? `${c.name} (yours)` : c.name} {...(c.id === chosen ? { variant: 'primary' as const } : {})} onPress={() => pickCreature($, c.id)} />
          </Box>
        ))}
        <Text dimColor>The one you pick sits above the message box, and walks while Claude works.</Text>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: CHART_PANE }, async ($, e) => {
    const ui = $.ui.resolve(e)
    const { Box, Text } = ui
    const c = await read($, chart)
    const Svg = e.surface === 'desktop' ? (ui as ElementTable<'desktop'>).Svg : undefined

    if (c.values.length === 0) {
      return (
        <Box padding="sm">
          <Text dimColor>No chart yet. Ask Claude to show one.</Text>
        </Box>
      )
    }
    const picture = chartSvg(c)
    const words = c.labels.map((l, i) => `${l} ${c.values[i]}`).join(', ')

    return (
      <Box flexDirection="column" padding="sm">
        {Svg !== undefined ? <Svg source={picture.source} alt={`${c.title}: ${words}`} width={picture.width} height={picture.height} /> : <Text>{`${c.title}: ${words}`}</Text>}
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
    } else if (active === 'failing') {
      const list = await read($, failing)

      body = (
        <Box flexDirection="column" gap="sm">
          {list.length === 0 && <Text dimColor>When a test run fails, each failing test is listed here.</Text>}
          {list.length > 0 && <Text weight="bold">{`${list.filter(x => x.isFixed).length} of ${list.length} fixed`}</Text>}
          {list.map((x, i) => (
            <Box justifyContent="space-between" gap="sm">
              <Text color={x.isFixed ? 'success' : 'error'}>{`${x.isFixed ? '✓' : '✗'} ${x.name}`}</Text>
              {!x.isFixed && <Button key={`fix-${i}`} label="Fix this one" onPress={() => fill($, `Fix this failing test and run it again: ${x.name}`)} />}
            </Box>
          ))}
        </Box>
      )
    } else if (active === 'city') {
      const built = await read($, city)
      const picture = citySvg(built, await isOn($, 'banners'))
      const ui = $.ui.resolve(e)
      const Svg = e.surface === 'desktop' ? (ui as ElementTable<'desktop'>).Svg : undefined
      const words = `${built.length} building${built.length === 1 ? '' : 's'}: ${built.filter(b => b.state === 'flag').length} with passing tests, ${built.filter(b => b.state === 'fire').length} on fire`

      body = (
        <Box flexDirection="column" gap="sm">
          {Svg !== undefined && <Svg source={picture.source} alt={words} width={picture.width} height={picture.height} isInteractive />}
          <Text>{words}</Text>
          <Text dimColor>Each task that edits files adds a building. Passing tests raise a flag; failing ones start a fire.</Text>
        </Box>
      )
    } else if (active === 'focus') {
      const timer = await read($, focus)

      body = (
        <Box flexDirection="column" alignItems="flex-start" gap="sm">
          <Text size="heading" weight="bold">
            {timer.phase === 'off' ? 'Ready' : `${timer.phase === 'work' ? 'Focus' : 'Break'}: ${timer.left} min`}
          </Text>
          <Box gap="sm">
            <Button key="focus-25" variant="primary" label="Focus 25 min" onPress={() => startFocus($, 25)} />
            <Button key="focus-50" label="Focus 50 min" onPress={() => startFocus($, 50)} />
            {timer.phase !== 'off' && <Button key="focus-stop" label="Stop" onPress={() => stopFocus($)} />}
          </Box>
          <Text dimColor>A break is offered when the time is up. The timer ends when this chat closes.</Text>
        </Box>
      )
    } else if (active === 'links' || active === 'commands') {
      const list = [...(active === 'links' ? await read($, links) : await read($, runs))].reverse()

      body = (
        <Box flexDirection="column" alignItems="flex-start" gap="sm">
          {list.length === 0 && <Text dimColor>{active === 'links' ? "Links from Claude's replies collect here." : 'Commands that worked collect here.'}</Text>}
          {list.map((x, i) => (
            <Button key={`kept-${i}`} label={x} onPress={() => fill($, active === 'links' ? x : `Run \`${x}\` and tell me the result.`)} />
          ))}
        </Box>
      )
    } else if (active === 'todo') {
      const list = await read($, todos)

      body = (
        <Box flexDirection="column" gap="sm">
          <Text dimColor>Add with /mytodo followed by the item, or ask Claude to note something. Claude can read this list.</Text>
          {list.map(t => (
            <Box justifyContent="space-between" gap="sm">
              <Text dimColor={t.isDone}>{`${t.isDone ? '✓' : '○'} ${t.text}`}</Text>
              <Box gap="sm">
                <Button key={`tick-${t.id}`} label={t.isDone ? 'Reopen' : 'Done'} onPress={async () => saveTodos($, (await read($, todos)).map(x => (x.id === t.id ? { ...x, isDone: !x.isDone } : x)))} />
                <Button key={`remove-${t.id}`} dimColor label="Remove" onPress={async () => saveTodos($, (await read($, todos)).filter(x => x.id !== t.id))} />
              </Box>
            </Box>
          ))}
        </Box>
      )
    } else if (active === 'garden') {
      const count = await read($, flowers)
      const picture = gardenSvg(count, await isOn($, 'banners'))
      const ui = $.ui.resolve(e)
      const Svg = e.surface === 'desktop' ? (ui as ElementTable<'desktop'>).Svg : undefined
      const words = `${count} finished task${count === 1 ? '' : 's'} in this project`

      body = (
        <Box flexDirection="column" gap="sm">
          {Svg !== undefined && <Svg source={picture.source} alt={`A garden: ${words}`} width={picture.width} height={picture.height} isInteractive />}
          <Text>{words}</Text>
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

    const feature = ({ failing: 'checklist', city: 'city', garden: 'garden', todo: 'todos', links: 'collect', commands: 'collect', briefing: 'briefing' } as Record<string, string>)[active]

    if (feature !== undefined && !(await isOn($, feature))) {
      body = <Text dimColor>This is switched off. Turn it back on in /mmsettings, under Studio.</Text>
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

  on('command.run', { command: 'chart' }, async $ => {
    await $.ui.open({ id: CHART_PANE, title: 'Chart' })

    return { text: 'Chart opened.' }
  })

  on('command.run', { command: 'pomodoro' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()

    if (arg === 'stop') {
      await stopFocus($)

      return { text: 'Focus timer stopped.' }
    }
    const minutes = Math.round(Number(arg === '' ? 25 : arg))

    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 180) {
      return { text: 'Usage: /pomodoro [1-180 minutes] or /pomodoro stop' }
    }
    await startFocus($, minutes)

    return { text: `Focus for ${minutes} minutes. A break follows.` }
  })

  on('command.run', { command: 'failing' }, async $ => {
    await openTab($, 'failing')

    return { text: 'Failing tests opened.' }
  })

  on('command.run', { command: 'city' }, async $ => {
    await openTab($, 'city')

    return { text: 'City opened.' }
  })

  on('command.run', { command: 'mytodo' }, async ($, e) => {
    const text = e.args.trim()

    if (text === '') {
      await openTab($, 'todo')

      return { text: 'Your to-do list is open.' }
    }
    await saveTodos($, addTodoItem(await read($, todos), text))

    return { text: 'Added to your to-do list.' }
  })

  on('command.run', { command: 'links' }, async $ => {
    await openTab($, 'links')

    return { text: 'Links opened.' }
  })

  on('command.run', { command: 'ran' }, async $ => {
    await openTab($, 'commands')

    return { text: 'Commands opened.' }
  })

  on('command.run', { command: 'garden' }, async $ => {
    await openTab($, 'garden')

    return { text: 'Garden opened.' }
  })

  on('command.run', { command: 'breaks' }, async $ => {
    await toggle($, 'breaks')

    return { text: (await isOn($, 'breaks')) ? 'A stretch reminder every 45 minutes, while this chat is open.' : 'Stretch reminder off.' }
  })

  on('command.run', { command: 'go' }, async $ => {
    const count = await openGo($)

    return { text: `Launcher opened with ${count} tool${count === 1 ? '' : 's'}.` }
  })

  on('ui.render', { component: 'Pane', requestId: GO_PANE }, async ($, e) => {
    const { Box, Text, Button, Input, Svg } = $.ui.resolve(e) as ElementTable<'desktop'>
    const query = await read($, goQuery)
    const here = available(await read($, goNames))
    const found = matching(here, query)
    const top = query === '' ? mostUsed(here, await read($, goUses)) : []
    const isMoving = await isOn($, 'banners')
    const row = (x: Entry, prefix: string, hotkey?: string) => (
      <Button key={`${prefix}-${x.id}`} label={x.label} {...(hotkey === undefined ? {} : { hotkey })} onPress={() => launch($, x)}>
        {hotkey !== undefined && <Text dimColor>{`${hotkey} · `}</Text>}
        {x.label}
      </Button>
    )
    const head = (title: string) => {
      const bar = barSvg(colorOf(title))

      return (
        <Box gap="sm" alignItems="center">
          {Svg !== undefined && <Svg source={bar.source} alt="" width={bar.width} height={bar.height} />}
          <Text weight="bold">{title}</Text>
        </Box>
      )
    }
    const banner = bannerSvg('Go', `${here.length} tool${here.length === 1 ? '' : 's'} · type, then press Enter`, { isMoving })

    return (
      <Box flexDirection="column" padding="sm" gap="md">
        {Svg !== undefined && <Svg source={banner.source} alt={`Go: ${here.length} tools`} width={banner.width} height={banner.height} isInteractive={isMoving} />}
        <Input
          key="go-search"
          placeholder="What do you want to do?"
          value={query}
          autoFocus
          onInput={(v: string) => update($, goQuery, () => v)}
          onSubmit={async (v: string) => {
            // Enter runs the first match
            const first = matching(available(await read($, goNames)), v)[0]

            if (first !== undefined && v.trim() !== '') {
              await launch($, first)
            }
          }}
        />
        {top.length > 0 && (
          <Box flexDirection="column" gap="sm">
            {head('Most used')}
            <Box gap="sm" flexWrap="wrap">
              {top.map((x, i) => row(x, 'top', String(i + 1)))}
            </Box>
          </Box>
        )}
        {found.length === 0 && <Text dimColor>{here.length === 0 ? 'No tools are switched on.' : 'Nothing matches that.'}</Text>}
        {groupsOf(found).map(([group, entries]) => (
          <Box flexDirection="column" gap="sm">
            {head(group)}
            <Box gap="sm" flexWrap="wrap">
              {entries.map(x => row(x, 'go'))}
            </Box>
          </Box>
        ))}
      </Box>
    )
  })

  on('command.run', { command: 'whatsnew' }, async ($, e) => {
    const { folder, rest } = splitArgs(e.args)
    const found = await loadNews($, rest, folder)
    await $.ui.open({ id: NEWS_PANE, title: "What's new" })

    return { text: found.problem === '' ? `What's new: ${found.scope}.` : found.problem }
  })

  on('ui.render', { component: 'Pane', requestId: NEWS_PANE }, async ($, e) => {
    const { Box, Text, Button, Input, Svg } = $.ui.resolve(e) as ElementTable<'desktop'>
    const found = await read($, news)
    const others = (await read($, projects)).filter(p => p !== found.folder)
    const groups = groupNews(found.subjects)
    const subtitle = found.problem === '' ? found.scope : 'No history to show'
    const stats =
      found.problem === ''
        ? (['New', 'Fixed', 'Changed'] as const).map(g => ({
            n: groups.find(([name]) => name === g)?.[1].length ?? 0,
            label: g.toLowerCase(),
            color: STAT_COLORS[g] ?? '#ffffff',
          }))
        : []
    const isMoving = await isOn($, 'banners')
    const banner = bannerSvg("What's new", subtitle, { stats, bars: found.days, isMoving })
    const isPicked = (range: string) => (found.asked === range ? { variant: 'primary' as const } : {})

    return (
      <Box flexDirection="column" padding="sm" gap="md">
        {Svg !== undefined ? (
          <Svg source={banner.source} alt={`What's new: ${subtitle}`} width={banner.width} height={banner.height} isInteractive={isMoving} />
        ) : (
          <Text weight="bold">{subtitle}</Text>
        )}
        <Box gap="sm" flexWrap="wrap">
          <Button key="news-auto" label="Latest" {...isPicked('')} onPress={() => loadNews($, '', found.folder)} />
          <Button key="news-7d" label="7 days" {...isPicked('7d')} onPress={() => loadNews($, '7d', found.folder)} />
          <Button key="news-30d" label="30 days" {...isPicked('30d')} onPress={() => loadNews($, '30d', found.folder)} />
        </Box>
        {found.problem !== '' && <Text dimColor>{found.problem}</Text>}
        {found.problem === '' && groups.length === 0 && <Text dimColor>Nothing to tell yet.</Text>}
        {groups.map(([group, lines]) => (
          <Box flexDirection="column" gap="sm">
            <Box gap="sm" alignItems="center">
              {Svg !== undefined && <Svg source={barSvg(colorOf(group)).source} alt="" width={6} height={22} />}
              <Text weight="bold">{group}</Text>
            </Box>
            {lines.map(line => (
              <Text wrap="wrap">{`• ${line}`}</Text>
            ))}
          </Box>
        ))}
        {groups.length > 0 && (
          <Box gap="sm" flexWrap="wrap">
            <Button
              key="news-fill"
              variant="primary"
              label="Put in message box"
              onPress={async () => $.prompt.fill({ text: newsText((await read($, news)).subjects), mode: 'replace' })}
            />
            <Button
              key="news-ask"
              label="Ask Claude to polish it"
              onPress={async () =>
                $.prompt.fill({
                  text: `Rewrite these release notes in plain words for people who use the app. Keep them short and invent nothing.\n\n${newsText((await read($, news)).subjects)}`,
                  mode: 'replace',
                })
              }
            />
          </Box>
        )}
        <Box flexDirection="column" gap="sm">
          {others.length > 0 && <Text dimColor>Another project</Text>}
          {others.length > 0 && (
            <Box gap="sm" flexWrap="wrap">
              {others.map((path, i) => (
                <Button key={`news-project-${i}`} label={folderName(path)} onPress={() => loadNews($, '', path)} />
              ))}
            </Box>
          )}
          <Input key="news-folder" placeholder="Or type a project folder, like ~/my-app" onSubmit={(v: string) => loadNews($, '', v.trim())} />
        </Box>
      </Box>
    )
  })

  on('command.run', { command: 'whiteboard' }, async $ => {
    await $.ui.open({ id: BOARD_PANE, title: 'Whiteboard' })

    return { text: 'Whiteboard opened.' }
  })
}
