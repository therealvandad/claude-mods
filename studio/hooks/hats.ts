// The creature's extras: hats earned by finished tasks, its name, hearts when petted and its walk.

import { safe } from './look'
import type { Picture } from './look'

export type Hat = 'none' | 'party' | 'cap' | 'headphones' | 'tophat' | 'wizard' | 'crown' | 'rainbow'

/** Each hat and how many finished tasks unlock it. */
export const HATS: readonly { id: Hat; name: string; at: number }[] = [
  { id: 'none', name: 'No hat', at: 0 },
  { id: 'party', name: 'Party hat', at: 0 },
  { id: 'cap', name: 'Cap', at: 5 },
  { id: 'headphones', name: 'Headphones', at: 15 },
  { id: 'tophat', name: 'Top hat', at: 30 },
  { id: 'wizard', name: 'Wizard hat', at: 60 },
  { id: 'crown', name: 'Crown', at: 100 },
  // -1: found with the secret code, not earned by tasks
  { id: 'rainbow', name: 'Rainbow halo', at: -1 },
]

export const hatOf = (v: unknown): Hat => HATS.find(h => h.id === v)?.id ?? 'none'
export const isUnlocked = (hat: Hat, tasks: number, isSecretFound = false): boolean => {
  const at = HATS.find(item => item.id === hat)?.at ?? Infinity

  return at < 0 ? isSecretFound : tasks >= at
}
/** The hat that this many finished tasks has just unlocked, if one. */
export const justUnlocked = (tasks: number) => HATS.find(h => h.at > 0 && h.at === tasks)

export const DEFAULT_NAME = 'Pip'

/** A name short enough for the row, with nothing a drawing or a line of text cannot hold. */
export const nameOf = (v: unknown): string => {
  const clean = typeof v === 'string' ? [...v.replace(/[\u0000-\u001f]/g, '').replace(/\s+/g, ' ').trim()].slice(0, 16).join('') : ''

  return clean === '' ? DEFAULT_NAME : safe(clean, 40) === '' ? DEFAULT_NAME : clean
}

/** Drawn over the creature's head, in its 66 by 52 space. */
export const hatArt = (hat: Hat): string => {
  if (hat === 'party') {
    return '<path d="M20 11 29-6l9 17z" fill="#ff7fb0"/><path d="M23 6l11 1M26 0l6 1" stroke="#ffd36a" stroke-width="2.4"/><circle cx="29" cy="-6" r="3" fill="#ffd36a"/>'
  }

  if (hat === 'cap') {
    return '<path d="M16 12c0-9 6-13 13-13s13 4 13 13z" fill="#4c7dff"/><path d="M38 9h16c1 0 1 4-1 4H38z" fill="#2f55c0"/><circle cx="29" cy="-1" r="2" fill="#2f55c0"/>'
  }

  if (hat === 'headphones') {
    return '<path d="M9 28C7 8 17 2 29 2s22 6 20 26" fill="none" stroke="#7b83a8" stroke-width="4" stroke-linecap="round"/><rect x="3" y="22" width="10" height="16" rx="5" fill="#ff5f7e"/><rect x="45" y="22" width="10" height="16" rx="5" fill="#ff5f7e"/>'
  }

  if (hat === 'tophat') {
    return '<rect x="19" y="-7" width="20" height="17" rx="2" fill="#3c4266" stroke="#a7aecb" stroke-width="1.2"/><rect x="19" y="4" width="20" height="4" fill="#ff5f7e"/><rect x="12" y="9" width="34" height="4" rx="2" fill="#3c4266" stroke="#a7aecb" stroke-width="1.2"/>'
  }

  if (hat === 'wizard') {
    return '<path d="M17 12 31-8c2 8 4 13 10 20z" fill="#5b45c9"/><ellipse cx="29" cy="12" rx="19" ry="3.4" fill="#46349f"/><path d="M29 1l1.3 2.7 3 .4-2.2 2 .6 3-2.7-1.5-2.7 1.5.6-3-2.2-2 3-.4z" fill="#ffd36a"/>'
  }

  if (hat === 'crown') {
    return '<path d="M17 12V-2l6 6 6-9 6 9 6-6v14z" fill="#ffd36a" stroke="#e0a82e" stroke-width="1.4"/><circle cx="29" cy="7" r="2.4" fill="#ff5f7e"/><circle cx="22" cy="8" r="1.6" fill="#4ff0c8"/><circle cx="36" cy="8" r="1.6" fill="#6aa8ff"/>'
  }

  if (hat === 'rainbow') {
    return ['#FF5F5F', '#FFD36A', '#4FD68C', '#4FB3FF', '#C58BFF'].map((color, i) => `<path d="M${10 + i * 2} 10a${19 - i * 2} 10 0 0 1 ${38 - i * 4} 0" fill="none" stroke="${color}" stroke-width="2.6"/>`).join('')
  }

  return ''
}

/** Hearts floating up beside a creature that was just petted. */
export const hearts = (isMoving: boolean): string =>
  [[7, 30, 1], [58, 26, 0.8], [12, 12, 0.65], [54, 8, 0.9], [60, 40, 0.55]]
    .map(([x, y, size], i) => {
      const heart = `<path d="M0 3C-4-3-10 3 0 10 10 3 4-3 0 3z" fill="#ff5f8f" transform="translate(${x} ${y! - 6}) scale(${size})"/>`

      return isMoving ? `<g class="heart" style="animation-delay:${(i * 0.18).toFixed(2)}s">${heart}</g>` : heart
    })
    .join('')

export const HEART_CSS = '<style>.heart{animation:heart 1.3s ease-out infinite;opacity:0}@keyframes heart{15%{opacity:1}100%{opacity:0;transform:translateY(-16px)}}</style>'

export const WALK_HEIGHT = 52
const SIZE = 66

/** The creature strolling along a floor from one end to the other and back, with little puffs behind it. */
export const walkSvg = (pet: string, width: number): Picture => {
  const far = width - SIZE
  // about 55 pixels a second each way
  const seconds = Math.max(6, Math.round((far * 2) / 55))
  const inner = pet.replace('<svg xmlns="http://www.w3.org/2000/svg" ', '<svg x="0" y="0" ')
  const puffs = [0, 1, 2]
    .map(i => `<circle class="puff" style="animation-delay:${(i * 0.22).toFixed(2)}s" cx="0" cy="47" r="3" fill="#8b93b8"/>`)
    .join('')
  const css = `<style>.walk{animation:walk ${seconds}s linear infinite}@keyframes walk{0%{transform:translateX(0)}46%,50%{transform:translateX(${far}px)}96%,100%{transform:translateX(0)}}.lean{transform-origin:33px 48px;animation:lean ${seconds}s linear infinite}@keyframes lean{0%,45%{transform:rotate(7deg)}50%,95%{transform:rotate(-7deg)}100%{transform:rotate(7deg)}}.trail{animation:trail ${seconds}s steps(1) infinite}@keyframes trail{0%{transform:translateX(8px)}48%{transform:translateX(58px)}98%{transform:translateX(8px)}}.puff{animation:puff .66s ease-out infinite;opacity:0}@keyframes puff{20%{opacity:.7}100%{opacity:0;transform:translateY(-8px)}}@media (prefers-reduced-motion:reduce){.walk,.lean,.trail,.puff{animation:none}}</style>`

  return {
    width,
    height: WALK_HEIGHT,
    source: `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${WALK_HEIGHT}" viewBox="0 0 ${width} ${WALK_HEIGHT}">${css}<rect x="4" y="50" width="${width - 8}" height="2" rx="1" fill="#8b93b8" fill-opacity="0.3"/><g class="walk"><g class="trail">${puffs}</g><g class="lean">${inner}</g></g></svg>`,
  }
}
