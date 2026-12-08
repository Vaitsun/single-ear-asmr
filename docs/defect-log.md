# Defect log

Bugs found in AI-written code, how they were found, and what now prevents them
from coming back. This project is built with AI assistance; this log is the
evidence of how its output was verified.

| ID | Found in | Summary | Found by | Severity | Status | Regression test |
|---|---|---|---|---|---|---|
| D-001 | prototype v1 | Effect made all audio 3.5–6 dB quieter | Manual listening test | Medium | Fixed (v2) | `prototype/dev/fold-check.html` check 3; to port |
| D-002 | prototype v1 | "Head shadow" slider seemed to do nothing | Manual listening test | High | Fixed (v2) | `prototype/dev/fold-check.html` check 4; to port |
| D-003 | prototype v2 | Uncaught "No current offscreen document" on tab close | Chrome extension error page | Low | Fixed (v2.1) | None yet: planned Playwright E2E |
| D-004 | prototype v2 | Centred voices up to +6 dB louder than side voices | Offline check numbers, while reviewing | Low | Open | None yet |
| D-005 | prototype v2 | Settings coerced wrong types (`0`, `null`, `""` turned the effect off) instead of rejecting them | Code review while porting to TypeScript | Low | Fixed (core port) | `tests/unit/settings.test.ts` "non-boolean" cases |

## Details

### D-001: Effect made all audio quieter
- **Symptom:** with the effect on, everything was noticeably quieter.
- **Cause:** to make clipping impossible, the output was scaled by a fixed `1/(1+g)`, a 3.5–6 dB cut applied all the time.
- **Fix:** removed the fixed cut and added a soft limiter that only touches peaks above 0.8.
- **Lesson:** the "no clipping" test passed, and the user still had a worse experience. Tests only check what you ask them to.

### D-002: Slider seemed to do nothing
- **Symptom:** moving the slider gave no audible change.
- **Cause:** the volume compensation moved the hearing side *up* while the other side went *down*, so the overall loudness barely changed. The label "Head shadow" was also unclear.
- **Fix:** the slider affects only the side that can't hear, has a stronger range, and is renamed "Pillow side sounds: near ↔ far" (the spike's working name for that side).

### D-003: Race condition on tab close
- **Symptom:** `Uncaught (in promise) Error: No current offscreen document` (background.js:71).
- **Cause:** closing the tab fires both "tab removed" and "capture ended". Both cleanups saw the offscreen document open and both tried to close it.
- **Fix:** one shared, idempotent close; "already closed" counts as success; the handler catches errors.
- **Retest note:** Chrome's error page keeps old errors after a reload. Clear the errors and confirm the version before retesting.

### D-004: Centred voices louder (open)
- **Cause:** a centred sound is in both channels, so folding adds it twice: +6 dB at distance 0.
- **Next step:** decide by listening whether it matters; possible fix is correlation-aware mixing.

### D-005: Wrong-typed settings coerced instead of rejected
- **Cause:** the prototype used `Boolean(value)`, so `0`, `null` and `""` silently meant "effect off".
- **Fix:** wrong types fall back to the default; out-of-range numbers are clamped.
- **Test check:** restoring `Boolean()` was confirmed to fail 2 tests. It also showed that the `"false"` test case could *not* detect this bug (`Boolean("false")` is `true`, which equals the default), so that test's comment was corrected.
