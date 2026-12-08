# Single Ear ASMR

An accessibility Chrome extension for people who hear with only one ear, for
example people with single-sided deafness or hearing loss in one ear.

ASMR and many other videos place sounds in the left or right channel on purpose.
If one ear can't hear, everything panned to that side is lost. Single Ear ASMR
moves that audio into the ear that hears, live, on YouTube, Twitch or any tab,
and keeps a sense of which side each sound came from.

> **Note:** this is a student portfolio project, not a medical device. It has
> not yet been tested with users who have hearing loss.

> **Status:** early development. The working spike lives in [`prototype/`](prototype/);
> the real extension is being rebuilt in TypeScript with a full automated test suite.

## How it differs from "mono audio"

Windows, macOS, Android and iOS have a *mono audio* setting that sends the same
mix to both ears. This extension instead:

- works on one browser tab, without changing system settings;
- lets you choose which ear hears;
- can make sounds from the other side quieter and more muffled, so direction
  is still noticeable instead of everything sounding centred.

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
