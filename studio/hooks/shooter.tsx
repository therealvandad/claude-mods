// The bug shooter, drawn in the Games panel: failed commands come down, the ship shoots them.

import type { ClientModule } from 'claude-code'

import { newShooter, SHOOTER_MS, skyOf, stepShooter, steerShip, typed } from './games'
import type { Shooter } from './games'

type Props = { best: number; labels: string[] }
type State = { game: Shooter; keys: string[]; posted: boolean }

const PAINT = { empty: '#1B2040', ship: '#1B2040', shot: '#1B2040', enemy: '#5A2430' } as const
const INK = { empty: '#1B2040', ship: '#4FF0C8', shot: '#FFD36A', enemy: '#FFB49F' } as const

const ShooterBoard: ClientModule<Props, State> = (props, surface) => {
  const { Box, Text } = surface.elements
  const labels = Array.isArray(props?.labels) ? props.labels : []

  if (surface.state === undefined) {
    surface.setState({ game: newShooter(labels), keys: [], posted: false })
    surface.every(SHOOTER_MS, () => {
      const now = surface.state

      if (now === undefined || !now.game.isStarted || now.game.isOver) {
        return
      }
      const game = stepShooter(now.game, labels)
      const isEnded = game.isOver && !now.posted

      if (isEnded) {
        surface.post({ game: 'shooter', score: game.score })
      }
      surface.setState({ ...now, game, posted: now.posted || isEnded })
    })
    surface.onKey(e => {
      const now = surface.state

      if (now === undefined) {
        return
      }
      const code = typed(now.keys, e.key)

      if (code.isSecret) {
        surface.post({ secret: true })
      }
      const game = steerShip(now.game, e.key, labels)
      surface.setState({ game, keys: code.keys, posted: game.isOver ? now.posted : false })
    })
  }
  const game = surface.state?.game ?? newShooter(labels)
  const best = Math.max(props?.best ?? 0, game.score)
  const rows = skyOf(game).map((row, y) => (
    <Text key={`sky-${y}`} mono>
      {row.map((c, x) => (
        <Text key={`s-${y}-${x}`} backgroundColor={PAINT[c.kind]} color={INK[c.kind]} bold={c.kind !== 'empty'}>
          {c.text}
        </Text>
      ))}
    </Text>
  ))
  const said = game.isOver
    ? `Game over: ${game.score}. Press Enter to play again.`
    : game.isStarted
      ? '← → move, Space shoots. Escape gives the keys back.'
      : 'Click the sky, then press ← or → to start.'

  return (
    <Box flexDirection="column">
      <Text weight="bold">{`Score ${game.score} · best ${best} · wave ${game.wave} · lives ${'♥'.repeat(game.lives)}`}</Text>
      <Box flexDirection="column" key="sky">
        {rows}
      </Box>
      <Text dimColor>{said}</Text>
    </Box>
  )
}

export default ShooterBoard
