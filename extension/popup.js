const bundleInput = document.getElementById("bundleInput");
const statusEl = document.getElementById("status");
const saveBundleBtn = document.getElementById("saveBundleBtn");
const openUrlBtn = document.getElementById("openUrlBtn");
const autofillBtn = document.getElementById("autofillBtn");
const captureBtn = document.getElementById("captureBtn");

function setStatus(msg) {
  statusEl.textContent = msg;
}

chrome.storage.local.get(["mailvetBundle"], (res) => {
  if (res.mailvetBundle) {
    bundleInput.value = JSON.stringify(res.mailvetBundle, null, 2);
    setStatus(
      `Loaded bundle: ${res.mailvetBundle.company} — ${res.mailvetBundle.role}`
    );
  }
});

function parseBundle() {
  const raw = bundleInput.value.trim();
  if (!raw) throw new Error("Paste a MailVet bundle JSON first.");
  return JSON.parse(raw);
}

saveBundleBtn.addEventListener("click", () => {
  try {
    const bundle = parseBundle();
    chrome.storage.local.set({ mailvetBundle: bundle }, () => {
      setStatus(`Saved bundle for ${bundle.company} — ${bundle.role}`);
    });
  } catch (err) {
    setStatus(err.message);
  }
});

openUrlBtn.addEventListener("click", () => {
  try {
    const bundle = parseBundle();
    if (!bundle.applyUrl) throw new Error("Bundle has no applyUrl.");
    chrome.tabs.create({ url: bundle.applyUrl });
    setStatus(`Opened ${bundle.applyUrl}`);
  } catch (err) {
    setStatus(err.message);
  }
});

autofillBtn.addEventListener("click", async () => {
  try {
    const bundle = parseBundle();
    chrome.storage.local.set({ mailvetBundle: bundle });

    const [tab] = await chrome.tabs.query({
      active: true,
      currentWindow: true,
    });
    if (!tab?.id) throw new Error("No active tab found.");

    const response = await chrome.tabs.sendMessage(tab.id, {
      type: "MAILVET_AUTOFILL",
      bundle,
    });
    setStatus(
      response?.filledCount
        ? `Auto-filled ${response.filledCount} field(s). Review everything before clicking Submit!`
        : "No matching ATS fields detected on this page. Copy fields manually from MailVet."
    );
  } catch (err) {
    setStatus(
      err.message ||
        "Could not communicate with the active tab. Refresh the application page and try again."
    );
  }
});

captureBtn.addEventListener("click", () => {
  chrome.tabs.captureVisibleTab(null, { format: "png" }, (dataUrl) => {
    if (chrome.runtime.lastError || !dataUrl) {
      setStatus("Failed to capture screenshot.");
      return;
    }
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = `mailvet-confirmation-${Date.now()}.png`;
    a.click();
    setStatus(
      "Confirmation screenshot downloaded! Upload it in MailVet Tab 4 to send your receipt."
    );
  });
});
