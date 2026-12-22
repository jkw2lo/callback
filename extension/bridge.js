/* Runs on the board page. Passes drafts from the extension to it, and a short list of jobs back. */
(function () {
  "use strict";

  // After the extension is updated or reloaded, the copy already in an open board is cut off from it.
  // background.js puts a fresh one in, and the old one keeps quiet.
  function connected() { try { return !!chrome.runtime.id; } catch (e) { return false; } }
  if (window.__callbackBridge && window.__callbackBridge()) return;
  window.__callbackBridge = connected;

  var pageReady = false;

  function deliver() {
    chrome.runtime.sendMessage({ type: "take-draft" }, function (answer) {
      if (chrome.runtime.lastError || !answer || !answer.draft) return;
      window.postMessage({ source: "callback-ext", type: "draft", draft: answer.draft }, location.origin);
    });
  }

  window.addEventListener("message", function (e) {
    if (e.source !== window || e.origin !== location.origin || !e.data) return;
    if (e.data.source !== "callback-page" || !connected()) return;
    if (e.data.type === "ready") {
      pageReady = true;
      deliver();
    }
    if (e.data.type === "jobs") chrome.runtime.sendMessage({ type: "board-jobs", jobs: e.data.jobs });
    if (e.data.type === "saved") chrome.runtime.sendMessage({ type: "board-saved", saved: e.data.saved });
  });

  chrome.runtime.onMessage.addListener(function (message) {
    if (message && message.type === "draft-ready" && pageReady) deliver();
  });

  // Whichever loads second gets the other's attention: the page answers this with "ready"
  window.postMessage({ source: "callback-ext", type: "hello" }, location.origin);
})();
