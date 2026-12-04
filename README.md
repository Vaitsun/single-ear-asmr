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

## Planned stack

TypeScript · Chrome Manifest V3 · Web Audio API · Vite · Vitest · fast-check ·
Playwright · GitHub Actions
