# DS personal desk
Serve dist over HTTPS or localhost. No server environment variables or cloud API keys are needed. Use one tab at a time. Keep encrypted backups. Temporary notes are excluded. Storage is limited by the browser and voice recordings consume space quickly. Standalone installations use manual encrypted transfer. Clear local data only after verifying a backup.

After signing in online, reopen the installed app and test in airplane mode before relying on it. A host may block service workers. Only static files are cached. Change the service worker cache version on every release.

Speech requires a browser with local speech recognition and a downloaded language pack. Try “my day”, “இன்று என்ன வேலை”, “inniku enna velai” and “naalaiku call Ravi”. Review commands before saving.

Payments are projections. Record a payment only after checking your lender. Export each loan deadline to Calendar. Recurring utility dates on days 1–28 export as recurring events. Later dates export once to avoid calendar apps skipping short months. The local schedule clamps to month end. Always check the imported alerts.

DS does not read inboxes, bank accounts or iSolarCloud. Draft approval opens an external composer or copies the message. Clipboard history and external apps may sync data. The sender must be selected in the other app.

## Vehicle desk
Say “Hey DS, car service complaint” after tapping Listen or type “car service complaint”. Guided voice asks about missing fields using installed local speech voices and recognition. Without a local voice, use the visible prompts and individual Dictate buttons. Verify the branch, number, recipient and dictated wording before saving. The single saved vehicle profile is separate from complaint history. Remove older drafts separately to forget their contents.

“Pick up my car tomorrow at 5 PM” prefills a local reminder. Review and save, then export to Calendar. Search requires approval and opens Google. The mail handoff uses the device’s default email composer. Select the intended Gmail account there. No Gmail API, automatic sending, browsing or provider credentials are used.

## Android test version
See android/README.md for build and permissions. The optional Gmail web composer requests the saved sender through authuser. Verify the account before sending. On compatible desktop browsers with an installed LanguageModel API model, type "ask offline" followed by a writing question. This sends only the entered question to the local model and grants it no actions.

## Windows 11 laptop
See windows/START-HERE.txt. Build the launcher with GOOS=windows GOARCH=amd64 go build -trimpath -o DS.exe windows/main.go. Put dist contents in an adjacent app folder. Supply the verified Qwen3 GGUF described in SETUP.md as app/model.gguf. The Windows launcher binds only to the IPv4 loopback interface. No Windows application signing certificate is included.

On the hosted web version Chat offers a one-time download from Hugging Face after confirmation. Alternatively, choose the existing model file. The verified model is saved to browser Cache Storage if space is available. The browser may evict it. English speech uses the packaged Vosk worker. Other speech languages depend on the browser.

## Hybrid release 1.3

For automatic sync open https://daybook-desk-4821.silkypaste1024.chatgpt.site on both devices with the same account and vault passphrase. Back up existing records first. In Devices choose Enable encrypted sync, starting with the device holding current records. Wait for completion before connecting the second device. The latest change wins, including deletions. Keep clocks accurate. Sync runs while unlocked. Temporary notes, voice recordings and chat stay local. Pausing sync leaves the encrypted server copy in place.

Cloud hosting uses cloud/build.mjs and a private Sites Worker with trusted user identity and R2 BUCKET. Never expose this worker behind an endpoint accepting user-supplied identity headers. Optional cloud chat requires a server-side OPENAI_API_KEY and approval for each prompt. Leave it unset to disable paid generation. Never put secrets in dist. Run node tests/cloud.mjs for simulated sync checks.

## Cloudflare deployment

Connect the existing ds-assistant Worker to main at the repository root with Node 24, npm install and deploy command npx wrangler deploy. Wrangler runs npm run build automatically. Run npm test as the build check. The published shell is public. The cloud APIs require a verified Google owner. The local vault still needs a separate passphrase.

Configure OWNER_EMAIL as a Worker secret with the exact Google email allowed to use DS. Set FIREBASE_WEB_KEY to the public apiKey from Firebase project ds-assistant-e0cda, Web app SDK configuration. This value is delivered to browsers. Restrict it to Firebase authentication APIs and the DS web origin as appropriate. Never use an AI key or service-account credential for this setting. Enable Google login and authorize ds-assistant.mytripraja.workers.dev in Firebase. Keep GEMINI_API_KEY and GROQ_API_KEY as server secrets. Optional model overrides are GEMINI_MODEL and GROQ_MODEL.

Open Devices, sign in with Google, unlock again and enable sync. The token expires after about an hour. Sign out under Devices before leaving a shared browser. The SQLite Durable Object stores encrypted snapshots per Firebase UID. It starts empty. Back up and transfer existing records manually from the previous site before enabling sync. No D1 binding is required. Test a dummy note across devices before relying on sync.

## Voice and memory on the web

In Chat use Speak now for one command, or Enable Hey DS for one local English wake session. Say “Hey DS, my day” or pause after the greeting and speak within eight seconds. Wake listening stops on the first request, cancellation, navigation, hiding, locking or after four minutes. Tamil dictation depends on the selected local speech pack. No cloud speech service is enabled.

Try “Remember my car number is TN 01 AB 1234”, “What is my car number?”, “Remember my usual lunch is rice”, “Temporary note collect keys”, or “Remind me in twenty minutes to eat”. Vehicle and Planner retain saved details. Temporary notes expire after 24 hours and stay local. Never store credentials in memory. Cloud chat requires message approval. Generated responses cannot execute actions.

Browser reminders in Chat require permission. They run while DS is open and unlocked and may be delayed by browser throttling. Use Calendar for alerts outside DS.


## Rental Manager API connection

In Rental Manager, Settings → API Access & Monitor, generate a separate scoped key for DS Assistant. Allow only required apartments and scopes; permission to approve or reject payments must be explicitly granted. On DS Assistant, sign in and unlock, open Rent, paste the key in Rental Manager API and connect. It is validated at the fixed Rental Manager HTTPS endpoint, AES-GCM encrypted using the server-only DS_RENTAL_CREDENTIAL_ENCRYPTION_KEY (32 random bytes encoded as 64 lowercase hex characters), and saved in owner-scoped Durable Object storage. Never commit or put the key in chat/browser storage. This encryption secret must remain stable. The Worker requires this credential secret configured on its production environment before connecting.

DS can check the connection and load monthly reports. Explicit manual buttons submit/approve/reject only when the key has these permissions; they use the Rental Manager API and its audit log. The key is never given to an AI model. Disconnecting eliminates the saved credential in DS; revoke the key in Rental Manager to prevent any other use. The previous popup-sharing flow remains a transitional fallback; plain CSV reports stay separate.
