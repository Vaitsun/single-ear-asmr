// Offscreen document: captures the tab's audio stream and plays it back
// through the side-fold graph. Capturing a tab mutes it for the user, so
// this playback is what you hear.

let session = null; // { ctx, stream, graph }

async function start(streamId, settings) {
  await stop();
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      mandatory: {
        chromeMediaSource: "tab",
        chromeMediaSourceId: streamId,
      },
    },
  });
  // "playback" favours smooth audio over low latency: fine for ASMR.
  const ctx = new AudioContext({ latencyHint: "playback" });
  const source = ctx.createMediaStreamSource(stream);
  const graph = SideFold.createFoldGraph(ctx, source, ctx.destination);
  graph.update(settings, { immediate: true });

  for (const track of stream.getAudioTracks()) {
    track.addEventListener("ended", () => {
      stop();
      chrome.runtime.sendMessage({ target: "background", type: "captureEnded" });
    });
  }
  session = { ctx, stream, graph };
}

async function stop() {
  if (!session) return;
  const { ctx, stream, graph } = session;
  session = null;
  graph.disconnect();
  stream.getTracks().forEach((t) => t.stop());
  await ctx.close();
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.target !== "offscreen") return false;
  (async () => {
    switch (msg.type) {
      case "start":
        await start(msg.streamId, msg.settings);
        return { ok: true };
      case "settings":
        if (session) session.graph.update(msg.settings);
        return { ok: true, running: Boolean(session) };
      default:
        return { ok: false, error: `Unknown message: ${msg.type}` };
    }
  })()
    .then(sendResponse)
    .catch((err) => sendResponse({ ok: false, error: String(err) }));
  return true;
});
