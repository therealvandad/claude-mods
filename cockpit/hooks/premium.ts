// Premium looks: each is a full design (colors, an animated backdrop behind frosted panels, message
// cards, tool rows and a step bar). Backdrops use soft gradients and slow transforms only: no blur
// filters and no pictures, so they stay cheap to draw.
import type { ThemeSetArgs, ThemeStyle } from 'claude-code'

import { makeColors } from './make-colors'

export type PremiumName = 'aurora' | 'midnightpro' | 'editorial' | 'obsidian' | 'abyss' | 'ember' | 'chrome' | 'space' | 'neon' | 'forestmist' | 'glass' | 'terminal' | 'candy' | 'mine'
export type Mood = 'idle' | 'working' | 'passed' | 'failed' | 'done' | 'win'
export type LookOptions = { size: 'small' | 'medium' | 'large'; glass: 'clear' | 'frosted' | 'solid'; corners: 'soft' | 'sharp' }

export const DEFAULT_OPTIONS: LookOptions = { size: 'medium', glass: 'frosted', corners: 'soft' }

type Hex = `#${string}`
type Card = { text: Hex; bg: Hex; border: Hex }
type Look = {
  label: string
  mode: 'dark' | 'light'
  page: Hex
  surfaces: [Hex, Hex, Hex]
  text: [Hex, Hex, Hex]
  accent: Hex
  heading: Hex
  font: 'sans' | 'serif' | 'mono'
  user: Card & { stops?: [Hex, Hex]; italic?: boolean }
  reply: Card & { stops?: [Hex, Hex] }
  tool: Card
  bar: [Hex, Hex]
  art: string
  motion: string
}

const glow = (id: string, color: string, strength: number) =>
  `<radialGradient id="${id}"><stop offset="0" stop-color="${color}" stop-opacity="${strength}"/><stop offset="0.55" stop-color="${color}" stop-opacity="${(strength * 0.38).toFixed(2)}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`

const blob = (cls: string, cx: number, cy: number, rx: number, ry: number, id: string) =>
  `<g class="${cls}"><ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="url(#${id})"/></g>`

/** Slow drifts: class, seconds, and where it is halfway. */
const drift = (rows: readonly (readonly [string, number, number, number])[]) =>
  rows.map(([c, s, x, y]) => `.${c}{animation:${c} ${s}s ease-in-out infinite}@keyframes ${c}{50%{transform:translate(${x}px,${y}px)}}`).join('')

/** A curtain of light: soft upright rays along a slow wave, so it has no hard edge anywhere. */
const curtain = (cls: string, id: string, count: number, y: number, wave: number, phase: number) =>
  `<g class="${cls}">${Array.from({ length: count }, (_, i) => {
    const x = Math.round(-80 + (1760 / (count - 1)) * i)
    const at = Math.round(y + Math.sin(i * 0.42 + phase) * wave)
    const tall = 150 + ((i * 53) % 5) * 34
    const strength = (0.45 + ((i * 31) % 6) * 0.1).toFixed(2)

    return `<ellipse cx="${x}" cy="${at}" rx="${46 + ((i * 17) % 4) * 9}" ry="${tall}" fill="url(#${id})" fill-opacity="${strength}"/>`
  }).join('')}</g>`

const CURTAINS = curtain('e', 's1', 30, 300, 120, 0) + curtain('f', 's2', 24, 520, 150, 2.2) + curtain('g', 's3', 18, 150, 70, 4)

const STARS = Array.from({ length: 22 }, (_, i) => `<circle cx="${(i * 397) % 1580 + 10}" cy="${(i * 211) % 420 + 20}" r="${1 + (i % 3) * 0.6}" fill="#ffffff" fill-opacity="${0.25 + (i % 4) * 0.12}"/>`).join('')
const BUBBLES = Array.from({ length: 9 }, (_, i) => `<circle class="u${i % 3}" cx="${120 + i * 170}" cy="${760 + (i % 4) * 60}" r="${4 + (i % 3) * 3}" fill="none" stroke="#9fe8f0" stroke-opacity="0.3" stroke-width="1.5"/>`).join('')

export const LOOKS = {
  aurora: {
    label: 'Aurora Glass', mode: 'dark', page: '#090d22', surfaces: ['#111737', '#171e45', '#1e2652'], text: ['#f2f4ff', '#c9d0f2', '#a8b1da'],
    accent: '#8b7cff', heading: '#9ff5e2', font: 'sans',
    user: { text: '#ffffff', bg: '#4a3fc4', border: '#ffffff30', stops: ['#5a47d6', '#0d7f76'] },
    reply: { text: '#eaedff', bg: '#161e48ee', border: '#a0b4ff55', stops: ['#28346cee', '#101636ee'] },
    tool: { text: '#d9deff', bg: '#161e48ee', border: '#2ee6c973' },
    bar: ['#8b7cff', '#2ee6c9'],
    art: `<defs>${glow('g1', '#5b45f0', 0.6)}${glow('g2', '#12a89c', 0.45)}${glow('g3', '#9a2f97', 0.55)}${glow('g4', '#2458d8', 0.45)}${glow('s1', '#2ee6c9', 0.52)}${glow('s2', '#7c5cff', 0.5)}${glow('s3', '#c25ad8', 0.42)}</defs>` +
      blob('a', 260, 150, 640, 230, 'g1') + blob('b', 1220, 210, 620, 200, 'g2') + blob('c', 800, 960, 760, 260, 'g3') + blob('d', 1480, 720, 420, 300, 'g4') + CURTAINS + STARS,
    motion: drift([['a', 38, 190, 50], ['b', 46, -220, 70], ['c', 52, 150, -60], ['d', 60, -130, -120], ['e', 34, 150, 40], ['f', 44, -170, -34], ['g', 52, 120, 56]]),
  },
  midnightpro: {
    label: 'Midnight Pro', mode: 'dark', page: '#0a0a0c', surfaces: ['#101013', '#141418', '#1b1b21'], text: ['#ededf0', '#bdbdc6', '#9c9ca7'],
    accent: '#c8ff3d', heading: '#ffffff', font: 'sans',
    user: { text: '#f4f4f6', bg: '#16171b', border: '#c8ff3d66' },
    reply: { text: '#e4e4e9', bg: '#101013f2', border: '#2b2b33' },
    tool: { text: '#cfd0d6', bg: '#0d0d10f2', border: '#2b2b33' },
    bar: ['#c8ff3d', '#c8ff3d'],
    art: `<defs>${glow('g1', '#c8ff3d', 0.3)}${glow('g2', '#4a5bff', 0.3)}<pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3" fill="#ffffff" fill-opacity="0.09"/></pattern></defs>` +
      '<rect width="1600" height="1000" fill="url(#dots)"/>' + blob('a', 1380, 80, 520, 330, 'g1') + blob('b', 160, 960, 560, 340, 'g2'),
    motion: drift([['a', 44, -160, 60], ['b', 56, 180, -50]]),
  },
  editorial: {
    label: 'Editorial', mode: 'light', page: '#efe8da', surfaces: ['#f5f0e5', '#fbf8f1', '#fffdf8'], text: ['#1d1a16', '#45403a', '#625b52'],
    accent: '#a93f1b', heading: '#14110e', font: 'serif',
    user: { text: '#2a231c', bg: '#ece3d2', border: '#a93f1b55', italic: true },
    reply: { text: '#221e19', bg: '#fdfaf3f5', border: '#d8cfbd' },
    tool: { text: '#554d42', bg: '#f3eddff5', border: '#cfc5b2' },
    bar: ['#a93f1b', '#d08a3a'],
    art: `<defs>${glow('g1', '#e3a35a', 0.22)}${glow('g2', '#c9694a', 0.14)}</defs>` + blob('a', 1400, 80, 560, 360, 'g1') + blob('b', 120, 940, 600, 360, 'g2') +
      '<rect x="80" y="70" width="1440" height="1.5" fill="#1d1a16" fill-opacity="0.12"/><rect x="80" y="78" width="1440" height="0.8" fill="#1d1a16" fill-opacity="0.09"/>',
    motion: drift([['a', 70, -90, 50], ['b', 80, 110, -40]]),
  },
  obsidian: {
    label: 'Obsidian Gold', mode: 'dark', page: '#0b0a09', surfaces: ['#131110', '#191614', '#221e1a'], text: ['#f6efe0', '#d3c8b0', '#ada28b'],
    accent: '#e2b857', heading: '#f3d995', font: 'serif',
    user: { text: '#1a1305', bg: '#d9b25a', border: '#ffe3a066', stops: ['#e8c670', '#c99b3d'] },
    reply: { text: '#f1eada', bg: '#141210f2', border: '#c9a45240' },
    tool: { text: '#e2d6ba', bg: '#171411f2', border: '#c9a45233' },
    bar: ['#c99b3d', '#f3d995'],
    art: `<defs>${glow('g1', '#d8a845', 0.48)}${glow('g2', '#8a6a2a', 0.45)}<pattern id="lines" width="90" height="90" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="1" height="90" fill="#e2b857" fill-opacity="0.09"/></pattern></defs>` +
      '<rect width="1600" height="1000" fill="url(#lines)"/>' + blob('a', 1250, 60, 600, 300, 'g1') + blob('b', 300, 1000, 700, 300, 'g2'),
    motion: drift([['a', 48, -200, 40], ['b', 58, 180, -50]]),
  },
  abyss: {
    label: 'Abyss', mode: 'dark', page: '#04141c', surfaces: ['#08202b', '#0c2a37', '#123646'], text: ['#e8fbff', '#bfe0e8', '#9bc2cc'],
    accent: '#4fd9e8', heading: '#ffffff', font: 'sans',
    user: { text: '#ffffff', bg: '#0b6c84', border: '#bff6ff33', stops: ['#0b6c84', '#1a4f9c'] },
    reply: { text: '#e6f9fc', bg: '#08222ee8', border: '#8fe6f033' },
    tool: { text: '#cdeef4', bg: '#0a2835e8', border: '#8fe6f02b' },
    bar: ['#1a8fb5', '#7ff0e0'],
    art: `<defs>${glow('g1', '#35c8e0', 0.38)}${glow('g2', '#1a5fb4', 0.45)}${glow('ray', '#bff6ff', 0.2)}</defs>` +
      blob('a', 500, 0, 130, 640, 'ray') + blob('b', 900, -40, 90, 700, 'ray') + blob('c', 1240, 0, 160, 580, 'ray') + blob('d', 300, 920, 700, 280, 'g2') + blob('e', 1300, 860, 560, 300, 'g1') + BUBBLES,
    motion: drift([['a', 34, 110, 0], ['b', 42, -130, 0], ['c', 50, 90, 0], ['d', 60, 140, -40], ['e', 66, -120, -50]]) +
      '.u0{animation:rise 34s linear infinite}.u1{animation:rise 46s linear infinite}.u2{animation:rise 58s linear infinite}@keyframes rise{to{transform:translateY(-900px)}}',
  },
  ember: {
    label: 'Ember Dusk', mode: 'dark', page: '#170d1c', surfaces: ['#211228', '#2b1832', '#371f3e'], text: ['#fff1ea', '#ecccc4', '#cca6a4'],
    accent: '#ff9a5c', heading: '#ffffff', font: 'sans',
    user: { text: '#ffffff', bg: '#a83a5a', border: '#ffd0c033', stops: ['#b8452a', '#8a2f7a'] },
    reply: { text: '#fdeee8', bg: '#241229ea', border: '#ffb89a33' },
    tool: { text: '#f3d8d0', bg: '#2a1730ea', border: '#ffb89a2b' },
    bar: ['#ff7a45', '#ffd27a'],
    art: `<defs>${glow('g1', '#ff7a3d', 0.6)}${glow('g2', '#c02f6a', 0.55)}${glow('g3', '#5a2a9a', 0.6)}</defs>` +
      STARS + blob('a', 800, 1060, 760, 330, 'g1') + blob('b', 250, 900, 620, 300, 'g2') + blob('c', 1350, 150, 640, 330, 'g3'),
    motion: drift([['a', 46, 120, -40], ['b', 54, 170, 30], ['c', 62, -180, 60]]),
  },
  chrome: {
    label: 'Liquid Chrome', mode: 'dark', page: '#0d0f13', surfaces: ['#14171d', '#1a1e26', '#232833'], text: ['#f4f6fa', '#cdd3de', '#aab2c0'],
    accent: '#b9d4ff', heading: '#ffffff', font: 'sans',
    user: { text: '#10131a', bg: '#cfd6e2', border: '#ffffff88', stops: ['#f3f6fb', '#aeb9cc'] },
    reply: { text: '#eef1f7', bg: '#171b23f0', border: '#d7e2f566', stops: ['#262c37f0', '#12151bf0'] },
    tool: { text: '#dfe5f0', bg: '#1a1e27f0', border: '#c6d4ee55' },
    bar: ['#8fa8c8', '#ffffff'],
    art: `<defs>${glow('g1', '#e8f0ff', 0.42)}${glow('g2', '#7f93b8', 0.55)}${glow('g3', '#b7a8d8', 0.38)}${glow('g4', '#9fd8e0', 0.3)}<linearGradient id="s" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="0.22"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient></defs>` +
      blob('a', 340, 220, 560, 190, 'g1') + blob('b', 1180, 360, 680, 260, 'g2') + blob('c', 620, 820, 620, 230, 'g3') + blob('d', 1380, 840, 420, 220, 'g4') +
      '<g class="e"><path d="M-200 420C200 300 420 520 820 400S1420 240 1800 380L1800 440C1420 320 1220 520 820 470S200 380 -200 500Z" fill="url(#s)"/></g>',
    motion: drift([['a', 30, 240, 90], ['b', 38, -260, -70], ['c', 44, 220, -110], ['d', 50, -200, -140], ['e', 26, 60, 120]]),
  },
  space: {
    label: 'Deep Space', mode: 'dark', page: '#05060f', surfaces: ['#0c0e1c', '#121527', '#1a1e35'], text: ['#f0f2ff', '#c8cdec', '#a5abd0'],
    accent: '#9db4ff', heading: '#ffe3b0', font: 'sans',
    user: { text: '#ffffff', bg: '#3a3f8f', border: '#c8d0ff33', stops: ['#4047a0', '#6b3a86'] },
    reply: { text: '#eceefc', bg: '#10132aee', border: '#9db4ff40' },
    tool: { text: '#d8ddf8', bg: '#121530ee', border: '#ffd59a4d' },
    bar: ['#9db4ff', '#ffd59a'],
    art: `<defs>${glow('g1', '#4a3ab8', 0.45)}${glow('g2', '#1f6f9c', 0.35)}<radialGradient id="planet" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#ffd9a0"/><stop offset="0.5" stop-color="#c06a58"/><stop offset="1" stop-color="#2a1230"/></radialGradient></defs>` +
      blob('a', 380, 260, 640, 300, 'g1') + blob('b', 1100, 780, 700, 300, 'g2') +
      `<g class="s">${Array.from({ length: 90 }, (_, i) => `<circle cx="${(i * 607) % 1590 + 5}" cy="${(i * 353) % 990 + 5}" r="${(0.8 + (i % 4) * 0.45).toFixed(2)}" fill="#ffffff" fill-opacity="${(0.25 + (i % 5) * 0.14).toFixed(2)}"/>`).join('')}</g>` +
      '<g class="p"><ellipse cx="1330" cy="760" rx="250" ry="52" fill="none" stroke="#ffd9a0" stroke-opacity="0.35" stroke-width="10" transform="rotate(-16 1330 760)"/><circle cx="1330" cy="760" r="130" fill="url(#planet)"/><path d="M1090 829A250 52 -16 0 0 1570 691" fill="none" stroke="#ffd9a0" stroke-opacity="0.5" stroke-width="10"/></g>',
    motion: drift([['a', 70, 180, 60], ['b', 84, -160, -50], ['s', 140, -60, 26], ['p', 96, -90, -40]]),
  },
  neon: {
    label: 'Neon City', mode: 'dark', page: '#0b0718', surfaces: ['#140d27', '#1b1233', '#241942'], text: ['#f7efff', '#d6c6f0', '#b3a1d4'],
    accent: '#ff4fd8', heading: '#7ff6ff', font: 'sans',
    user: { text: '#ffffff', bg: '#8a1f86', border: '#ff9aeb55', stops: ['#8f1f7c', '#3b2aa8'] },
    reply: { text: '#f1e9ff', bg: '#170f2cee', border: '#7ff6ff40' },
    tool: { text: '#dffbff', bg: '#160f2aee', border: '#ff4fd866' },
    bar: ['#ff4fd8', '#4ff0ff'],
    art: `<defs>${glow('g1', '#ff2fc8', 0.5)}${glow('g2', '#28d8ff', 0.4)}</defs>` + blob('a', 500, 640, 760, 220, 'g1') + blob('b', 1200, 560, 640, 220, 'g2') +
      Array.from({ length: 30 }, (_, i) => {
        const x = i * 56 - 20
        const h = 120 + ((i * 83) % 7) * 38
        const lit = Array.from({ length: 4 }, (_, k) => `<rect x="${x + 10 + ((k * 13) % 24)}" y="${1000 - h + 18 + k * 34}" width="7" height="10" fill="${(i + k) % 3 === 0 ? '#ff4fd8' : '#4ff0ff'}" fill-opacity="0.55"/>`).join('')

        return `<rect x="${x}" y="${1000 - h}" width="48" height="${h}" fill="#0d0920"/>${lit}`
      }).join(''),
    motion: drift([['a', 36, 180, -30], ['b', 44, -200, 40]]),
  },
  forestmist: {
    label: 'Forest Mist', mode: 'dark', page: '#0c1612', surfaces: ['#12201a', '#172a22', '#1e342b'], text: ['#eef6ef', '#c6d8cb', '#a3b9ab'],
    accent: '#8fd6a6', heading: '#d9f2c8', font: 'serif',
    user: { text: '#ffffff', bg: '#2f6247', border: '#bfe8cc33', stops: ['#33664a', '#1f4a4f'] },
    reply: { text: '#e9f2ea', bg: '#12211aee', border: '#a9d8b63d' },
    tool: { text: '#d6e8da', bg: '#14241dee', border: '#a9d8b633' },
    bar: ['#5fae7d', '#d9f2a8'],
    art: `<defs>${glow('g1', '#7fb89a', 0.34)}${glow('g2', '#d6e6c8', 0.2)}</defs>` + blob('a', 700, 180, 760, 220, 'g2') +
      Array.from({ length: 34 }, (_, i) => {
        const x = i * 50 - 30
        const h = 170 + ((i * 59) % 9) * 30

        return `<path d="M${x} 1000L${x + 34} ${1000 - h}L${x + 68} 1000Z" fill="${i % 2 === 0 ? '#0f2019' : '#132a20'}"/>`
      }).join('') +
      blob('b', 400, 760, 700, 120, 'g1') + blob('c', 1250, 860, 720, 130, 'g1'),
    motion: drift([['a', 80, 160, 30], ['b', 52, 260, 0], ['c', 64, -280, 0]]),
  },
  glass: {
    label: 'Liquid Glass', mode: 'dark', page: '#0f1830', surfaces: ['#16223f', '#1d2b4d', '#26365c'], text: ['#f6f9ff', '#d4def7', '#b2bfe0'],
    accent: '#8fe8ff', heading: '#ffffff', font: 'sans',
    user: { text: '#ffffff', bg: '#3f6fb8cc', border: '#ffffff77', stops: ['#4a78c4cc', '#6c56b0cc'] },
    reply: { text: '#f2f6ff', bg: '#24365ec4', border: '#ffffff55', stops: ['#33486fcc', '#1b2a4ccc'] },
    tool: { text: '#dbe8ff', bg: '#22335ab8', border: '#ffffff33' },
    bar: ['#8fe8ff', '#d8b8ff'],
    art: `<defs>${glow('g1', '#3d7dd9', 0.75)}${glow('g2', '#8a5fd0', 0.65)}${glow('g3', '#2aa8a0', 0.65)}<radialGradient id="bead" cx="0.34" cy="0.28" r="0.75"><stop offset="0" stop-color="#ffffff" stop-opacity="0.85"/><stop offset="0.3" stop-color="#ffffff" stop-opacity="0.14"/><stop offset="0.85" stop-color="#bfe8ff" stop-opacity="0.05"/><stop offset="1" stop-color="#ffffff" stop-opacity="0.4"/></radialGradient></defs>` +
      blob('a', 260, 160, 640, 300, 'g1') + blob('b', 1360, 260, 560, 320, 'g2') + blob('c', 820, 980, 760, 320, 'g3') +
      ([['p', 1310, 190, 96], ['q', 250, 720, 130], ['r', 980, 430, 46], ['p', 640, 160, 30], ['q', 1450, 760, 62], ['r', 120, 220, 40]] as const)
        .map(([c, x, y, r]) => `<g class="${c}"><circle cx="${x}" cy="${y}" r="${r}" fill="url(#bead)" stroke="#ffffff" stroke-opacity="0.55" stroke-width="2"/><ellipse cx="${x - r * 0.35}" cy="${y - r * 0.45}" rx="${r * 0.28}" ry="${r * 0.14}" fill="#ffffff" fill-opacity="0.65"/></g>`)
        .join(''),
    motion: drift([['a', 36, 200, 70], ['b', 44, -190, 90], ['c', 52, 170, -60], ['p', 24, -70, 90], ['q', 31, 110, -120], ['r', 19, -90, -70]]),
  },
  terminal: {
    label: 'Amber Terminal', mode: 'dark', page: '#0c0700', surfaces: ['#140c00', '#1c1100', '#261800'], text: ['#ffbe4a', '#e8a53a', '#c48d38'],
    accent: '#ffb02e', heading: '#ffd58a', font: 'mono',
    user: { text: '#1a0f00', bg: '#ffb02e', border: '#ffd58a88' },
    reply: { text: '#ffc766', bg: '#160e00f2', border: '#ffb02e66' },
    tool: { text: '#e8a53a', bg: '#100a00f2', border: '#ffb02e55' },
    bar: ['#ffb02e', '#ffd58a'],
    art: `<defs>${glow('g1', '#8a5200', 0.55)}${glow('g2', '#5a3400', 0.5)}<pattern id="scan" width="8" height="18" patternUnits="userSpaceOnUse"><rect width="8" height="6" fill="#ffb02e" fill-opacity="0.12"/></pattern></defs>` +
      blob('a', 800, 420, 900, 520, 'g1') + blob('b', 260, 900, 520, 300, 'g2') + '<rect width="1600" height="1000" fill="url(#scan)"/>' +
      '<g class="s"><rect x="0" y="-120" width="1600" height="90" fill="#ffb02e" fill-opacity="0.09"/><rect x="0" y="-60" width="1600" height="4" fill="#ffd58a" fill-opacity="0.35"/></g>' +
      '<g class="k"><rect x="1500" y="930" width="18" height="34" fill="#ffb02e" fill-opacity="0.8"/></g>',
    motion: drift([['a', 40, 90, 40], ['b', 52, 140, -50]]) + '.s{animation:s 9s linear infinite}@keyframes s{to{transform:translateY(1180px)}}.k{animation:k 1.1s steps(1) infinite}@keyframes k{50%{opacity:0}}',
  },
  candy: {
    label: 'Candy Pastel', mode: 'light', page: '#fdf2fb', surfaces: ['#fff7fd', '#fffbfe', '#ffffff'], text: ['#3b2147', '#5d4269', '#765c82'],
    accent: '#a8308a', heading: '#6a2480', font: 'sans',
    user: { text: '#2c0f3a', bg: '#ffb3d9', border: '#ff7fbf66', stops: ['#ffb0d8', '#d4bcff'] },
    reply: { text: '#34193f', bg: '#fffffff0', border: '#ffb6db' },
    tool: { text: '#14446b', bg: '#e6f6fff2', border: '#a9dbff' },
    bar: ['#e0529f', '#7c9cff'],
    art: `<defs>${glow('g1', '#ff9fce', 0.7)}${glow('g2', '#a9d8ff', 0.75)}${glow('g3', '#ffe48a', 0.65)}${glow('g4', '#c9b0ff', 0.6)}</defs>` +
      blob('a', 200, 180, 560, 320, 'g1') + blob('b', 1400, 200, 600, 330, 'g2') + blob('c', 760, 1020, 720, 300, 'g3') + blob('d', 1300, 820, 460, 300, 'g4') +
      Array.from({ length: 18 }, (_, i) => {
        const x = (i * 331 + 70) % 1560
        const y = (i * 217 + 60) % 960
        const color = ['#ff7fbf', '#8fc8ff', '#ffd34d', '#b894ff'][i % 4]

        return `<g class="${['p', 'q', 'r'][i % 3]}"><rect x="${x}" y="${y}" width="${34 + (i % 3) * 18}" height="${34 + (i % 3) * 18}" rx="${i % 2 === 0 ? 40 : 10}" fill="${color}" fill-opacity="0.6" transform="rotate(${(i * 37) % 90} ${x} ${y})"/></g>`
      }).join(''),
    motion: drift([['a', 40, 170, 60], ['b', 48, -180, 50], ['c', 56, 150, -60], ['d', 36, -120, -80], ['p', 17, 40, -70], ['q', 23, -60, 50], ['r', 29, 50, 60]]),
  },
} as unknown as Record<PremiumName, Look>

const mix = (a: string, b: string, t: number): Hex => {
  const part = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)

  return `#${[0, 1, 2].map(i => Math.round(part(a, i) * (1 - t) + part(b, i) * t).toString(16).padStart(2, '0')).join('')}`
}

export const MY_COLORS: readonly [string, string] = ['#ff6ad5', '#4ad9ff']

export const isColor = (v: string): boolean => /^#[0-9a-f]{6}$/i.test(v)

/** A whole look from two colors: dark surfaces tinted by the first, light and bubbles from both. */
export const buildMine = (first: string, second: string): Look => {
  const a = isColor(first) ? first.toLowerCase() : MY_COLORS[0]
  const b = isColor(second) ? second.toLowerCase() : MY_COLORS[1]
  const page = mix(a, '#06070b', 0.92)
  const panel = mix(a, '#0b0c12', 0.86)

  return {
    label: 'My look', mode: 'dark', page, surfaces: [mix(a, '#0a0b10', 0.89), panel, mix(a, '#101119', 0.82)], text: ['#f6f7fb', '#d3d6e4', '#b2b7ca'],
    accent: mix(a, '#ffffff', 0.35), heading: mix(b, '#ffffff', 0.55), font: 'sans',
    user: { text: '#ffffff', bg: mix(a, '#000000', 0.5), border: `${mix(b, '#ffffff', 0.4)}55`, stops: [mix(a, '#000000', 0.45), mix(b, '#000000', 0.55)] },
    reply: { text: '#eef0f8', bg: `${panel}ee`, border: `${mix(a, '#ffffff', 0.45)}44`, stops: [`${mix(a, '#12131c', 0.78)}ee`, `${mix(b, '#0b0c12', 0.9)}ee`] },
    tool: { text: '#dde1f0', bg: `${panel}ee`, border: `${b}66` },
    bar: [mix(a, '#ffffff', 0.2) as Hex, mix(b, '#ffffff', 0.2) as Hex],
    art: `<defs>${glow('g1', a, 0.62)}${glow('g2', b, 0.55)}${glow('g3', mix(a, b, 0.5), 0.45)}</defs>` + blob('a', 300, 120, 620, 300, 'g1') + blob('b', 1320, 240, 600, 280, 'g2') + blob('c', 760, 980, 760, 300, 'g3'),
    motion: drift([['a', 40, 200, 60], ['b', 48, -220, 80], ['c', 56, 140, -70]]),
  }
}

LOOKS.mine = buildMine(...MY_COLORS)

/** Points the "My look" entry at the person's two colors before anything draws or sends it. */
export const setMine = (first: string, second: string) => {
  LOOKS.mine = buildMine(first, second)
}

const MOODS: Record<'working' | 'passed' | 'failed', { color: string; strength: number; pulse: number }> = {
  working: { color: '#7fd8ff', strength: 0.34, pulse: 3.2 },
  passed: { color: '#4ee59a', strength: 0.5, pulse: 4.5 },
  failed: { color: '#ff6f61', strength: 0.48, pulse: 4.5 },
}

/** The extra light for what Claude is doing: a wide soft glow from the top that breathes. */
const STAR =
  '<defs><linearGradient id="tail" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></linearGradient></defs>' +
  '<style>.sh{animation:sh 1.8s ease-in 0.2s both}@keyframes sh{0%{transform:translate(0px,0px);opacity:0}12%{opacity:1}100%{transform:translate(900px,360px);opacity:0}}</style>' +
  '<g class="sh" opacity="0"><path d="M120 80L380 184" stroke="url(#tail)" stroke-width="5" stroke-linecap="round" transform="rotate(0 250 132)"/><circle cx="382" cy="185" r="6" fill="#ffffff"/></g>'

const CONFETTI_COLORS = ['#ff6ad5', '#4ad9ff', '#ffd166', '#4ee59a', '#b794ff']
const CONFETTI =
  `<style>.cf{animation:cf 4s cubic-bezier(0.25,0.4,0.6,1) both}@keyframes cf{from{transform:translateY(-240px)}to{transform:translateY(1120px);opacity:0.2}}</style>` +
  Array.from({ length: 60 }, (_, i) =>
    `<g class="cf" style="animation-delay:${((i % 12) * 0.09).toFixed(2)}s"><rect x="${(i * 277) % 1580 + 8}" y="${(i * 97) % 430}" width="18" height="32" rx="3" fill="${CONFETTI_COLORS[i % 5]}" transform="rotate(${(i * 47) % 180} ${(i * 277) % 1580 + 17} ${(i * 97) % 430 + 16})"/></g>`,
  ).join('')

const moodLayer = (mood: Mood, isMoving: boolean): string => {
  if (mood === 'idle') {
    return ''
  }

  if (mood === 'done') {
    return isMoving ? STAR : ''
  }

  if (mood === 'win') {
    return moodLayer('passed', isMoving) + (isMoving ? CONFETTI : '')
  }
  const m = MOODS[mood]

  return (
    `<defs>${glow('mood', m.color, m.strength)}</defs>` +
    (isMoving ? `<style>.mo{animation:mo ${m.pulse}s ease-in-out infinite}@keyframes mo{50%{opacity:0.45}}@media (prefers-reduced-motion:reduce){.mo{animation:none}}</style>` : '') +
    '<g class="mo"><ellipse cx="800" cy="0" rx="1000" ry="520" fill="url(#mood)"/></g>'
  )
}

/** A soft wash for the hour: dawn pink, day blue, dusk amber, night indigo. */
export const hourTint = (hour: number | null): string => {
  if (hour === null) {
    return ''
  }
  const [color, strength] = hour >= 5 && hour < 9 ? ['#ff9ab0', 0.34] : hour >= 9 && hour < 17 ? ['#6fb8ff', 0.24] : hour >= 17 && hour < 21 ? ['#ff9a4d', 0.34] : ['#3a2a9a', 0.36]

  return `<defs>${glow('hour', String(color), Number(strength))}</defs><ellipse cx="800" cy="1000" rx="1200" ry="720" fill="url(#hour)"/>`
}

export const PREMIUM_NAMES = Object.keys(LOOKS) as PremiumName[]

export const isPremium = (name: string): name is PremiumName => (PREMIUM_NAMES as string[]).includes(name)

/** The backdrop drawing. Still: the same picture with nothing moving. */
export const scene = (name: PremiumName, isMoving: boolean, mood: Mood = 'idle', hour: number | null = null, layer = ''): string => {
  const look = LOOKS[name]
  const style = isMoving ? `<style>${look.motion}@media (prefers-reduced-motion:reduce){*{animation:none}}</style>` : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice">${style}<rect width="1600" height="1000" fill="${look.page}"/>${look.art}${layer}${hourTint(hour)}${moodLayer(mood, isMoving)}</svg>`
}

export const premiumColors = (name: PremiumName) => {
  const l = LOOKS[name]
  const half = {
    roles:
      l.mode === 'dark'
        ? { accent: l.accent, danger: '#ff9a9a' as Hex, success: '#7fe0b0' as Hex, warning: '#ffd38a' as Hex, pro: '#c3a6ff' as Hex }
        : { accent: l.accent, danger: '#a8261c' as Hex, success: '#2f6b3a' as Hex, warning: '#835200' as Hex, pro: '#5b3a8c' as Hex },
    gray: {
      anchors: { 'surface-0': l.page, 'surface-1': l.surfaces[0], 'surface-2': l.surfaces[1], 'surface-3': l.mode === 'dark' ? l.surfaces[2] : l.surfaces[1], 'text-primary': l.text[0], 'text-secondary': l.text[1], 'text-muted': l.text[2] },
    },
  }

  return makeColors({ label: l.label, roles: half.roles, ...(l.mode === 'dark' ? { dark: half } : { light: half }) })
}

const SIZES = { small: [15, 24], medium: [17, 27], large: [20, 31] } as const
const GLASS = { clear: { blur: 4, opacity: 0.1 }, frosted: { blur: 14, opacity: 0.26 }, solid: { blur: 28, opacity: 0.7 } } as const

export const premiumStyle = (name: PremiumName, o: LookOptions): ThemeStyle => {
  const l = LOOKS[name]
  const [fontSize, lineHeight] = SIZES[o.size]
  const isSoft = o.corners === 'soft' && name !== 'midnightpro' && name !== 'editorial' && name !== 'terminal'
  const radius = isSoft ? 18 : name === 'terminal' ? 2 : o.corners === 'soft' ? 8 : 3
  const shadow = { x: 0, y: 10, blur: 28, color: l.mode === 'dark' ? '#02041066' : '#3a2a1022' } as const

  return {
    Text: { fontFamily: [l.font], fontSize, lineHeight },
    Heading: { color: l.heading, fontWeight: 'semibold' },
    UserMessage: {
      color: l.user.text,
      backgroundColor: l.user.bg,
      ...(l.user.stops === undefined ? { borderColor: l.user.border, borderWidth: 1 } : { fill: { gradient: { angle: 120, stops: l.user.stops } } }),
      ...(l.user.italic === true ? { italic: true } : {}),
      radius: isSoft ? [20, 20, 6, 20] : radius,
      paddingX: 18,
      paddingY: 12,
      shadow,
    },
    AssistantMessage: {
      color: l.reply.text,
      backgroundColor: l.reply.bg,
      ...(l.reply.stops === undefined ? {} : { fill: { gradient: { angle: 160, stops: l.reply.stops } } }),
      borderColor: l.reply.border,
      borderWidth: 1,
      radius,
      paddingX: 18,
      paddingY: 14,
      shadow,
    },
    ToolUse: { color: l.tool.text, fontFamily: ['mono'], backgroundColor: l.tool.bg, borderColor: l.tool.border, borderWidth: 1, radius, paddingX: 14, paddingY: 8 },
  }
}

export const premiumTheme = (name: PremiumName, o: LookOptions): ThemeSetArgs => ({
  colors: premiumColors(name).theme,
  overrideColorScheme: LOOKS[name].mode,
  // bubbles, candies and screen lines vanish under heavy frosting, so those looks are frosted only lightly
  backdrop: { scene: name, glass: { ...GLASS[o.glass], ...(name === 'terminal' ? { blur: 1 } : name === 'glass' || name === 'candy' ? { blur: Math.min(GLASS[o.glass].blur, 4) } : {}), tint: LOOKS[name].page } },
})

const SEGMENTS = 10

/** The step bar in the look's own colors, drawn as one small picture. */
export const stepBar = (name: PremiumName, done: number, total: number): { source: string; width: number; height: number } => {
  const l = LOOKS[name]
  const count = Math.max(2, Math.min(SEGMENTS, total))
  const filled = Math.max(0, Math.min(count, total <= SEGMENTS ? done : Math.floor((done / total) * SEGMENTS)))
  const width = 320
  const each = (width - (count - 1) * 4) / count
  const track = l.mode === 'dark' ? '#ffffff' : '#000000'
  const cells = Array.from({ length: count }, (_, i) =>
    `<rect x="${(i * (each + 4)).toFixed(1)}" y="0" width="${each.toFixed(1)}" height="6" rx="3" fill="${i < filled ? 'url(#g)' : track}" fill-opacity="${i < filled ? '1' : '0.16'}"/>`,
  ).join('')

  return {
    source: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} 6" width="${width}" height="6"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${width}" y2="0"><stop offset="0" stop-color="${l.bar[0]}"/><stop offset="1" stop-color="${l.bar[1]}"/></linearGradient></defs>${cells}</svg>`,
    width,
    height: 6,
  }
}
