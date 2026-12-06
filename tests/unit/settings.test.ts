// Unit tests for settings validation, designed with input space partitioning.
//
// Each characteristic (input shape, enabled, pillowEar, distance/pillowLevel)
// is split into blocks of inputs that should behave the same way.
// Each block gets at least one test (Each Choice coverage), plus boundaries.

import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, clamp01, normalizeSettings } from "../../src/core/settings";

describe("normalizeSettings: input shape", () => {
  // Blocks: missing, null, primitive, array, empty object, full valid object
  it.each([
    ["undefined", undefined],
    ["null", null],
    ["number", 42],
    ["string", "enabled"],
    ["array", [true, "right", 1]],
    ["empty object", {}],
  ])("%s -> all defaults", (_label, input) => {
    expect(normalizeSettings(input)).toEqual(DEFAULT_SETTINGS);
  });

  it("fully valid object is returned unchanged", () => {
    const valid = { enabled: false, pillowEar: "right", distance: 0.3, pillowLevel: 0.7 };
    expect(normalizeSettings(valid)).toEqual(valid);
  });

  it("unknown extra fields are dropped", () => {
    const result = normalizeSettings({ enabled: true, volume: 11 });
    expect(result).not.toHaveProperty("volume");
  });

  it("does not mutate its input", () => {
    const input = { distance: 5 };
    normalizeSettings(input);
    expect(input).toEqual({ distance: 5 });
  });
});

describe("normalizeSettings: enabled", () => {
  // Blocks: true, false, non-boolean
  it.each([true, false])("boolean %s is kept", (value) => {
    expect(normalizeSettings({ enabled: value }).enabled).toBe(value);
  });

  // REGRESSION (prototype defect D-005): the prototype used Boolean(value),
  // which coerced wrong types instead of rejecting them: 0, null and ""
  // silently turned the effect OFF. Verified: restoring Boolean() makes the
  // "number 0" and "null" cases fail. The "string 'false'" case does NOT
  // detect it (Boolean("false") === true === default), but it stays as a
  // partition block of its own.
  it.each([
    ["string 'false'", "false"],
    ["number 0", 0],
    ["number 1", 1],
    ["null", null],
  ])("non-boolean (%s) falls back to the default", (_label, value) => {
    expect(normalizeSettings({ enabled: value }).enabled).toBe(DEFAULT_SETTINGS.enabled);
  });
});

describe("normalizeSettings: pillowEar", () => {
  // Blocks: "left", "right", other string, wrong case, non-string
  it.each(["left", "right"] as const)("%s is kept", (ear) => {
    expect(normalizeSettings({ pillowEar: ear }).pillowEar).toBe(ear);
  });

  it.each([
    ["other string", "center"],
    ["wrong case", "Right"],
    ["empty string", ""],
    ["number", 1],
  ])("%s falls back to the default", (_label, value) => {
    expect(normalizeSettings({ pillowEar: value }).pillowEar).toBe(DEFAULT_SETTINGS.pillowEar);
  });
});

describe.each(["distance", "pillowLevel"] as const)("normalizeSettings: %s", (field) => {
  // Blocks: below range, lower bound, inside, upper bound, above range,
  // non-finite number, wrong type
  it.each([
    ["below range", -0.5, 0],
    ["just below 0", -Number.EPSILON, 0],
    ["lower bound", 0, 0],
    ["inside", 0.42, 0.42],
    ["upper bound", 1, 1],
    ["just above 1", 1 + Number.EPSILON, 1],
    ["far above range", 1e9, 1],
  ])("%s (%d) -> %d", (_label, value, expected) => {
    expect(normalizeSettings({ [field]: value })[field]).toBe(expected);
  });

  it.each([
    ["NaN", Number.NaN],
    ["Infinity", Number.POSITIVE_INFINITY],
    ["-Infinity", Number.NEGATIVE_INFINITY],
    ["numeric string", "0.5"],
    ["boolean", true],
  ])("%s falls back to the default", (_label, value) => {
    expect(normalizeSettings({ [field]: value })[field]).toBe(DEFAULT_SETTINGS[field]);
  });
});

describe("clamp01", () => {
  it("returns the fallback for non-finite input", () => {
    expect(clamp01(Number.NaN, 0.25)).toBe(0.25);
  });

  it("negative zero is treated as zero", () => {
    expect(clamp01(-0, 1)).toBe(0);
  });
});

describe("DEFAULT_SETTINGS", () => {
  it("matches the user's preferred setup (distance 0 = near)", () => {
    expect(DEFAULT_SETTINGS).toEqual({
      enabled: true,
      pillowEar: "left",
      distance: 0,
      pillowLevel: 0,
    });
  });

  it("cannot be modified at runtime", () => {
    expect(Object.isFrozen(DEFAULT_SETTINGS)).toBe(true);
  });
});
