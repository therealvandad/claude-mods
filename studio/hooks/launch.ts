// Everything the /go launcher offers. An entry shows only while its command exists, so switched-off
// mods never leave dead buttons behind.

export type Entry = { id: string; label: string; command: string; args: string; group: string; words: string }

const entry = (group: string, label: string, command: string, words: string, args = ''): Entry => ({
  id: args === '' ? command : `${command}-${args.replace(/\W+/g, '-')}`,
  label,
  command,
  args,
  group,
  words,
})

export const ENTRIES: readonly Entry[] = [
  entry('Settings and look', 'All settings', 'mmsettings', 'options switches mod manager preferences'),
  entry('Settings and look', 'Mod store', 'mmstore', 'install turn on plugins browse bundles'),
  entry('Settings and look', 'Home panel', 'cockpit', 'context cost overview'),
  entry('Settings and look', 'Choose your creature', 'creature', 'pet mascot cat fox dragon robot axolotl'),
  entry('Settings and look', 'Aurora Glass', 'bar', 'theme look color', 'colors aurora'),
  entry('Settings and look', 'Midnight Pro', 'bar', 'theme look color dark', 'colors midnightpro'),
  entry('Settings and look', 'Deep Space', 'bar', 'theme look color planet stars', 'colors space'),
  entry('Settings and look', 'Neon City', 'bar', 'theme look color', 'colors neon'),
  entry('Settings and look', 'Liquid Glass', 'bar', 'theme look color bubbles', 'colors glass'),
  entry('Settings and look', 'Amber Terminal', 'bar', 'theme look color retro hacker', 'colors terminal'),
  entry('Settings and look', 'Candy Pastel', 'bar', 'theme look color light pink', 'colors candy'),
  entry('Settings and look', 'Surprise me', 'bar', 'theme look random color', 'surprise'),
  entry('Settings and look', 'Normal app colors', 'bar', 'theme look reset default off', 'colors app'),
  entry('Your work', 'Task board', 'board', 'steps kanban progress tasks'),
  entry('Your work', 'Files changed', 'changes', 'diff commit message tests'),
  entry('Your work', 'Before and after', 'compare', 'diff edit side'),
  entry('Your work', 'Failing tests', 'failing', 'test checklist errors fix'),
  entry('Your work', 'What was installed or deleted', 'changed', 'safety websites network'),
  entry('Your work', 'Today', 'today', 'summary day handoff'),
  entry('Your work', 'Briefing', 'brief', 'yesterday where left'),
  entry('Your work', "What's new", 'whatsnew', 'release notes changelog commits'),
  entry('Lists', 'To-do', 'mytodo', 'tasks list remember'),
  entry('Lists', 'Notes', 'mynotes', 'saved replies'),
  entry('Lists', 'Loose ends', 'loose', 'unverified later'),
  entry('Lists', 'Rules for Claude', 'myrules', 'instructions preferences'),
  entry('Lists', 'Links', 'links', 'urls web'),
  entry('Lists', 'Commands that worked', 'ran', 'shell history terminal'),
  entry('Lists', 'Running servers', 'servers', 'ports localhost'),
  entry('Pictures', 'Games: Snake, wheel, dice', 'games', 'play snake fun spin wheel coin dice guess bored waiting'),
  entry('Lists', 'Starred replies', 'starred', 'saved favourite bookmark answers'),
  entry('Your work', 'Present the last long reply', 'present', 'slides big text read section'),
  entry('Your work', 'Say goodbye for today', 'goodbye', 'end of day totals bye done'),
  entry('Pictures', 'Profile, quests and badges', 'trophies', 'achievements xp level streak trophy medals records card'),
  entry('Pictures', 'Whiteboard', 'whiteboard', 'diagram draw'),
  entry('Pictures', 'Chart', 'chart', 'graph numbers'),
  entry('Pictures', 'Code city', 'city', 'buildings fun'),
  entry('Pictures', 'Task garden', 'garden', 'flowers fun'),
  entry('Focus and quiet', 'Focus for 25 minutes', 'pomodoro', 'timer break concentrate', '25'),
  entry('Focus and quiet', 'Stretch reminder on or off', 'breaks', 'water break health'),
  entry('Focus and quiet', 'Quiet mode on or off', 'quietmode', 'hide calm silence'),
  entry('Focus and quiet', 'Hide or show the row', 'clean', 'declutter hide'),
]

export const MOST_USED = 5

export const matching = (entries: readonly Entry[], query: string): Entry[] => {
  const wanted = query.toLowerCase().split(/\s+/).filter(Boolean)

  return entries.filter(e => {
    const hay = `${e.label} ${e.words} ${e.command} ${e.group}`.toLowerCase()

    return wanted.every(w => hay.includes(w))
  })
}

export const available = (names: readonly string[]): Entry[] => ENTRIES.filter(e => names.includes(e.command))

export const mostUsed = (entries: readonly Entry[], uses: Record<string, number>): Entry[] =>
  entries
    .filter(e => (uses[e.id] ?? 0) > 0)
    .sort((a, b) => (uses[b.id] ?? 0) - (uses[a.id] ?? 0))
    .slice(0, MOST_USED)

export const usesOf = (raw: unknown): Record<string, number> =>
  typeof raw === 'object' && raw !== null && !Array.isArray(raw)
    ? Object.fromEntries(Object.entries(raw).filter((x): x is [string, number] => typeof x[1] === 'number'))
    : {}

export const groupsOf = (entries: readonly Entry[]): [string, Entry[]][] => {
  const groups = new Map<string, Entry[]>()

  for (const e of entries) {
    groups.set(e.group, [...(groups.get(e.group) ?? []), e])
  }

  return [...groups.entries()]
}
