// The demo board and the rules that move tickets along it. Pure functions, so
// a real Jira source and real agents can replace the script without the pane
// changing.
import type { Board, Column, Ticket } from '../types'

export type Buddy = { id: string; icon: string; name: string }

export const BUDDIES: readonly Buddy[] = [
  { id: 'fox', icon: '🦊', name: 'Fox' },
  { id: 'panda', icon: '🐼', name: 'Panda' },
  { id: 'octopus', icon: '🐙', name: 'Octopus' },
]

export const COLUMNS: readonly { id: Column; title: string }[] = [
  { id: 'todo', title: 'To do' },
  { id: 'progress', title: 'In progress' },
  { id: 'review', title: 'In review' },
  { id: 'done', title: 'Done' },
]

const REVIEW_TICKS = 3

type Step = string | { ask: string }

const SCRIPTS: Record<string, { title: string; steps: readonly Step[] }> = {
  'DEMO-1': {
    title: 'Fix login redirect loop',
    steps: ['reading auth.ts', 'editing auth.ts', 'running tests'],
  },
  'DEMO-2': {
    title: 'Export invoices as CSV',
    steps: [
      'reading invoices.ts',
      { ask: 'Should the CSV include voided invoices?' },
      'editing export.ts',
      'running tests',
    ],
  },
  'DEMO-3': {
    title: 'Speed up search page',
    steps: [
      'profiling search',
      'adding an index',
      'editing search.ts',
      'running tests',
      'fixing 1 failed test',
    ],
  },
  'DEMO-4': {
    title: 'Add dark mode toggle',
    steps: ['reading theme.css', 'editing Settings.tsx', 'running tests'],
  },
  'DEMO-5': {
    title: 'Retry failed webhooks',
    steps: ['reading webhooks.ts', 'editing queue.ts', 'running tests'],
  },
}

export function newBoard(): Board {
  return {
    isRunning: true,
    selected: null,
    nextPr: 101,
    tickets: Object.entries(SCRIPTS).map(([key, { title }]) => ({
      key,
      title,
      column: 'todo',
      step: 0,
      reviewed: 0,
      buddy: null,
      question: null,
      pr: null,
      log: [],
    })),
  }
}

export function buddyOf(ticket: Ticket): Buddy | undefined {
  return BUDDIES.find(one => one.id === ticket.buddy)
}

/** What a card says under its title. */
export function activityOf(ticket: Ticket): string {
  if (ticket.question !== null) return 'needs you'
  if (ticket.column === 'review') return `PR #${ticket.pr}`
  if (ticket.column === 'progress') return ticket.log.at(-1) ?? 'starting'

  return ''
}

/** Puts a ticket on its script's step `step`, or opens its PR past the end. */
function enterStep(ticket: Ticket, step: number, pr: number): Ticket {
  const next = SCRIPTS[ticket.key]?.steps[step]
  if (next === undefined) {
    return {
      ...ticket,
      column: 'review',
      pr,
      log: [...ticket.log, `opened PR #${pr}`],
    }
  }
  if (typeof next === 'string') {
    return { ...ticket, step, log: [...ticket.log, next] }
  }

  return {
    ...ticket,
    step,
    question: next.ask,
    log: [...ticket.log, `asked: ${next.ask}`],
  }
}

/** One beat of the demo: work advances, then free buddies pick up tickets. */
export function tick(board: Board): Board {
  if (!board.isRunning) return board

  let nextPr = board.nextPr
  const moved = board.tickets.map((ticket): Ticket => {
    if (ticket.column === 'progress' && ticket.question === null) {
      const after = enterStep(ticket, ticket.step + 1, nextPr)
      if (after.column === 'review') nextPr += 1

      return after
    }
    if (ticket.column === 'review') {
      const reviewed = ticket.reviewed + 1
      if (reviewed < REVIEW_TICKS) return { ...ticket, reviewed }

      return {
        ...ticket,
        reviewed,
        column: 'done',
        buddy: null,
        log: [...ticket.log, `PR #${ticket.pr} merged`],
      }
    }

    return ticket
  })

  const free = BUDDIES.filter(
    buddy => !moved.some(ticket => ticket.buddy === buddy.id),
  )
  const tickets = moved.map((ticket): Ticket => {
    if (ticket.column !== 'todo') return ticket
    const buddy = free.shift()
    if (buddy === undefined) return ticket

    return enterStep(
      {
        ...ticket,
        column: 'progress',
        buddy: buddy.id,
        log: [`${buddy.name} picked this up`],
      },
      0,
      nextPr,
    )
  })

  return {
    ...board,
    nextPr,
    tickets,
    isRunning: tickets.some(ticket => ticket.column !== 'done'),
  }
}

/** The person answers a stuck buddy, who carries on at the next beat. */
export function answer(board: Board, key: string, reply: string): Board {
  return {
    ...board,
    tickets: board.tickets.map(ticket =>
      ticket.key === key && ticket.question !== null
        ? {
            ...ticket,
            question: null,
            log: [...ticket.log, `you answered: ${reply}`],
          }
        : ticket,
    ),
  }
}
