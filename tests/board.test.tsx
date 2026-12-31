import { expect, mock, test } from 'claude-code/testing'

import { answer, newBoard, tick } from '../hooks/board'

const pane = (bodyColumns: number) =>
  ({
    plugin: 'jira-buddies',
    component: 'Pane',
    requestId: 'jira-buddies',
    props: {
      title: 'Jira Buddies',
      isFocused: false,
      bodyColumns,
      placement: 'dock',
      scroll: { offset: 0, bodyRows: 40 },
      view: {},
    },
  }) as const

const ticks = (count: number) => {
  let board = newBoard()
  for (let i = 0; i < count; i += 1) board = tick(board)

  return board
}

test('three buddies pick up three tickets, one each', () => {
  const working = ticks(1).tickets.filter(one => one.column === 'progress')

  expect(working.map(one => one.key)).toEqual(['DEMO-1', 'DEMO-2', 'DEMO-3'])
  expect(new Set(working.map(one => one.buddy)).size).toBe(3)
})

test('a stuck buddy waits for the person, then everything finishes', () => {
  const waiting = ticks(50)
  const stuck = waiting.tickets.filter(one => one.column !== 'done')
  expect(stuck.map(one => one.key)).toEqual(['DEMO-2'])
  expect(waiting.isRunning).toBe(true)

  let board = answer(waiting, 'DEMO-2', 'Yes')
  for (let i = 0; i < 20; i += 1) board = tick(board)
  expect(board.tickets.every(one => one.column === 'done')).toBe(true)
  expect(new Set(board.tickets.map(one => one.pr)).size).toBe(5)
  expect(board.isRunning).toBe(false)
})

test('the board plays, answers and pauses on every surface', async ($, on) => {
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    for (const columns of [40, 120]) {
      const ui = await $.ui.mount({ ...pane(columns), surface })
      await ui.press({ key: 'restart' })
      expect((await ui.find({ key: 'open-DEMO-1' }))?.text).toMatch(/DEMO-1/)
      await ui.press({ key: 'open-DEMO-1' })
      expect(
        await ui.find({ type: 'Text', text: /DEMO-1 activity/ }),
      ).toBeDefined()
      await ui.press({ key: 'toggle' })
      expect((await ui.find({ key: 'toggle' }))?.text).toMatch(/Resume/)
      await ui.unmount()
    }
  }
})

test('the command starts the clock and closing the pane stops it', async ($, on) => {
  const clock = mock.clock(on)
  let panes: { id: string; title: string; isShown: boolean; isFocused: boolean; isPlaced: boolean }[] = []
  on('command.register', () => ({ value: { command: 'buddies' } }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('ui.panes', () => ({ value: panes }))
  on('ui.open', () => {
    panes = [{ id: 'jira-buddies', title: 'Jira Buddies', isShown: true, isFocused: false, isPlaced: true }]

    return { value: { isPlaced: true } }
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({
    command: 'buddies',
    args: '',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 160 },
  })
  const ui = await $.ui.mount({ ...pane(120), surface: 'desktop' })
  await clock.advance(4000)

  // Two beats in, Panda is asking about DEMO-2.
  expect(await ui.find({ key: 'Yes-DEMO-2' })).toBeDefined()
  await ui.press({ key: 'Yes-DEMO-2' })
  expect(await ui.find({ key: 'Yes-DEMO-2' })).toBeUndefined()

  panes = []
  await clock.advance(60000)
  expect(await ui.find({ type: 'Text', text: /^Done \(0\)$/ })).toBeDefined()

  // Opened again, it carries on to the end.
  await $.command.run({
    command: 'buddies',
    args: '',
    origin: { kind: 'composer' },
    presentation: { isFullscreen: true, columns: 160 },
  })
  await clock.advance(60000)
  expect(await ui.find({ type: 'Text', text: /^Done \(5\)$/ })).toBeDefined()
  await ui.unmount()
})
