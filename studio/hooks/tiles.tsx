// 2048, drawn in the Games panel with its own keys. Scores and the secret code go back to the hooks module.

import type { ClientModule } from 'claude-code'

import { newTiles, slideTiles, typed } from './games'
import type { Tiles } from './games'

type Props = { best: number }
type State = { game: Tiles; keys: string[]; posted: boolean }

const COLORS: Record<number, string> = {
  0: '#252A47', 2: '#6AA8FF', 4: '#4FF0C8', 8: '#7FB6FF', 16: '#C58BFF', 32: '#FF7FB0', 64: '#FF8F5F',
  128: '#FFD36A', 256: '#FFB45F', 512: '#4FD68C', 1024: '#FF5F9E', 2048: '#FFFFFF',
}
const WIDE = 6

const center = (said: string) => {
  const left = Math.floor((WIDE - said.length) / 2)

  return `${' '.repeat(Math.max(0, left))}${said}`.padEnd(WIDE, ' ')
}

const TilesBoard: ClientModule<Props, State> = (props, surface) => {
  const { Box, Text } = surface.elements

  if (surface.state === undefined) {
    surface.setState({ game: newTiles(), keys: [], posted: false })
    surface.onKey(e => {
      const now = surface.state

      if (now === undefined) {
        return
      }
      const code = typed(now.keys, e.key)

      if (code.isSecret) {
        surface.post({ secret: true })
      }
      const game = slideTiles(now.game, e.key)
      const isEnded = game.isOver && !now.posted

      if (isEnded) {
        surface.post({ game: '2048', score: game.score })
      }
      surface.setState({ game, keys: code.keys, posted: game.isOver ? now.posted || isEnded : false })
    })
  }
  const game = surface.state?.game ?? newTiles()
  const best = Math.max(props?.best ?? 0, game.score)
  const rows = [0, 1, 2, 3].map(r => {
    const row = game.cells.slice(r * 4, r * 4 + 4)
    const line = (y: number, isNumber: boolean) => (
      <Text key={`t-${r}-${y}`} mono>
        {row.map((v, c) => (
          <Text key={`c-${r}-${y}-${c}`}>
            <Text backgroundColor={COLORS[v] ?? '#FFFFFF'} color="#0D1020" bold>
              {isNumber && v > 0 ? center(String(v)) : ' '.repeat(WIDE)}
            </Text>
            {c < 3 ? ' ' : ''}
          </Text>
        ))}
      </Text>
    )

    return [line(0, false), line(1, true), line(2, false), <Text key={`gap-${r}`}> </Text>]
  })
  const said = game.isOver ? `No moves left: ${game.score}. Press Enter to play again.` : 'Arrow keys or WASD slide the tiles. Escape gives the keys back.'

  return (
    <Box flexDirection="column">
      <Text weight="bold">{`Score ${game.score} · best ${best}`}</Text>
      <Box flexDirection="column" key="tiles">
        {rows.flat()}
      </Box>
      <Text dimColor>{said}</Text>
    </Box>
  )
}

export default TilesBoard
