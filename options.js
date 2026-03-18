document.addEventListener("DOMContentLoaded", () => {
  const apiKeyInput = document.getElementById("apiKey");
  const geminiModel = document.getElementById("geminiModel");
  const displayMode = document.getElementById("displayMode");
  const saveButton = document.getElementById("save");
  const status = document.getElementById("status");

  chrome.storage.sync.get(["geminiApiKey", "geminiModel", "displayMode"], (data) => {
    if (data.geminiApiKey) apiKeyInput.value = data.geminiApiKey;
    if (data.geminiModel) geminiModel.value = data.geminiModel;
    if (data.displayMode) displayMode.value = data.displayMode;
  });

  saveButton.addEventListener("click", () => {
    const key = apiKeyInput.value.trim();
    if (!key) {
      status.textContent = "Please enter an API key.";
      status.style.color = "#c00";
      return;
    }
    chrome.storage.sync.set({
      geminiApiKey: key,
      geminiModel: geminiModel.value,
      displayMode: displayMode.value,
    }, () => {
      status.textContent = "Saved!";
      status.style.color = "#1a8a1a";
      setTimeout(() => { status.textContent = ""; }, 2000);
    });
  });
});
