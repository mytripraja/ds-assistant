# DS personal desk
Serve dist over HTTPS or localhost. No server environment variables or cloud API keys are needed. Use one tab at a time. Keep encrypted backups. Temporary notes are excluded. Storage is limited by the browser and voice recordings consume space quickly. Backups and device data do not sync. Clear local data only after verifying a backup.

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
