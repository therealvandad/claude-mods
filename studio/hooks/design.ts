// The one look every studio drawing shares: colors, type sizes, corners, width and the panel frame.

export const INK = {
  ground: '#0D1020',
  card: '#171B30',
  track: '#252A47',
  raised: '#2E3560',
  text: '#F4F6FF',
  sub: '#C3CAE6',
  muted: '#7C83A6',
  teal: '#4FF0C8',
  blue: '#6AA8FF',
  violet: '#C58BFF',
  pink: '#FF7FB0',
  gold: '#FFD36A',
  coral: '#FF8F5F',
} as const

/** Title, heading, label and note sizes. */
export const SIZE = { title: 36, heading: 22, label: 14, note: 12 } as const

/** Panels and banners are this wide; a chart with many values grows. */
export const PANEL_WIDTH = 360
export const PAD = 16
/** Where the content card starts under a panel's heading. */
export const CONTENT_TOP = 76

export const FONT = 'font-family="-apple-system, Segoe UI, sans-serif"'

export const esc = (s: string): string =>
  s
    .replace(/[\u0000-\u001f\ud800-\udfff]/gu, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

/** Text cut to fit, with an ellipsis. */
export const fit = (s: string, most: number): string => (s.length > most ? `${s.slice(0, Math.max(1, most - 1))}…` : s)

export const text = (x: number, y: number, size: number, color: string, said: string, extra = ''): string =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${FONT} ${extra}>${said}</text>`

/** The accent gradient as a paint server named `${id}a`. */
export const accent = (id: string, vertical = false): string =>
  `<linearGradient id="${id}a" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}"><stop offset="0" stop-color="${INK.teal}"/><stop offset="0.55" stop-color="${INK.blue}"/><stop offset="1" stop-color="${INK.violet}"/></linearGradient>`

/**
 * The ground every panel stands on: rounded, clipped, a soft glow that drifts while movement is on,
 * the accent stripe along the top and, when given, a colored border.
 */
export const frame = (id: string, width: number, height: number, opts: { isMoving: boolean; glow?: string; border?: string }): string => {
  const glow = opts.glow ?? '#7F77DD'
  const drift = opts.isMoving ? `<animate attributeName="cx" values="${width - 50};60;${width - 50}" dur="13s" repeatCount="indefinite"/>` : ''

  return [
    `<defs><clipPath id="${id}c"><rect width="${width}" height="${height}" rx="16"/></clipPath>`,
    `<radialGradient id="${id}g"><stop offset="0" stop-color="${glow}" stop-opacity="0.5"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient>`,
    `${accent(id)}${accent(`${id}v`, true)}</defs>`,
    `<g clip-path="url(#${id}c)"><rect width="${width}" height="${height}" fill="${INK.ground}"/><circle cx="${width - 50}" cy="10" r="160" fill="url(#${id}g)">${drift}</circle><rect width="${width}" height="4" fill="url(#${id}a)"/></g>`,
    opts.border === undefined ? '' : `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="15" fill="none" stroke="${opts.border}" stroke-width="2"/>`,
  ].join('')
}

/** A panel's heading and the line under it, in the same place on every panel. */
export const heading = (title: string, sub: string, width = PANEL_WIDTH): string =>
  text(PAD, 40, SIZE.heading, INK.text, esc(fit(title, Math.floor((width - PAD * 2) / 12))), 'font-weight="700"') +
  (sub === '' ? '' : text(PAD, 60, SIZE.note, INK.sub, esc(fit(sub, Math.floor((width - PAD * 2) / 6.5)))))

/** The inner card that holds a panel's picture. */
export const card = (x: number, y: number, width: number, height: number): string => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="12" fill="${INK.card}"/>`

export const svg = (width: number, height: number, body: readonly string[], extra = ''): string =>
  [`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"${extra}>`, ...body, '</svg>'].join('')
