export type Column = 'todo' | 'progress' | 'review' | 'done'

export type Ticket = {
  key: string
  title: string
  column: Column
  /** Index into the ticket's script of work; meaningful once in progress. */
  step: number
  /** Ticks spent in review. */
  reviewed: number
  /** Id of the buddy holding the ticket, or null. */
  buddy: string | null
  /** The question a stuck buddy is waiting on, or null. */
  question: string | null
  pr: number | null
  log: string[]
}

export type Board = {
  isRunning: boolean
  selected: string | null
  nextPr: number
  tickets: Ticket[]
}

declare module 'claude-code' {
  interface PluginState {
    'jira-buddies': { board: Shaped<Board> }
  }
}
