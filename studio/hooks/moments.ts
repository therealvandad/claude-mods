// Small moments drawn under a tool row once: a commit stamp, a push plane, a squashed bug and +1s for
// passing tests, and the level-up card. No engine calls.

import { badgeIcon } from './badges'
import { esc, fit, INK, PANEL_WIDTH, svg, text } from './design'
import type { Picture } from './look'

export type Moment = { kind: 'commit' | 'push' | 'squash' | 'tests' | 'step' | 'created' | 'deleted' | 'crash'; at: number; note: string; n: number }

/** How long after it happens a moment still moves when its row is drawn; after that it is drawn still. */
export const FRESH_MS = 20_000
export const MOMENT_HEIGHT = 72

// a git command of its own, with any settings or options before the word
const gitDoes = (command: string, sub: string): RegExpExecArray | null =>
  new RegExp(`(?:^|&&|;|\\||\\n)\\s*(?:\\w+=(?:"[^"]*"|'[^']*'|[^\\s"'])*\\s+)*git(?:\\s+-[cC]\\s+(?:"[^"]*"|'[^']*'|[^\\s"'])+|\\s+--?[\\w-]+(?:=\\S+)?)*\\s+${sub}(?:\\s+([^&;|\\n]*))?`).exec(command)

export const isPushCommand = (command: string): boolean => gitDoes(command, 'push') !== null && !/\s(--dry-run|-n)\b/.test(command)

/** Where a push goes, as far as its words say: "origin/main", "origin" or ''. */
export const pushTarget = (command: string): string => {
  const rest = (gitDoes(command, 'push')?.[1] ?? '').split(/\s+/).filter(w => w !== '' && !w.startsWith('-'))
  const [remote = '', ref = ''] = rest
  const branch = ref.replace(/^\+/, '').split(':').pop() ?? ''

  return /^[\w.-]+$/.test(remote) ? (branch !== '' && /^[\w./-]+$/.test(branch) ? `${remote}/${branch}` : remote) : ''
}

/** A commit's message from -m, when it is written there. */
export const commitMessage = (command: string): string => {
  const said = /\s-[a-zA-Z]*m\s*(?:"((?:[^"\\]|\\.)*)"|'([^']*)'|(\S+))/.exec(command)

  return (said?.[1] ?? said?.[2] ?? said?.[3] ?? '').replace(/\\"/g, '"').replace(/\s+/g, ' ').trim()
}

/** The files a command removes: rm, rmdir, git rm and trash, by their names. */
export const deletedBy = (command: string): string[] => {
  const out: string[] = []

  for (const part of command.split(/&&|\|\||;|\||\n/)) {
    const words = part.trim().replace(/^(sudo|env|time|nohup)\s+/, '').split(/\s+/)
    const at = words[0] === 'git' ? words.indexOf('rm') : /^(rm|rmdir|trash|unlink)$/.test(words[0] ?? '') ? 0 : -1

    if (at < 0 || (words[0] === 'git' && at !== 1)) {
      continue
    }

    for (const target of words.slice(at + 1).filter(w => w !== '' && !w.startsWith('-') && !/[$`*?]/.test(w))) {
      const name = target.replace(/["']/g, '').replace(/\/$/, '').split('/').pop() ?? ''

      if (name !== '' && !out.includes(name)) {
        out.push(name.slice(0, 40))
      }
    }
  }

  return out
}

/** The exit code a failed command reports, if it says. */
export const exitCodeOf = (output: string): number | null => {
  const n = Number(/exit(?:ed)?(?: with)?(?: code| status)?[:\s]+(\d{1,3})\b/i.exec(output)?.[1])

  return Number.isFinite(n) && n > 0 ? n : null
}

/** How many tests passed, when the runner says so. */
export const passedCount = (output: string): number | null => {
  const found = [...output.matchAll(/(\d+)\s+(?:tests?\s+)?(?:passed|passing|pass)\b/gi)].pop() ?? [...output.matchAll(/\bTests?:\s+(\d+)\s+passed/gi)].pop() ?? [...output.matchAll(/\bRan\s+(\d+)\s+tests?\b/g)].pop()
  const n = Number(found?.[1])

  return Number.isFinite(n) && n > 0 ? n : null
}

// ------------------------------------------------------------------ pictures

const WIDTH = PANEL_WIDTH
const H = MOMENT_HEIGHT

const ground = (id: string, color: string) =>
  `<defs><clipPath id="${id}c"><rect width="${WIDTH}" height="${H}" rx="12"/></clipPath></defs><g clip-path="url(#${id}c)"><rect width="${WIDTH}" height="${H}" fill="${INK.ground}"/><rect width="4" height="${H}" fill="${color}"/></g>`

const once = (attr: string, values: string, seconds: number, begin = 0, extra = '') =>
  `<animate attributeName="${attr}" values="${values}" dur="${seconds}s" begin="${begin}s" fill="freeze" ${extra}/>`

// a bounce: past the end value, then back to it (spline points must stay between 0 and 1)
const SPRING = 'calcMode="spline" keyTimes="0;0.7;1" keySplines="0.3 0 0.2 1;0.4 0 0.6 1"'

/** The stamp that slams down on a commit. */
export const commitSvg = (message: string, isMoving: boolean): Picture => {
  const cx = WIDTH / 2 - 40
  const cy = 26
  const stamp = `<g transform="rotate(-8 ${cx} ${cy})"><rect x="${cx - 74}" y="${cy - 18}" width="148" height="36" rx="8" fill="none" stroke="${INK.teal}" stroke-width="3"/>${text(cx, cy + 7, 19, INK.teal, 'COMMITTED', 'text-anchor="middle" font-weight="800" letter-spacing="2"')}</g>`
  const slam = isMoving
    ? `<g opacity="0">${once('opacity', '0;1', 0.12, 0.15)}<g>${`<animateTransform attributeName="transform" type="scale" values="2.6;0.92;1" dur="0.45s" begin="0.15s" fill="freeze" ${SPRING} additive="sum"/>`}<g transform="translate(${-cx} ${-cy})">${stamp}</g></g></g>`
    : ''
  const placed = isMoving ? `<g transform="translate(${cx} ${cy})">${slam}</g>` : stamp
  const dust = isMoving
    ? `<ellipse cx="${cx}" cy="${cy}" rx="80" ry="22" fill="none" stroke="${INK.teal}" stroke-width="2" opacity="0">${once('opacity', '0.8;0', 0.6, 0.5)}${once('rx', '80;130', 0.6, 0.5)}${once('ry', '22;34', 0.6, 0.5)}</ellipse>`
    : ''

  return {
    width: WIDTH,
    height: H,
    source: svg(WIDTH, H, [ground('cm', INK.teal), dust, placed, message === '' ? '' : text(WIDTH - 14, H - 7, 11, INK.sub, esc(fit(message, 44)), 'text-anchor="end"')]),
  }
}

// a paper plane, pointing right, in a 30 by 24 box
const PLANE = '<path d="M0 10 30 0 22 24 14 15z" fill="#6AA8FF"/><path d="M14 15 30 0 10 13z" fill="#3D6FD0"/>'

/** The paper plane that flies off on a push. */
export const pushSvg = (target: string, isMoving: boolean): Picture => {
  const plane = isMoving
    ? `<g><animateTransform attributeName="transform" type="translate" values="16 30;150 22;${WIDTH + 30} -20" keyTimes="0;0.4;1" calcMode="spline" keySplines="0.4 0 0.6 1;0.5 0 0.9 0.6" dur="1.4s" begin="0.2s" fill="freeze"/>${PLANE}</g>`
    : `<g transform="translate(${WIDTH - 70} 16) rotate(-14)">${PLANE}</g>`
  const trail = `<path d="M24 46 Q150 38 ${WIDTH - 60} 26" fill="none" stroke="${INK.blue}" stroke-width="2" stroke-dasharray="6 6" stroke-linecap="round"${isMoving ? ' opacity="0"' : ' opacity="0.7"'}>${isMoving ? once('opacity', '0;0.7', 0.6, 0.3) : ''}</path>`

  return {
    width: WIDTH,
    height: H,
    source: svg(WIDTH, H, [ground('ps', INK.blue), trail, plane, text(WIDTH - 14, H - 10, 12, INK.sub, esc(target === '' ? 'Pushed' : `Sent to ${fit(target, 36)}`), 'text-anchor="end"')]),
  }
}

/** The bug squashed when a test run passes after a failing one. */
export const squashSvg = (isMoving: boolean): Picture => {
  const bx = 56
  const by = 22
  const bug = badgeIcon('bug', INK.coral, 0, 0, 1.5)
  const squashed = `<g transform="translate(${bx} ${by + 30}) scale(1 0.18)">${bug}</g>`
  const live = isMoving
    ? `<g transform="translate(${bx} ${by})"><animateTransform attributeName="transform" type="translate" values="${bx} ${by};${bx} ${by};${bx} ${by + 30}" keyTimes="0;0.5;1" dur="0.7s" begin="0.2s" fill="freeze"/><g><animateTransform attributeName="transform" type="scale" values="1 1;1 1;1 0.18" keyTimes="0;0.5;1" dur="0.7s" begin="0.2s" fill="freeze"/>${bug}</g></g>`
    : squashed
  const swatter = isMoving
    ? `<rect x="${bx - 16}" y="-30" width="68" height="20" rx="6" fill="${INK.teal}">${once('y', '-30;36;34', 0.45, 0.35)}${once('opacity', '1;1;0', 0.9, 0.35)}</rect>`
    : ''
  const said = text(WIDTH - 14, 30, 15, INK.teal, 'Bug squashed', `text-anchor="end" font-weight="700"${isMoving ? ' opacity="0"' : ''}`).replace(
    '>Bug squashed<',
    `>${isMoving ? once('opacity', '0;1', 0.3, 0.85) : ''}Bug squashed<`,
  )

  return {
    width: WIDTH,
    height: H,
    source: svg(WIDTH, H, [ground('sq', INK.teal), live, swatter, said, text(WIDTH - 14, 50, 11, INK.sub, 'The tests that failed now pass', 'text-anchor="end"')]),
  }
}

/** Floating +1s for a passing test run, the last one the real count. */
export const testsSvg = (n: number | null, isMoving: boolean): Picture => {
  const marks = ['+1', '+1', '+1', '+1', n === null ? '+1' : `+${n}`]
  const floats = marks
    .map((said, i) => {
      const x = 30 + i * 46
      const isLast = i === marks.length - 1
      const label = text(x, H - 14, isLast ? 18 : 15, INK.teal, said, 'font-weight="800"')

      const begin = (0.1 + i * 0.15).toFixed(2)

      // the +1s float away; the real count rises a little and stays
      return isMoving
        ? `<g opacity="0"><animate attributeName="opacity" values="${isLast ? '0;1;1' : '0;1;0'}" keyTimes="0;0.2;1" dur="1.4s" begin="${begin}s" fill="freeze"/><animateTransform attributeName="transform" type="translate" values="0 0;0 ${isLast ? -14 : -40}" dur="1.4s" begin="${begin}s" fill="freeze"/>${label}</g>`
        : isLast ? `<g transform="translate(0 -14)">${label}</g>` : ''
    })
    .join('')

  return {
    width: WIDTH,
    height: H,
    source: svg(WIDTH, H, [ground('ts', INK.teal), floats, text(WIDTH - 14, 30, 15, INK.text, n === null ? 'Tests passed' : `${n} passed`, 'text-anchor="end" font-weight="700"'), text(WIDTH - 14, 50, 11, INK.sub, 'All green', 'text-anchor="end"')]),
  }
}

export const LEVEL_HEIGHT = 132

/** The card above the message box when a new level is reached. */
export const levelUpSvg = (level: number, title: string, width: number, isMoving: boolean): Picture => {
  const cx = width / 2
  const cy = LEVEL_HEIGHT / 2
  const rings = isMoving
    ? [0, 0.25, 0.5].map(d => `<circle cx="${cx}" cy="${cy}" r="10" fill="none" stroke="${INK.gold}" stroke-width="3" opacity="0">${once('r', `10;${width / 2}`, 1.1, 0.1 + d)}${once('opacity', '0.9;0', 1.1, 0.1 + d)}</circle>`).join('')
    : ''
  const sparks = isMoving
    ? Array.from({ length: 12 }, (_, i) => {
        const a = (i * Math.PI) / 6
        const [dx, dy] = [Math.cos(a) * 120, Math.sin(a) * 50]

        return `<circle cx="${cx}" cy="${cy}" r="3" fill="${[INK.gold, INK.pink, INK.teal, INK.violet][i % 4]}" opacity="0">${once('cx', `${cx};${(cx + dx).toFixed(1)}`, 0.9, 0.2)}${once('cy', `${cy};${(cy + dy).toFixed(1)}`, 0.9, 0.2)}${once('opacity', '1;0', 0.9, 0.2)}</circle>`
      }).join('')
    : ''
  const words = [
    text(cx, cy - 22, 12, INK.sub, 'Level up', 'text-anchor="middle" letter-spacing="1"'),
    text(cx, cy + 16, 40, INK.gold, `Level ${level}`, 'text-anchor="middle" font-weight="800"'),
    text(cx, cy + 40, 14, INK.text, esc(`You are now ${/^[aeiou]/i.test(title) ? 'an' : 'a'} ${fit(title, 22)}`), 'text-anchor="middle"'),
  ].join('')
  const pop = isMoving ? `<g opacity="0">${once('opacity', '0;1', 0.2, 0.3)}<g transform="translate(${cx} ${cy})"><g><animateTransform attributeName="transform" type="scale" values="0.6;1.08;1" dur="0.5s" begin="0.3s" fill="freeze" ${SPRING}/><g transform="translate(${-cx} ${-cy})">${words}</g></g></g></g>` : words

  return {
    width,
    height: LEVEL_HEIGHT,
    source: svg(width, LEVEL_HEIGHT, [
      `<defs><clipPath id="lvc"><rect width="${width}" height="${LEVEL_HEIGHT}" rx="16"/></clipPath></defs>`,
      `<g clip-path="url(#lvc)"><rect width="${width}" height="${LEVEL_HEIGHT}" fill="${INK.ground}"/>${rings}${sparks}</g>`,
      `<rect x="1" y="1" width="${width - 2}" height="${LEVEL_HEIGHT - 2}" rx="15" fill="none" stroke="${INK.gold}" stroke-width="2"/>`,
      pop,
    ]),
  }
}

const right = (title: string, note: string, color: string) =>
  text(WIDTH - 14, 32, 15, color, esc(fit(title, 30)), 'text-anchor="end" font-weight="700"') + text(WIDTH - 14, 52, 11, INK.sub, esc(fit(note, 44)), 'text-anchor="end"')

/** A checkmark that draws itself when a step of the task list is done. */
export const stepSvg = (label: string, done: number, total: number, isMoving: boolean): Picture => {
  const circle = `<circle cx="50" cy="36" r="${isMoving ? 0 : 22}" fill="${INK.teal}">${isMoving ? `<animate attributeName="r" values="0;25;22" dur="0.45s" begin="0.1s" fill="freeze" ${SPRING}/>` : ''}</circle>`
  const tick = `<path d="M39 37l8 8 15-17" fill="none" stroke="${INK.ground}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="40" stroke-dashoffset="${isMoving ? 40 : 0}">${isMoving ? once('stroke-dashoffset', '40;0', 0.5, 0.4) : ''}</path>`

  return { width: WIDTH, height: H, source: svg(WIDTH, H, [ground('sd', INK.teal), circle, tick, right(total > 0 ? `Step ${done} of ${total} done` : 'Step done', label, INK.text)]) }
}

const SPARKS = [[34, 18], [78, 14], [30, 54], [80, 56], [56, 6], [92, 36]] as const

/** Sparkles around a file that did not exist before. */
export const createdSvg = (name: string, isMoving: boolean): Picture => {
  const file = `<path d="M44 16h18l10 10v32H44z" fill="${INK.raised}" stroke="${INK.blue}" stroke-width="2" stroke-linejoin="round"/><path d="M62 16v10h10" fill="none" stroke="${INK.blue}" stroke-width="2"/>`
  const star = (x: number, y: number, size: number) => `<path d="M${x} ${y - size}L${x + size * 0.3} ${y - size * 0.3}L${x + size} ${y}L${x + size * 0.3} ${y + size * 0.3}L${x} ${y + size}L${x - size * 0.3} ${y + size * 0.3}L${x - size} ${y}L${x - size * 0.3} ${y - size * 0.3}Z" fill="${INK.gold}"/>`
  const sparks = SPARKS.map(([x, y], i) =>
    isMoving
      ? `<g opacity="0" transform="translate(${x} ${y})"><animate attributeName="opacity" values="0;1;0" keyTimes="0;0.35;1" dur="1s" begin="${(0.1 + i * 0.12).toFixed(2)}s" fill="freeze"/><g><animateTransform attributeName="transform" type="scale" values="0.2;1.2;0.6" dur="1s" begin="${(0.1 + i * 0.12).toFixed(2)}s" fill="freeze"/>${star(0, 0, 6)}</g></g>`
      : i % 2 === 0 ? star(x, y, 4) : '',
  ).join('')

  return { width: WIDTH, height: H, source: svg(WIDTH, H, [ground('cr', INK.gold), file, sparks, right('New file', name, INK.text)]) }
}

/** A file breaking into four pieces that fly apart. */
export const deletedSvg = (names: string, n: number, isMoving: boolean): Picture => {
  const pieces = [[44, 16, -22, -14, -40], [60, 16, 26, -18, 50], [44, 38, -28, 20, -70], [60, 38, 30, 22, 80]] as const
  const shards = isMoving
    ? pieces.map(([x, y, dx, dy, turn]) => `<g><animateTransform attributeName="transform" type="translate" values="0 0;${dx} ${dy}" dur="1s" begin="0.25s" fill="freeze"/><animate attributeName="opacity" values="1;0.3" dur="1s" begin="0.25s" fill="freeze"/><rect x="${x}" y="${y}" width="15" height="21" rx="2" fill="${INK.raised}" stroke="${INK.coral}" stroke-width="2" transform="rotate(0 ${x + 7} ${y + 10})"><animateTransform attributeName="transform" type="rotate" values="0 ${x + 7} ${y + 10};${turn} ${x + 7} ${y + 10}" dur="1s" begin="0.25s" fill="freeze"/></rect></g>`).join('')
    : pieces.map(([x, y, dx, dy, turn]) => `<rect x="${x + dx / 3}" y="${y + dy / 3}" width="15" height="21" rx="2" fill="${INK.raised}" stroke="${INK.coral}" stroke-width="2" opacity="0.35" transform="rotate(${turn / 3} ${x + 7} ${y + 10})"/>`).join('')

  return { width: WIDTH, height: H, source: svg(WIDTH, H, [ground('dl', INK.coral), shards, right(`${n} ${n === 1 ? 'file' : 'files'} deleted`, names, INK.text)]) }
}

/** A lightning flash when a command fails. */
export const crashSvg = (code: number | null, isMoving: boolean): Picture => {
  const flash = isMoving ? `<rect width="${WIDTH}" height="${H}" fill="${INK.gold}" opacity="0">${once('opacity', '0.55;0', 0.5, 0.15)}</rect>` : ''
  const bolt = `<path d="M60 8 44 38h11l-5 26 20-32H58z" fill="${INK.gold}"${isMoving ? ' opacity="0"' : ''}>${isMoving ? `<animate attributeName="opacity" values="0;1;0.3;1" keyTimes="0;0.15;0.35;1" dur="0.9s" begin="0.1s" fill="freeze"/>` : ''}</path>`

  return { width: WIDTH, height: H, source: svg(WIDTH, H, [ground('cs', INK.coral), flash, bolt, right('Command failed', code === null ? 'It stopped with an error' : `Exit code ${code}`, INK.coral)]) }
}

export type Day = { tasks: number; files: number; passed: number; streak: number }
export const GOODBYE_HEIGHT = 190

/** The card for /goodbye: the creature waving and today's totals. */
export const goodbyeSvg = (pet: string, name: string, day: Day, width: number, isMoving: boolean): Picture => {
  const placed = pet.replace('width="66" height="52"', 'x="0" y="0" width="88" height="69" overflow="visible"')
  const wave = isMoving ? '<animateTransform attributeName="transform" type="rotate" values="0 44 64;10 44 64;-8 44 64;10 44 64;0 44 64" dur="1.4s" begin="0.2s" repeatCount="2"/>' : ''
  const cells = [
    { n: day.tasks, label: day.tasks === 1 ? 'task today' : 'tasks today', color: INK.teal },
    { n: day.files, label: day.files === 1 ? 'file' : 'files', color: INK.violet },
    { n: day.passed, label: day.passed === 1 ? 'test run passed' : 'test runs passed', color: INK.blue },
    { n: day.streak, label: 'day streak', color: INK.gold },
  ]
  const column = (width - 32) / cells.length
  const figures = cells.map((c, i) => text(16 + column * i + column / 2, 150, 28, c.color, String(c.n), 'text-anchor="middle" font-weight="800"') + text(16 + column * i + column / 2, 170, 11, INK.sub, c.label, 'text-anchor="middle"')).join('')
  const said = day.tasks === 0 ? 'See you next time' : day.tasks >= 5 ? 'Big day. Rest well' : 'Good work today'

  return {
    width,
    height: GOODBYE_HEIGHT,
    source: svg(width, GOODBYE_HEIGHT, [
      `<defs><clipPath id="gbc"><rect width="${width}" height="${GOODBYE_HEIGHT}" rx="16"/></clipPath><radialGradient id="gbg"><stop offset="0" stop-color="${INK.violet}" stop-opacity="0.45"/><stop offset="1" stop-color="${INK.violet}" stop-opacity="0"/></radialGradient></defs>`,
      `<g clip-path="url(#gbc)"><rect width="${width}" height="${GOODBYE_HEIGHT}" fill="${INK.ground}"/><circle cx="${width - 60}" cy="0" r="170" fill="url(#gbg)"/></g>`,
      `<rect x="1" y="1" width="${width - 2}" height="${GOODBYE_HEIGHT - 2}" rx="15" fill="none" stroke="${INK.violet}" stroke-width="2"/>`,
      `<g transform="translate(20 22)"><g>${wave}${placed}</g></g>`,
      text(124, 58, 26, INK.text, esc(said), 'font-weight="800"'),
      text(124, 82, 13, INK.sub, esc(`${fit(name, 16)} says goodbye`)),
      `<rect x="16" y="110" width="${width - 32}" height="1" fill="${INK.track}"/>`,
      figures,
    ]),
  }
}
