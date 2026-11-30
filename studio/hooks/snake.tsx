// Snake, drawn in the Games panel. It runs on the drawing side with its own clock and keys; the best score
// goes back to the hooks module, which keeps it.

import type { ClientModule } from 'claude-code'

import { boardOf, newSnake, SNAKE_MS, stepSnake, steer, typed } from './games'
import type { Snake } from './games'

type Props = { best: number }
type State = { game: Snake; posted: boolean; keys?: string[] }

const PAINT = { empty: '#1B2040', body: '#1D9E75', head: '#4FF0C8', food: '#FF7FB0' } as const

const SnakeBoard: ClientModule<Props, State> = (props, surface) => {
  const { Box, Text } = surface.elements

  if (surface.state === undefined) {
    surface.setState({ game: newSnake(), posted: false })
    surface.every(SNAKE_MS, () => {
      const now = surface.state

      if (now === undefined || !now.game.isStarted || now.game.isOver) {
        return
      }
      const game = stepSnake(now.game)
      const isEnded = game.isOver && !now.posted

      if (isEnded) {
        surface.post({ score: game.score })
      }
      surface.setState({ ...now, game, posted: now.posted || isEnded })
    })
    surface.onKey(e => {
      const now = surface.state

      if (now === undefined) {
        return
      }
      const code = typed(now.keys ?? [], e.key)

      if (code.isSecret) {
        surface.post({ secret: true })
      }
      const game = steer(now.game, e.key)
      surface.setState({ game, posted: game.isOver ? now.posted : false, keys: code.keys })
    })
  }
  const game = surface.state?.game ?? newSnake()
  const best = Math.max(props?.best ?? 0, game.score)
  // neighbouring cells of one color are drawn as one run, so a row is a few pieces
  const rows = boardOf(game).map((row, y) => {
    const runs: { kind: keyof typeof PAINT; n: number }[] = []

    for (const kind of row) {
      const last = runs[runs.length - 1]

      if (last !== undefined && last.kind === kind) {
        last.n += 1
      } else {
        runs.push({ kind, n: 1 })
      }
    }

    return (
      <Text key={`row-${y}`} mono>
        {runs.map((r, i) => (
          <Text key={`run-${y}-${i}`} backgroundColor={PAINT[r.kind]}>
            {'  '.repeat(r.n)}
          </Text>
        ))}
      </Text>
    )
  })
  const said = game.isOver ? `Game over: ${game.score}. Press Enter to play again.` : game.isStarted ? 'Arrow keys or WASD. Escape gives the keys back.' : 'Click the board, then press an arrow key.'

  return (
    <Box flexDirection="column">
      <Text weight="bold">{`Score ${game.score} · best ${best}`}</Text>
      <Box flexDirection="column" key="board">
        {rows}
      </Box>
      <Text dimColor>{said}</Text>
    </Box>
  )
}

export default SnakeBoard

