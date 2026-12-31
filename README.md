# Jira Buddies

A Claude Code plugin that shows agents ("buddies") working Jira tickets on a
live board beside the chat.

**Prototype:** the board runs on scripted demo data. It does not connect to
Jira or start real agents yet.

## Try it

From a clone of this repository:

```bash
claude --plugin-dir .
```

Then run `/buddies`. Three buddies pick up tickets and move them across the
board. One gets stuck and waits for your answer. Select a ticket to see its
activity.

## Layout

- `hooks/register.tsx`: the `/buddies` command, the pane and its timer
- `hooks/board.ts`: demo tickets and the rules that move them
- `types/index.d.ts`: the board's state
- `tests/`: run with `claude plugin test .`

## Next

1. Read a real Jira board
2. Run one real agent on one ticket, moving it as the work progresses
3. Run several agents in parallel, with blocked and retry handling
