# Send to SmartTube

A minimal Manifest V3 Chrome extension that sends the current YouTube video
to your TV by calling a Home Assistant webhook.

## What it does

- **Toolbar button**: click the extension icon while on a YouTube watch page
  to send the current URL.
- **Right-click menu** (the primary way to use it): right-click anywhere on a
  YouTube watch page, or right-click a YouTube video link on any page, and
  choose **Send to SmartTube**.
- **Resumes where you left off**: when sending the page you're watching, the
  current playback position is added to the URL as `t=<seconds>` and the
  browser player is paused, so the TV picks up from the same spot. (Links
  sent from the right-click link menu start from the beginning.)
- Shows a desktop notification on success (`Sent to Living Room TV.`,
  including the video title when known) or failure (HTTP status / error).
- Ignores duplicate clicks on the same URL within one second.

## Webhook

```
POST http://homeassistant.local:8123/api/webhook/send_youtube_to_tv
Content-Type: application/json

{ "url": "https://www.youtube.com/watch?v=<id>&t=<seconds>" }
```

Make sure this webhook exists in your Home Assistant automations before
using the extension.

## Files

```
manifest.json     Extension manifest (Manifest V3)
background.js     Service worker: context menu, toolbar click, webhook POST
icons/            Placeholder icons (16/48/128 px)
```

No popup is included — it isn't needed for this workflow, so it's left out
to keep the extension minimal.

## Installing (unpacked)

1. Open Chrome and go to `chrome://extensions`.
2. Enable **Developer mode** (toggle in the top-right corner).
3. Click **Load unpacked**.
4. Select this project folder (`SendToSmartTube`).
5. The **Send to SmartTube** icon should appear in your toolbar. Pin it if
   you'd like it always visible.

## Usage

- On a YouTube watch page, right-click and choose **Send to SmartTube** —
  or right-click any YouTube video link anywhere and choose the same
  option.
- Alternatively, open a YouTube watch page and click the toolbar icon.
- Watch for the desktop notification confirming the send, or describing
  the error if it failed (e.g. Home Assistant unreachable, wrong webhook
  ID, non-2xx response).

## Debugging

Open `chrome://extensions`, find **Send to SmartTube**, and click
**service worker** under "Inspect views" to open its console. All sends,
successes, and failures are logged there with a `[SmartTube]` prefix.

## Notes

- The extension only requests `activeTab`, `contextMenus`, `notifications`,
  and `scripting` (to read the playback position from the YouTube tab)
  permissions, plus host access to
  `http://homeassistant.local:8123/*` for the webhook call — nothing else.
- If your Home Assistant instance uses a different hostname/port or HTTPS,
  update `WEBHOOK_URL` in `background.js` and the matching entry in
  `host_permissions` inside `manifest.json`.
