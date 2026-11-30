// The creatures that can sit above the message box. Same face for all, so the mood reads the same way.

import type { Mood } from './pure'

export type Creature = 'pip' | 'cat' | 'fox' | 'axolotl' | 'robot' | 'dragon' | 'pixel'

export const CREATURES: readonly { id: Creature; name: string; isSecret?: true }[] = [
  { id: 'pip', name: 'Pip the blob' },
  { id: 'cat', name: 'Cat' },
  { id: 'fox', name: 'Fox' },
  { id: 'axolotl', name: 'Axolotl' },
  { id: 'robot', name: 'Robot' },
  { id: 'dragon', name: 'Dragon' },
  // found by typing the secret code on a game board
  { id: 'pixel', name: 'Rainbow pixel', isSecret: true },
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
    return { behind: '<g class="el"><path d="M9 22 12 2l15 9Z" fill="#f2b35e"/><path d="M13 16l1-9 7 5Z" fill="#ffd7e0"/></g><g class="er"><path d="M49 22 46 2 31 11Z" fill="#f2b35e"/><path d="M45 16l-1-9-7 5Z" fill="#ffd7e0"/></g>', body: blob('#f2b35e'), over: whiskers }
  }

  if (kind === 'fox') {
    return { behind: '<g class="el"><path d="M8 24 8 0l20 11Z" fill="#ff7a3d"/><path d="M11 12V6l8 5Z" fill="#2b1a14"/></g><g class="er"><path d="M50 24 50 0 30 11Z" fill="#ff7a3d"/><path d="M47 12V6l-8 5Z" fill="#2b1a14"/></g>', body: blob('#ff7a3d'), over: '<path d="M8 36c8-2 14-8 21-2 7-6 13 0 21 2-2 9-9 12-21 12S10 45 8 36Z" fill="#fff3e8"/>' }
  }

  if (kind === 'axolotl') {
    const frill = (side: number) => [14, 24, 34].map((y, i) => `<ellipse cx="${29 + side * 24}" cy="${y}" rx="8" ry="3.4" fill="#ff5f9e" transform="rotate(${side * (i - 1) * 28} ${29 + side * 24} ${y})"/>`).join('')

    return { behind: `<g class="fl">${frill(-1)}</g><g class="fr">${frill(1)}</g>`, body: blob('#ffa8c8'), over: '<circle cx="14" cy="31" r="3" fill="#ff7fb0"/><circle cx="44" cy="31" r="3" fill="#ff7fb0"/>' }
  }

  if (kind === 'robot') {
    return { behind: `<path d="M29 9V3" stroke="#8892b0" stroke-width="2.4"/><circle class="blip" cx="29" cy="3" r="3" fill="${light}"/><rect x="2" y="22" width="6" height="12" rx="2" fill="#8892b0"/><rect x="50" y="22" width="6" height="12" rx="2" fill="#8892b0"/>`, body: '<rect x="7" y="9" width="44" height="39" rx="9" fill="#c3cbe6"/>', over: `<rect x="12" y="15" width="34" height="27" rx="6" fill="#eef1ff"/><rect x="22" y="44" width="14" height="2.4" rx="1.2" fill="${light}"/>` }
  }

  if (kind === 'dragon') {
    return { behind: '<g class="fl"><path d="M10 28 0 16l1 18 4-3 3 7Z" fill="#2fae7a"/></g><g class="fr"><path d="M48 28l10-12-1 18-4-3-3 7Z" fill="#2fae7a"/></g><path d="M15 14 12 1l12 8ZM43 14l3-13-12 8Z" fill="#ffd36a"/>', body: blob('#4fd68c'), over: '<path d="M17 40c4 8 20 8 24 0" fill="none" stroke="#bff2d4" stroke-width="4" stroke-linecap="round"/>' }
  }

  if (kind === 'pixel') {
    // a blocky body in rainbow stripes, row by row
    const rows = [[14, 44], [10, 48], [8, 50], [6, 52], [6, 52], [6, 52], [8, 50], [10, 48]]
    const colors = ['#FF5F5F', '#FF9A3D', '#FFD36A', '#4FD68C', '#4FB3FF', '#7F77DD', '#C58BFF', '#FF7FB0']
    const body = rows.map(([from, to], i) => `<rect x="${from}" y="${8 + i * 5}" width="${to! - from!}" height="5.2" fill="${colors[i]}"/>`).join('')

    return { behind: '<rect x="10" y="2" width="6" height="6" fill="#FFD36A"/><rect x="42" y="2" width="6" height="6" fill="#FFD36A"/>', body, over: '<rect x="12" y="18" width="34" height="18" rx="3" fill="#ffffff" opacity="0.55"/>' }
  }

  return { behind: '', body: blob(light), over: '' }
}

// one hop, shake or breath per mood, from the creature's feet
const BODY: Record<Mood, string> = {
  asleep: '.b{animation:b 3.8s ease-in-out infinite}@keyframes b{50%{transform:scale(1.04,.94)}}',
  watching: '.b{animation:b 1.5s ease-in-out infinite}@keyframes b{40%{transform:translateY(-3.5px) scale(.97,1.04)}75%{transform:scale(1.03,.97)}}',
  happy: '.b{animation:b 1.1s cubic-bezier(.3,.6,.4,1) infinite}@keyframes b{0%,100%{transform:scale(1.1,.88)}40%{transform:translateY(-7px) scale(.93,1.09) rotate(-5deg)}70%{transform:translateY(-1px) scale(1,1) rotate(4deg)}}',
  sad: '.b{animation:b 2.4s ease-in-out infinite}@keyframes b{6%,18%{transform:translateX(-2.5px)}12%,24%{transform:translateX(2.5px)}34%,100%{transform:translateY(1.5px) scale(1.03,.96)}}',
}

const PARTS =
  '.b{transform-origin:29px 48px}.blink{transform-origin:29px 24px;animation:blink 4.2s infinite}@keyframes blink{0%,90%,100%{transform:scaleY(1)}94%{transform:scaleY(.08)}}' +
  '.eyes{animation:look 4.5s ease-in-out infinite}@keyframes look{35%,45%{transform:translateX(3px)}68%,78%{transform:translateX(-3px)}}' +
  '.fl{transform-origin:14px 28px;animation:fl .9s ease-in-out infinite}@keyframes fl{50%{transform:rotate(-16deg)}}' +
  '.fr{transform-origin:44px 28px;animation:fr .9s ease-in-out infinite}@keyframes fr{50%{transform:rotate(16deg)}}' +
  '.el{transform-origin:18px 16px;animation:el 3.4s ease-in-out infinite}@keyframes el{0%,74%,90%,100%{transform:rotate(0)}79%,85%{transform:rotate(-13deg)}}' +
  '.er{transform-origin:40px 16px;animation:er 3.4s ease-in-out infinite}@keyframes er{0%,80%,96%,100%{transform:rotate(0)}85%,91%{transform:rotate(13deg)}}' +
  '.blip{animation:blip 1s ease-in-out infinite}@keyframes blip{50%{opacity:.25}}' +
  '.sp{animation:sp 1.2s ease-in-out infinite;opacity:0}@keyframes sp{50%{opacity:1;transform:translateY(-4px)}}' +
  '.z{animation:z 3s linear infinite;opacity:0}@keyframes z{15%{opacity:1}100%{opacity:0;transform:translate(7px,-13px)}}' +
  '@media (prefers-reduced-motion:reduce){*{animation:none!important}.sp,.z{opacity:1!important}}'

export const motionCss = (mood: Mood): string => `<style>${BODY[mood]}${PARTS}</style>`

/** What floats around the creature: sparkles when happy, z's while it sleeps. */
export const around = (mood: Mood, isMoving: boolean): string => {
  const delay = (s: number) => (isMoving ? ` style="animation-delay:${s}s"` : '')

  if (mood === 'happy' && isMoving) {
    return [[5, 12, '#ffd36a', 0], [59, 10, '#ff7fb0', 0.4], [61, 36, '#4ff0c8', 0.8]]
      .map(([x, y, color, wait]) => `<path class="sp"${delay(wait as number)} d="M${x} ${(y as number) - 5}l1.4 3.6 3.6 1.4-3.6 1.4L${x} ${(y as number) + 5}l-1.4-3.6-3.6-1.4 3.6-1.4z" fill="${color}"/>`)
      .join('')
  }

  if (mood === 'asleep') {
    return [[46, 20, 9, 0], [50, 15, 11, 1], [54, 12, 13, 2]]
      .slice(0, isMoving ? 3 : 2)
      .map(([x, y, size, wait]) => `<text${isMoving ? ' class="z"' : ''}${delay(wait as number)} x="${x}" y="${y}" font-size="${size}" fill="#9aa4c8">z</text>`)
      .join('')
  }

  return ''
}
