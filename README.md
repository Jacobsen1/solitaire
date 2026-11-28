# solitaire
A Solitaire game made in React.

Live: https://jacobsen1.github.io/solitaire

## Stack
React 19 · TypeScript 7 · Vite 8 · MUI 9 · Redux Toolkit 2 · react-dnd 16 · Playwright

## Development
Requires Node.js 22.12+ (CI uses the version in `.nvmrc`).

```sh
npm install
npm run dev        # http://localhost:3000/solitaire/
npm run build      # type-check + production build to build/
npm run preview    # serve the production build on http://localhost:4317/solitaire/
npm run deploy     # publish build/ to GitHub Pages (gh-pages branch)
```

## UI tests
```sh
npx playwright install chromium   # first time only
npm test                          # builds, serves and runs the Playwright suite
npx playwright show-report
```

Tests use a seeded `Math.random`, so the deal is the same on every run (`tests/fixtures.ts`).
The test plan lives in `specs/`.

The Playwright test agents (planner / generator / healer) are set up for Claude Code in
`.claude/agents/`, with the Playwright MCP server in `.mcp.json` (`npx playwright init-agents --loop=claude`).

## Game hub (Module Federation)

solitaire is also a Module Federation remote for the game hub. `npm run build`
emits `build/remoteEntry.js`, exposing `./mount` (a `mount(el, ctx)` function
that returns an unmount function). `npm run preview` serves it with CORS on port
5003, from the root. `npm run deploy` still publishes to GitHub Pages under
`/solitaire/` (predeploy sets `VITE_BASE=/solitaire/`).

### Daily challenge

When the hub starts the game from "Dagens utfordring" it passes `ctx.daily`
(`{ date, seed }`, hub SDK 0.3.0; read in `src/daily.ts` since the game pins
SDK 0.1.0). The deal then comes from `mulberry32(seed)` instead of
Math.random, so everyone gets the same deal that day; "New game" deals it
again. A "Daily <date>" badge shows, and scores are saved and listed with the
variant `daily-<date>`. Tests inject a daily as `window.__gameHubDaily`.
