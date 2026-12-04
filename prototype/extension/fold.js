// Side-fold audio graph (prototype v2).
//
// Idea: when you lie on one side, the ear on the pillow can't hear well.
// We move that ear's channel into the open ear, through a "head shadow"
// (quieter + treble cut), so sounds from the pillow side still feel like
// they come from the far side of your head.
//
//   open ear out   = limit(open_in + shadow(pillow_in))
//   pillow ear out = limit(pillowLevel * pillow_in)
//
// v2 changes (from listening test feedback):
// - The "distance" slider changes ONLY the pillow-side sound. The open side
//   always passes at its original volume (v1 scaled it, which hid the effect
//   and made everything quieter).
// - Instead of a fixed volume cut, a soft limiter only touches peaks above
//   0.8, so normal audio keeps its original loudness and output never
//   exceeds 1.0.
// - Setting changes ramp smoothly to avoid clicks.
//
// No inter-ear delay: with one ear listening it can't create direction,
// and summing a delayed copy causes comb filtering.
//
// Classic script (not a module) so it loads in extension pages without a build.

(function (global) {
  "use strict";

  const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    pillowEar: "left", // "left" | "right": the ear lying on the pillow
    distance: 0, // 0 = pillow side sounds near, 1 = far (quiet + muffled). User preference: near.
    pillowLevel: 0, // 0..1, how much sound stays in the pillow-side cup
  });

  // Head-shadow mapping at distance = 1.
  const SHELF_FREQ_HZ = 1500;
  const MAX_SHELF_CUT_DB = 24; // extra treble cut
  const MAX_LEVEL_CUT_DB = 12; // overall level cut

  // Soft limiter: linear up to KNEE, then curves smoothly toward 1.0.
  const LIMIT_KNEE = 0.8;
  const LIMIT_INPUT_RANGE = 2; // sum of two full-scale channels
  const RAMP_SECONDS = 0.015;

  function clamp01(x) {
    const n = Number(x);
    if (!Number.isFinite(n)) return 0;
    return Math.min(1, Math.max(0, n));
  }

  function normalizeSettings(input) {
    const s = Object.assign({}, DEFAULT_SETTINGS, input || {});
    return {
      enabled: Boolean(s.enabled),
      pillowEar: s.pillowEar === "right" ? "right" : "left",
      distance: clamp01(s.distance),
      pillowLevel: clamp01(s.pillowLevel),
    };
  }

  function dbToGain(db) {
    return Math.pow(10, db / 20);
  }

  // Derived numbers for a given setting. Pure function: easy to unit test.
  function computeParams(settings) {
    const s = normalizeSettings(settings);
    return {
      openIndex: s.pillowEar === "left" ? 1 : 0,
      pillowIndex: s.pillowEar === "left" ? 0 : 1,
      shelfGainDb: -MAX_SHELF_CUT_DB * s.distance,
      foldGain: dbToGain(-MAX_LEVEL_CUT_DB * s.distance),
      pillowLevel: s.pillowLevel,
    };
  }

  // The limiter's transfer function, in real signal units. Pure, testable.
  function softLimit(v) {
    const a = Math.abs(v);
    if (a <= LIMIT_KNEE) return v;
    const room = 1 - LIMIT_KNEE;
    return Math.sign(v) * (LIMIT_KNEE + room * Math.tanh((a - LIMIT_KNEE) / room));
  }

  // WaveShaper only reads input in [-1, 1], so we scale down by
  // LIMIT_INPUT_RANGE before it and bake the scale back into the curve.
  function makeLimiterCurve(points = 8193) {
    const curve = new Float32Array(points);
    for (let i = 0; i < points; i++) {
      const x = (i / (points - 1)) * 2 - 1;
      curve[i] = softLimit(x * LIMIT_INPUT_RANGE);
    }
    return curve;
  }

  // Build the processing graph between `source` and `destination`.
  // Returns { update(settings, { immediate }), disconnect() }.
  function createFoldGraph(ctx, source, destination) {
    // Splitters always treat input as discrete channels, so a mono source
    // would end up left-only. This node upmixes mono to L+R first.
    const input = new GainNode(ctx, {
      channelCount: 2,
      channelCountMode: "explicit",
      channelInterpretation: "speakers",
    });
    const splitter = new ChannelSplitterNode(ctx, { numberOfOutputs: 2 });
    const merger = new ChannelMergerNode(ctx, { numberOfInputs: 2 });

    const shelf = new BiquadFilterNode(ctx, {
      type: "highshelf",
      frequency: SHELF_FREQ_HZ,
      gain: 0,
    });
    const foldGain = new GainNode(ctx, { gain: 1 });
    const pillowGain = new GainNode(ctx, { gain: 0 });
    const openPass = new GainNode(ctx, { gain: 1 }); // fixed unity

    const limiterIn = new GainNode(ctx, { gain: 1 / LIMIT_INPUT_RANGE });
    const limiter = new WaveShaperNode(ctx, {
      curve: makeLimiterCurve(),
      oversample: "none", // keeps the linear region exact
    });

    const processedOut = new GainNode(ctx, { gain: 1 });
    const bypassOut = new GainNode(ctx, { gain: 0 });

    source.connect(input);
    input.connect(splitter);
    input.connect(bypassOut);
    bypassOut.connect(destination);
    merger.connect(limiterIn);
    limiterIn.connect(limiter);
    limiter.connect(processedOut);
    processedOut.connect(destination);

    shelf.connect(foldGain);

    function wire(p) {
      splitter.disconnect();
      openPass.disconnect();
      foldGain.disconnect();
      pillowGain.disconnect();

      splitter.connect(openPass, p.openIndex);
      splitter.connect(shelf, p.pillowIndex);
      splitter.connect(pillowGain, p.pillowIndex);

      openPass.connect(merger, 0, p.openIndex);
      foldGain.connect(merger, 0, p.openIndex);
      pillowGain.connect(merger, 0, p.pillowIndex);
    }

    function setParam(param, value, immediate) {
      const t = ctx.currentTime;
      param.cancelScheduledValues(t);
      if (immediate) param.setValueAtTime(value, t);
      else param.setTargetAtTime(value, t, RAMP_SECONDS);
    }

    let currentSide = null;

    function update(settings, options) {
      const immediate = Boolean(options && options.immediate);
      const s = normalizeSettings(settings);
      const p = computeParams(s);
      if (s.pillowEar !== currentSide) {
        // Known gap: rewiring is instant and may click. Fine for a prototype.
        wire(p);
        currentSide = s.pillowEar;
      }
      setParam(shelf.gain, p.shelfGainDb, immediate);
      setParam(foldGain.gain, p.foldGain, immediate);
      setParam(pillowGain.gain, p.pillowLevel, immediate);
      setParam(processedOut.gain, s.enabled ? 1 : 0, immediate);
      setParam(bypassOut.gain, s.enabled ? 0 : 1, immediate);
      return s;
    }

    function disconnect() {
      source.disconnect();
      processedOut.disconnect();
      bypassOut.disconnect();
    }

    update(DEFAULT_SETTINGS, { immediate: true });
    return { update, disconnect };
  }

  global.SideFold = Object.freeze({
    DEFAULT_SETTINGS,
    LIMIT_KNEE,
    normalizeSettings,
    computeParams,
    softLimit,
    createFoldGraph,
  });
})(globalThis);
