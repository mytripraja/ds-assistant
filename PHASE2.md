# DS Assistant reliability and sync

Use https://assistant.deepusiva.com/ in Chrome or Edge on Windows and Chrome on Android. Installing the web app keeps the same origin. Older standalone localhost and offline APK vaults remain separate. Back up before changing installations. Do not clear browser data to force an update.

1. Sign in as the owner on both devices. Use the same vault passphrase. Enable encrypted sync under Devices and wait for Synced. A passphrase mismatch stops the merge.
2. Start a new chat about a January domain renewal. Switch devices after sync and select that conversation. Supply a name, choose an exact day or a reminder date and time, then confirm. Check Tasks and Domains for the same entry.
3. In Routines enable background reminders on each device. This stores a browser push endpoint and upcoming timestamps in Cloudflare. Private titles and messages remain in the encrypted vault. The web app uses Web Push on Android as well as Windows. The standalone Android build has a separate local alarm scheduler. Disable push before leaving a shared device. Pausing sync does not cancel previously scheduled alerts.
4. Set a reminder a few minutes ahead and close the tab. Check delivery with browser background services enabled. Move a second reminder before its due time, wait for sync and verify only the new alert arrives. Recurring push times refresh for 60 days on sync. Use the same local timezone across devices.
5. Select Add to Google Calendar on a saved task, authorize the account and confirm. Check the event time and popup alert. Edit the reminder and verify the same event changes. Browser restrictions can block silent renewal. Reconnect if prompted. Completing a task in DS does not delete a Calendar event.

## Operations

The existing vault stores a client-side AES-GCM snapshot. Chat threads have message IDs, timestamps and deletion markers. Concurrent edits of the same record use the newest timestamp. Keep device clocks accurate. Temporary notes and audio do not sync. The encrypted vault still has a size limit and sync requires the unlocked app and an active session. A typed cloud question can include up to three relevant facts in the approval preview. Approved prompts and audio are processed by the selected providers.

Run npm test, then node cloud/pages-build.mjs once. With Chromium and Playwright installed, run python3 tests/tasks_browser.py, python3 tests/phase2.py and python3 tests/handsfree.py. The voice test uses FFmpeg. These checks do not publish posts, modify real calendars or send live push notifications.
