// Send to SmartTube - background service worker
// Sends the current YouTube URL to a Home Assistant webhook so playback
// can start on the TV.

const WEBHOOK_URL = "http://homeassistant.local:8123/api/webhook/send_youtube_to_tv";
const CONTEXT_MENU_TITLE = "Send to SmartTube";
const PAGE_MENU_ID = "send-to-smarttube-page";
const LINK_MENU_ID = "send-to-smarttube-link";
const DEDUPE_WINDOW_MS = 1000;

// Matches youtube.com/watch, m.youtube.com/watch and youtu.be/<id> links.
const YOUTUBE_WATCH_PATTERN = /^https:\/\/(www\.|m\.)?youtube\.com\/watch\?.*\bv=/;
const YOUTUBE_SHORT_LINK_PATTERN = /^https:\/\/youtu\.be\/[^/?]+/;

// Tracks the last URL we sent and when, to ignore rapid duplicate clicks.
let lastSentUrl = null;
let lastSentAt = 0;

function isYouTubeWatchUrl(url) {
  return typeof url === "string" &&
    (YOUTUBE_WATCH_PATTERN.test(url) || YOUTUBE_SHORT_LINK_PATTERN.test(url));
}

function stripYouTubeSuffix(title) {
  if (!title) return null;
  return title.replace(/\s*-\s*YouTube\s*$/, "").trim() || null;
}

function notify(title, message) {
  chrome.notifications.create({
    type: "basic",
    iconUrl: "icons/icon128.png",
    title,
    message,
  });
}

function isDuplicateSend(url) {
  const now = Date.now();
  if (url === lastSentUrl && now - lastSentAt < DEDUPE_WINDOW_MS) {
    console.log("[SmartTube] Ignoring duplicate send within debounce window:", url);
    return true;
  }
  lastSentUrl = url;
  lastSentAt = now;
  return false;
}

// POSTs the URL to Home Assistant and shows a success/failure notification.
async function sendToSmartTube(url, videoTitle) {
  if (isDuplicateSend(url)) return;

  console.log("[SmartTube] Sending URL:", url, "title:", videoTitle);

  try {
    const response = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });

    if (response.ok) {
      console.log("[SmartTube] Webhook accepted the request:", response.status);
      const message = videoTitle
        ? `"${videoTitle}"\nSent to Living Room TV.`
        : "Sent to Living Room TV.";
      notify(CONTEXT_MENU_TITLE, message);
    } else {
      const bodyText = await response.text().catch(() => "");
      console.error("[SmartTube] Webhook returned an error:", response.status, bodyText);
      notify(
        "SmartTube: send failed",
        `HTTP ${response.status}${bodyText ? `: ${bodyText}` : ""}`
      );
    }
  } catch (error) {
    console.error("[SmartTube] Network error sending to webhook:", error);
    notify("SmartTube: send failed", `Network error: ${error.message}`);
  }
}

// --- Toolbar button ---------------------------------------------------

chrome.action.onClicked.addListener((tab) => {
  if (!tab || !isYouTubeWatchUrl(tab.url)) {
    console.log("[SmartTube] Toolbar click ignored, not a YouTube watch page:", tab && tab.url);
    notify(CONTEXT_MENU_TITLE, "This isn't a YouTube video page.");
    return;
  }
  sendToSmartTube(tab.url, stripYouTubeSuffix(tab.title));
});

// --- Context menu -------------------------------------------------------

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    // Right-click anywhere on a YouTube watch page -> send the page URL.
    chrome.contextMenus.create({
      id: PAGE_MENU_ID,
      title: CONTEXT_MENU_TITLE,
      contexts: ["page"],
      documentUrlPatterns: [
        "*://www.youtube.com/watch*",
        "*://m.youtube.com/watch*",
        "*://youtube.com/watch*",
      ],
    });

    // Right-click a YouTube video link on any page -> send the link URL.
    chrome.contextMenus.create({
      id: LINK_MENU_ID,
      title: CONTEXT_MENU_TITLE,
      contexts: ["link"],
      targetUrlPatterns: [
        "*://www.youtube.com/watch*",
        "*://m.youtube.com/watch*",
        "*://youtube.com/watch*",
        "*://youtu.be/*",
      ],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === LINK_MENU_ID && info.linkUrl) {
    // No page-title context is available for an arbitrary link, so send
    // without a title rather than misattributing the host page's title.
    sendToSmartTube(info.linkUrl, null);
    return;
  }

  if (info.menuItemId === PAGE_MENU_ID) {
    if (!tab || !isYouTubeWatchUrl(tab.url)) {
      console.log("[SmartTube] Page context menu invoked off a watch page:", tab && tab.url);
      notify(CONTEXT_MENU_TITLE, "This isn't a YouTube video page.");
      return;
    }
    sendToSmartTube(tab.url, stripYouTubeSuffix(tab.title));
  }
});
