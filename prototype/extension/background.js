// Service worker: owns the offscreen document and remembers which tab is
// being processed. Audio itself can't run here (no Web Audio in workers),
// so it runs in offscreen.html.

const OFFSCREEN_URL = "offscreen.html";

async function ensureOffscreen() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
    documentUrls: [chrome.runtime.getURL(OFFSCREEN_URL)],
  });
  if (contexts.length > 0) return;
  await chrome.offscreen.createDocument({
    url: OFFSCREEN_URL,
    reasons: ["USER_MEDIA"],
    justification: "Process the captured tab audio with Web Audio.",
  });
}

// Closing can be triggered twice at once (tab closed + capture ended both
// fire when a tab goes away). Share one close and treat "already closed"
// as success, so cleanup is safe to run any number of times.
let closing = null;

function closeOffscreen() {
  if (!closing) {
    closing = (async () => {
      try {
        const contexts = await chrome.runtime.getContexts({
          contextTypes: ["OFFSCREEN_DOCUMENT"],
        });
        if (contexts.length > 0) await chrome.offscreen.closeDocument();
      } catch (err) {
        if (!String(err).includes("No current offscreen document")) throw err;
      } finally {
        closing = null;
      }
    })();
  }
  return closing;
}

async function handle(msg) {
  switch (msg.type) {
    case "start": {
      await ensureOffscreen();
      const reply = await chrome.runtime.sendMessage({
        target: "offscreen",
        type: "start",
        streamId: msg.streamId,
        settings: msg.settings,
      });
      if (!reply || !reply.ok) {
        await closeOffscreen();
        return reply || { ok: false, error: "Offscreen document did not answer." };
      }
      await chrome.storage.session.set({ activeTabId: msg.tabId });
      return { ok: true };
    }
    case "stop":
    case "captureEnded": {
      await chrome.storage.session.remove("activeTabId");
      await closeOffscreen();
      return { ok: true };
    }
    case "status": {
      const { activeTabId } = await chrome.storage.session.get("activeTabId");
      return { ok: true, activeTabId: activeTabId ?? null };
    }
    default:
      return { ok: false, error: `Unknown message: ${msg.type}` };
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.target !== "background") return false;
  handle(msg)
    .then(sendResponse)
    .catch((err) => sendResponse({ ok: false, error: String(err) }));
  return true; // keep the channel open for the async reply
});

// If the processed tab closes, release everything.
chrome.tabs.onRemoved.addListener(async (tabId) => {
  try {
    const { activeTabId } = await chrome.storage.session.get("activeTabId");
    if (tabId === activeTabId) await handle({ type: "stop" });
  } catch (err) {
    console.error("Cleanup after tab close failed:", err);
  }
});
