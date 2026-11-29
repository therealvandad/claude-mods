// The creatures that can sit above the message box. Same face for all, so the mood reads the same way.

import type { Mood } from './pure'

export type Creature = 'pip' | 'cat' | 'fox' | 'axolotl' | 'robot' | 'dragon'

export const CREATURES: readonly { id: Creature; name: string }[] = [
  { id: 'pip', name: 'Pip the blob' },
  { id: 'cat', name: 'Cat' },
  { id: 'fox', name: 'Fox' },
  { id: 'axolotl', name: 'Axolotl' },
  { id: 'robot', name: 'Robot' },
  { id: 'dragon', name: 'Dragon' },
]

export const creatureOf = (v: unknown): Creature => CREATURES.find(c => c.id === v)?.id ?? 'pip'

const BLOB = 'M6 34C6 14 16 6 29 6s23 8 23 28c0 10-8 14-23 14S6 44 6 34Z'
const MOOD_COLORS: Record<Mood, string> = { asleep: '#9d8cff', watching: '#7fb6ff', happy: '#4fd6a0', sad: '#ff8f7f' }

/** What is behind the body, the body, and what is drawn on it under the face. */
export const partsOf = (kind: Creature, mood: Mood): { behind: string; body: string; over: string } => {
  const light = MOOD_COLORS[mood]
  const blob = (fill: string) => `<path d="${BLOB}" fill="${fill}"/>`
  const whiskers = '<path d="M5 30h10M6 36l9-2M53 30H43M52 36l-9-2" stroke="#1a1a2e" stroke-width="1.2" stroke-linecap="round" opacity="0.6"/>'

  if (kind === 'cat') {
    return { behind: '<path d="M9 22 12 2l15 9ZM49 22 46 2 31 11Z" fill="#f2b35e"/><path d="M13 16l1-9 7 5ZM45 16l-1-9-7 5Z" fill="#ffd7e0"/>', body: blob('#f2b35e'), over: whiskers }
  }

  if (kind === 'fox') {
    return { behind: '<path d="M8 24 8 0l20 11ZM50 24 50 0 30 11Z" fill="#ff7a3d"/><path d="M11 12V6l8 5ZM47 12V6l-8 5Z" fill="#2b1a14"/>', body: blob('#ff7a3d'), over: '<path d="M8 36c8-2 14-8 21-2 7-6 13 0 21 2-2 9-9 12-21 12S10 45 8 36Z" fill="#fff3e8"/>' }
  }

  if (kind === 'axolotl') {
    const frill = (side: number) => [14, 24, 34].map((y, i) => `<ellipse cx="${29 + side * 24}" cy="${y}" rx="8" ry="3.4" fill="#ff5f9e" transform="rotate(${side * (i - 1) * 28} ${29 + side * 24} ${y})"/>`).join('')

    return { behind: frill(-1) + frill(1), body: blob('#ffa8c8'), over: '<circle cx="14" cy="31" r="3" fill="#ff7fb0"/><circle cx="44" cy="31" r="3" fill="#ff7fb0"/>' }
  }

  if (kind === 'robot') {
    return { behind: `<path d="M29 9V3" stroke="#8892b0" stroke-width="2.4"/><circle cx="29" cy="3" r="3" fill="${light}"/><rect x="2" y="22" width="6" height="12" rx="2" fill="#8892b0"/><rect x="50" y="22" width="6" height="12" rx="2" fill="#8892b0"/>`, body: '<rect x="7" y="9" width="44" height="39" rx="9" fill="#c3cbe6"/>', over: `<rect x="12" y="15" width="34" height="27" rx="6" fill="#eef1ff"/><rect x="22" y="44" width="14" height="2.4" rx="1.2" fill="${light}"/>` }
  }

  if (kind === 'dragon') {
    return { behind: '<path d="M10 28 0 16l1 18 4-3 3 7ZM48 28l10-12-1 18-4-3-3 7Z" fill="#2fae7a"/><path d="M15 14 12 1l12 8ZM43 14l3-13-12 8Z" fill="#ffd36a"/>', body: blob('#4fd68c'), over: '<path d="M17 40c4 8 20 8 24 0" fill="none" stroke="#bff2d4" stroke-width="4" stroke-linecap="round"/>' }
  }

  return { behind: '', body: blob(light), over: '' }
}
