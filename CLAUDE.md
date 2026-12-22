# durebak

Why this exists: [slice 3](https://github.com/geumul/byeori/issues/10). It's the second of two apps on top of
[sallimmang](https://github.com/geumul/sallimmang), built to find out where sallimmang gets in the way. The
[geumul handbook](https://github.com/geumul/byeori/blob/main/CLAUDE.md) applies here too.

## The rule

Talk to sallimmang the way a stranger would: its README, a token, the API. No reading its source to find out how
something behaves, no opening its database, no change over there to make this easier. When it gets in the way, work around it here
and write it in `HOLES.md`: what you wanted, what you did instead, what it cost.

## Stack

- TypeScript on Node 24, run directly, no build. `node:http`, `node:test`, no runtime dependencies.
- Works without JavaScript in the browser.
- Nothing is stored here. Not a cache either: every page asks sallimmang.
- HTML goes through the template helper in `src/html.ts`.
- When sallimmang can't be reached the page says so. Never an empty shelf instead.

## Working here

- One change per pull request, linked to its issue. Branches: `<your-name>/<short-topic>`.
- One approval from a colleague, then either of you merges. Tests pass first.
- No new features until both lists are on byeori#10. A history, reservations and reminders all sound reasonable. No.
