# DS Assistant 1.2 · Android and Windows

This is a test release. Use sample records first and keep independent reminders for important payments. The APK is signed with the same test key as version 1.0. It does not request Internet access.

## Install and protect your records

1. From the old version, use Setup to export an encrypted backup. Keep the passphrase safe. Temporary notes and voice memos are excluded.
2. On the OnePlus, install DS-Android-1.2.apk over the previous installation. Avoid uninstalling the old app, which erases app storage. On Windows 11 open the private web app in Chrome or Edge. Close all old tabs and reopen after updating.
3. Unlock DS or create a vault. Phone, browser and installed web versions can have separate storage. Use one tab at a time.
4. Transfer moves new records by encrypted file. Copy it privately, select the file on the second device and enter the originating passphrase. Existing local versions win. Deletions and changes do not sync. An old file can reintroduce deleted entries. Import only your own trusted backup.

## Android voice and notification check

On first launch choose Continue. Allow the microphone while using the app and allow notifications. If Android already granted access, it may skip the prompt. Use Request access or App settings in Chat to review permissions. Try Test notification. This uses local notifications and needs no access to other apps’ notifications.

In Chat tap Speak. In English wait for the listening message. Say “I bought dinner for 180 rupees by UPI”. Verify the Dinner row in Expenses and the checked routine on Today. Type “undo” to reverse the latest purchase. If you leave out a price DS marks the meal complete and asks for the amount. Reply in the same unlocked session. Say “cancel” to stop waiting for a price.

Tap Add daily meal alerts for breakfast at 8 am, lunch at 1 pm and dinner at 8 pm. Change times in Routines. Pause meal alerts disables these Android reminders. Remove duplicate calendar events if you previously imported meal reminders. Android may deliver alerts late. Open DS and unlock after reboot. Notification access for the separate Inbox is optional.

## Offline conversation

Android includes the model and opens it when you ask your first general question. On Windows download Qwen3-0.6B-Q4_K_M.gguf separately. In Chat choose the file, wait for the ready message and ask a question. Select it again after reloading or unlocking. The file is about 379 MiB. Running it requires more free memory. Speed depends on hardware. The model can be wrong. It cannot read your vault, identify a caller, browse, or execute commands. Chat keeps recent turns in memory until cleared or locked.

Use Dictate for local speech input. Enable Speak replies aloud only in private. Android includes English recognition. Tamil dictation and spoken responses require installed offline speech packs. Tanglish accuracy may vary. From Today on Android enable the listener and allow microphone and notifications when requested. Say “Hey DS” and pause. With Today visible, speak a supported command. With Chat open and the model loaded, speak a question. If locked, tap the notification and unlock. Stop from the microphone notification. Listening uses battery, can be interrupted by OxygenOS and may trigger accidentally.

## Optional notification previews

Android grants broad access to notifications. Enable it only if comfortable with that. In Inbox choose sources first. Configure one app at a time as Message, Bank or Solar. Open Android access and enable DS if allowed. If Android restricts access, use Share instead. Never grant access just to test the rest of DS.

Only new matching notifications are processed. The app keeps up to 40 previews in memory, shows the last hour and clears them when the process exits. A preview may contain sensitive information. The filters are imperfect. Review content before saving. Clear previews, disable all sources and revoke notification access to stop. No full message history, bank balances or solar API access is provided.

- Message handles WhatsApp, WhatsApp Business and email app previews. Android clones can be hidden or indistinguishable. Tap Refresh, select Reply, and optionally Suggest reply after loading Chat. Review the draft, recipient and sending account. You send it in the destination app.
- Bank extracts simple INR debit and credit amounts. Some alerts are intentionally skipped. Match the account and check duplicates against your bank statement.
- Solar looks for daily kWh notifications. Verify the plant, date and reading in iSolarCloud before saving. If there is no suitable alert, enter daily generation manually.
- Vehicle can extract possible addresses from pasted official dealer contact text. Confirm the address independently. Gmail approval opens the compose screen. The compose URL can be recorded in browser history.

## Verification and licensing

The app, bundled model engine and model were checked in the build environment. Phone behavior and provider data were not tested. Offline engine uses @wllama/wllama 2.3.7 single-thread WebAssembly, MIT license in dist/wllama-license.txt. The optional model is Qwen3-0.6B by the Qwen team, quantized by Unsloth under Apache 2.0. Source https://huggingface.co/unsloth/Qwen3-0.6B-GGUF

Model SHA-256
ac2d97712095a558e31573f62f466a3f9d93990898b0ec79d7c974c1780d524a
