import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, Timer } from 'claude-code'

import type { Ticket } from '../types'
import { COLUMNS, activityOf, answer, buddyOf, newBoard, tick } from './board'

const PANE = 'jira-buddies'
const TITLE = 'Jira Buddies'
const TICK_MS = 2000
/** Below this many cells the columns stack instead of sitting side by side. */
const WIDE = 64
const LOG_ROWS = 6

// Change the tag when Board's fields change, so a stored older board is dropped.
const board = atom(
  { plugin: 'jira-buddies', key: 'board' } as const,
  newBoard(),
  { shape: 'board-1' },
)

let timer: Timer | undefined

function start($: EngineInterface) {
  timer ??= $.clock.every(TICK_MS, () => void beat($))
}

/** Advances the board, or stops the timer once the pane is gone. */
async function beat($: EngineInterface) {
  if ((await $.ui.panes()).some(pane => pane.id === PANE)) {
    await update($, board, tick)
  } else {
    timer?.cancel()
    timer = undefined
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'buddies',
      description: 'Show the Jira Buddies board (demo data)',
      immediate: true,
    })
    // A reload stops the timer but leaves the pane open.
    if ((await $.ui.panes()).some(pane => pane.id === PANE)) start($)

    return next(e)
  })

  on('command.run', { command: 'buddies' }, async $ => {
    const { isPlaced } = await $.ui.open({ id: PANE, title: TITLE })
    start($)

    return {
      text: isPlaced
        ? 'Jira Buddies board opened (demo data).'
        : 'Jira Buddies is open, but there is no room to show it here. Try a wider window.',
    }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Button, Text } = $.ui.resolve(e)
    const { tickets, isRunning, selected } = await read($, board)
    const isWide = e.props.bodyColumns >= WIDE
    const isFinished = tickets.every(ticket => ticket.column === 'done')
    const open = tickets.find(ticket => ticket.key === selected)

    const select = (key: string) =>
      update($, board, now => ({
        ...now,
        selected: now.selected === key ? null : key,
      }))

    const card = (ticket: Ticket) => {
      const icon = buddyOf(ticket)?.icon ?? (ticket.column === 'done' ? '✓' : '·')
      const isStuck = ticket.question !== null
      const activity = activityOf(ticket)

      return (
        <Box
          key={`card-${ticket.key}`}
          flexDirection="column"
          borderStyle="round"
          borderColor={
            isStuck
              ? 'warning'
              : ticket.key === selected
                ? 'suggestion'
                : 'promptBorder'
          }
          paddingX={1}
        >
          <Button
            key={`open-${ticket.key}`}
            plain
            label={`${icon} ${ticket.key}`}
            onPress={() => select(ticket.key)}
          />
          <Text dimColor={ticket.column === 'done'}>
            {ticket.title}
          </Text>
          {activity !== '' && (
            <Text
              color={isStuck ? 'warning' : undefined}
              dimColor={!isStuck}
            >
              {activity}
            </Text>
          )}
        </Box>
      )
    }

    return (
      <Box flexDirection="column" gap={1}>
        <Box justifyContent="space-between" gap={1}>
          <Text dimColor>Demo data, not connected to Jira</Text>
          <Box gap={1}>
            {!isFinished && (
              <Button
                key="toggle"
                hotkey="p"
                label={isRunning ? 'Pause' : 'Resume'}
                onPress={() =>
                  update($, board, now => ({
                    ...now,
                    isRunning: !now.isRunning,
                  }))
                }
              />
            )}
            <Button
              key="restart"
              hotkey="r"
              label="Restart"
              onPress={() => update($, board, () => newBoard())}
            />
          </Box>
        </Box>

        {tickets
          .filter(ticket => ticket.question !== null)
          .map(ticket => (
            <Box key={`ask-${ticket.key}`} flexDirection="column">
              <Text color="warning">
                {buddyOf(ticket)?.icon} {ticket.key}: {ticket.question}
              </Text>
              <Box gap={1}>
                {['Yes', 'No'].map(reply => (
                  <Button
                    key={`${reply}-${ticket.key}`}
                    label={reply}
                    onPress={() =>
                      update($, board, now => answer(now, ticket.key, reply))
                    }
                  />
                ))}
              </Box>
            </Box>
          ))}

        <Box flexDirection={isWide ? 'row' : 'column'} gap={1}>
          {COLUMNS.map(column => {
            const cards = tickets.filter(one => one.column === column.id)

            return (
              <Box
                key={`column-${column.id}`}
                flexDirection="column"
                width={isWide ? '24%' : '100%'}
              >
                <Text weight="semibold">
                  {column.title} ({cards.length})
                </Text>
                {cards.map(card)}
              </Box>
            )
          })}
        </Box>

        {open !== undefined && (
          <Box flexDirection="column">
            <Text weight="semibold">{open.key} activity</Text>
            {open.log.length === 0 && <Text dimColor>Not started yet.</Text>}
            {open.log.slice(-LOG_ROWS).map(line => (
              <Text dimColor>{line}</Text>
            ))}
          </Box>
        )}
      </Box>
    )
  })
}
