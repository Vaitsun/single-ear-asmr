# Side Ear ASMR — prototype (spike)

Throwaway proof of concept. Goal: answer "does this idea work and sound OK?"
before we plan the real project. The real version will be rebuilt properly
(TypeScript, structure, Python test suite, CI).

Target: **headphones, for listeners who hear with only one ear.**

> The spike's code and popup still use its early working names: the "pillow"
> ear means the ear that can't hear, and the "open" ear is the ear that hears.
> The TypeScript rebuild uses clearer names.

## What it does

If one ear can't hear, sounds panned to that side are lost. The extension
captures the tab's audio (YouTube, Twitch, anything) and:

```
open ear   = limit(open channel + far(pillow channel))
pillow ear = limit(pillow-side volume * pillow channel)     (default 0)

far(x)  = x with level cut (up to -12 dB) and treble cut above 1.5 kHz (up to -24 dB more),
          both set by the "Pillow side sounds: near ↔ far" slider
limit   = untouched below 0.8, smoothly squeezed above it, never reaches 1.0
```

So a whisper on the side that can't hear is still heard, but quieter and
duller, as if from the far side of your head. A whisper on the open side stays exactly as it was.

Accepted limits: loudness and timing *differences between ears* can't be
recreated when only one ear hears, so no inter-ear delay is used.

## Try it (Chrome 116+)

1. Open `chrome://extensions`, turn on **Developer mode** (top right).
2. Click **Load unpacked** and pick the `prototype/extension` folder.
   After code changes, press the **reload** icon on the extension's card.
3. Open an ASMR video or Twitch stream, put on headphones.
4. Click the extension icon → choose the ear that can't hear (the "pillow" ear) → **Start on this tab**.
5. Move **Pillow side sounds: near ↔ far** while the artist switches sides.
   Toggle **Effect on** to compare with the original.

## Listening test log

| Version | Finding (from listening) | Cause | Fix |
|---|---|---|---|
| v2 | Preferred setting: pillow side sounds at 0% (near) | Taste: crossed sound should not get quieter | v2.2: default changed from 50% to 0% |
| v1 | Volume drops when effect is on | Fixed -3.5 to -6 dB cut to prevent clipping | v2: soft limiter on peaks only |
| v2 | Error "No current offscreen document" (background.js:71) | Race: tab-closed and capture-ended both run cleanup and both try to close the audio page | v2.1: shared, idempotent close; tab-close handler catches errors |
| v1 | "Head shadow" slider seemed to do nothing | Slider moved both sides in opposite directions (pillow side down, open side up), and the label was unclear | v2: slider changes only the pillow side, stronger range, renamed |

## Offline checks

`dev/fold-check.html` renders audio with `OfflineAudioContext` and checks the
numbers. v2: 10 checks, all passing, including regression checks for both v1
findings. It must be served over http (not opened as a file): point any
static server at `prototype/` and open `/dev/fold-check.html`.

## Known gaps (to turn into real tests later)

- **Centred sound gets louder.** A voice in the middle is in both channels, so
  folding adds it twice: up to +6 dB at "near", about +3.5 dB at 50%. Side
  sounds keep their volume. Needs a listening verdict: does it bother you?
- Switching the pillow ear rewires instantly and may click.
- The capture path (popup, tab capture, tab close) has only been checked by hand.
