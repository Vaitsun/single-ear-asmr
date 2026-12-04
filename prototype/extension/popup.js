// Popup: settings UI + start/stop. Settings are saved in chrome.storage
// (the offscreen document can't access storage, so we pass them along).

const $ = (id) => document.getElementById(id);
let activeTabId = null;
let thisTabId = null;

function readForm() {
  return SideFold.normalizeSettings({
    enabled: $("enabled").checked,
    pillowEar: document.querySelector('input[name="pillowEar"]:checked')?.value,
    distance: $("distance").value / 100,
    pillowLevel: $("pillowLevel").value / 100,
  });
}

function writeForm(s) {
  $("enabled").checked = s.enabled;
  document.querySelector(`input[name="pillowEar"][value="${s.pillowEar}"]`).checked = true;
  $("distance").value = Math.round(s.distance * 100);
  $("pillowLevel").value = Math.round(s.pillowLevel * 100);
  showValues(s);
}

function showValues(s) {
  $("distanceVal").textContent = `${Math.round(s.distance * 100)}%`;
  $("pillowVal").textContent = `${Math.round(s.pillowLevel * 100)}%`;
}

function setStatus(text) {
  $("status").textContent = text;
}

function renderButton() {
  const running = activeTabId !== null;
  $("toggle").textContent = running
    ? activeTabId === thisTabId ? "Stop" : "Stop (running on another tab)"
    : "Start on this tab";
}

async function onSettingsChanged() {
  const s = readForm();
  showValues(s);
  await chrome.storage.local.set({ settings: s });
  // Live update if audio is running; ignore "no receiver" when it isn't.
  chrome.runtime
    .sendMessage({ target: "offscreen", type: "settings", settings: s })
    .catch(() => {});
}

async function toggle() {
  setStatus("");
  if (activeTabId !== null) {
    await chrome.runtime.sendMessage({ target: "background", type: "stop" });
    activeTabId = null;
    renderButton();
    return;
  }
  try {
    const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: thisTabId });
    const reply = await chrome.runtime.sendMessage({
      target: "background",
      type: "start",
      tabId: thisTabId,
      streamId,
      settings: readForm(),
    });
    if (!reply?.ok) throw new Error(reply?.error || "Start failed");
    activeTabId = thisTabId;
    setStatus("Running. Audio now comes through the extension.");
  } catch (err) {
    setStatus(`Could not start: ${err.message}`);
  }
  renderButton();
}

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  thisTabId = tab?.id ?? null;

  const { settings } = await chrome.storage.local.get("settings");
  writeForm(SideFold.normalizeSettings(settings));

  const status = await chrome.runtime.sendMessage({ target: "background", type: "status" });
  activeTabId = status?.activeTabId ?? null;
  renderButton();

  document.querySelectorAll("input").forEach((el) =>
    el.addEventListener("input", onSettingsChanged)
  );
  $("toggle").addEventListener("click", toggle);
}

init();
