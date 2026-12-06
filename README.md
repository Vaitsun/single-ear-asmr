# Single Ear ASMR

A Chrome extension for people who listen to ASMR lying on their side: it moves
the audio from the ear on the pillow into the open ear, live, on YouTube, Twitch
or any tab.

> **Status:** early development. The working spike lives in [`prototype/`](prototype/);
> the real extension is being rebuilt in TypeScript with a full automated test suite.

## Project goals

- Build the extension with AI assistance.
- Verify the AI-written code with real QA techniques: unit, property-based,
  metamorphic, fuzz and end-to-end testing.
- Run every test automatically on each push with GitHub Actions.

## Development

Requires [Node.js](https://nodejs.org/) 20 or newer.

```bash
npm install        # install dependencies
npm test           # run the unit tests
npm run typecheck  # check TypeScript types
npm run check      # both of the above
```

Bugs found so far, and the tests that guard them: [docs/defect-log.md](docs/defect-log.md).

## Planned stack

TypeScript · Chrome Manifest V3 · Web Audio API · Vite · Vitest · fast-check ·
Playwright · GitHub Actions
