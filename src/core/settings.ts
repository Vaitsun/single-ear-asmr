// User settings: the shape, the defaults, and how untrusted input is cleaned.
//
// Settings arrive from places we don't fully control (saved storage from an
// older version, messages between extension pages), so every value is
// checked. Rule: a value of the wrong TYPE falls back to the default;
// a number of the right type but out of range is clamped to [0, 1].

export type Ear = "left" | "right";

export interface Settings {
  /** false = play the original audio untouched (bypass). */
  enabled: boolean;
  /** The ear that can't hear (or hears less); the other ear is the "hearing" ear. */
  affectedEar: Ear;
  /** How sounds from the affected side are moved: 0 = near (unchanged), 1 = far (quiet + muffled). */
  distance: number;
  /** 0..1: how much sound is still played in the affected-side earcup (for partial hearing loss). */
  affectedLevel: number;
}

export const DEFAULT_SETTINGS: Readonly<Settings> = Object.freeze({
  enabled: true,
  affectedEar: "left",
  distance: 0,
  affectedLevel: 0,
});

/** Clamp a finite number into [0, 1]. Non-finite numbers return `fallback`. */
export function clamp01(value: number, fallback: number): number {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(1, Math.max(0, value));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readUnit(value: unknown, fallback: number): number {
  return typeof value === "number" ? clamp01(value, fallback) : fallback;
}

/** Turn any input into valid Settings. Never throws. */
export function normalizeSettings(input: unknown): Settings {
  const raw = isRecord(input) ? input : {};
  return {
    enabled: typeof raw.enabled === "boolean" ? raw.enabled : DEFAULT_SETTINGS.enabled,
    affectedEar:
      raw.affectedEar === "left" || raw.affectedEar === "right"
        ? raw.affectedEar
        : DEFAULT_SETTINGS.affectedEar,
    distance: readUnit(raw.distance, DEFAULT_SETTINGS.distance),
    affectedLevel: readUnit(raw.affectedLevel, DEFAULT_SETTINGS.affectedLevel),
  };
}
