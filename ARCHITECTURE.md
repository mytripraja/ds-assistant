# DS Assistant runtime

The installed site shares one encrypted device vault with the web chat. Run `node cloud/pages-build.mjs` to build Pages. The build bundles the shared browser modules into `dist/runtime.js` for the standalone shell too. Edit the source modules and regenerate the bundle with `node cloud/runtime-build.mjs`.

| Layer | Entry points | Responsibility |
| --- | --- | --- |
| Shell | apps/web/src/shell, dist/app.js, dist/voice4.js, dist/services.js | Navigation, microphone state, inline consent, card controls and speech |
| Orchestrator | apps/web/src/orchestrator, dist/connect.js, cloud/intelligence.mjs | Local intents first, then schema-validated model calls. Questions get read-only tools. |
| Memory | apps/web/src/memory, dist/cloud.js | Project unlocked records, rank relevant topics, cap context at 16 records and 2,800 bytes. Voice-only requests omit cloud context. |
| Execution | apps/web/src/state and execution, dist/vault.js, dist/business.js, cloud/pages.mjs, cloud/edge.mjs | Serialize local encrypted commits, merge changes by ID and timestamp, check read-back and external receipts. |
| Pulse | apps/web/src/pulse, cloud/edge.mjs, workers/api/jobs | Sync checks, verified reminder schedule, push alarm and optional backup adapter |

The UI and provider adapters import the same validator and JSON declarations in packages/contracts. Older module scripts share the same page scope. The runtime is loaded once before those scripts. A review is canceled when navigating, locking, changing inputs or hiding the page. A voice confirmation ticket is scoped to one recent action and thread.

## Storage and operations

The authoritative remote object is the existing SQLite-backed Vault Durable Object per Google owner. Record clocks and tombstones resolve individual edits. The network transport still sends an encrypted vault snapshot with optimistic concurrency. No D1 migration is required. Local-only notes and recordings never enter the synchronized snapshot. Public bootstrap, health and signed webhook routes have their own admission rules. Burst counters are isolated to each running Worker instance and reset each minute.

The optional scheduled archive requires a private object bucket binding DS_BACKUPS, the authenticated vault identifier DS_BACKUP_UID and a scheduled trigger on the API Worker. Use a dedicated private bucket per owner. No bucket, trigger or retention policy is provisioned automatically. Check quotas and configure expiration before activation. Snapshots store only salt, IV and ciphertext. They require the original vault passphrase. Never upload a decrypted export or overwrite a live vault to test restore.

Run `npm test` and the Python browser scenarios in tests after building. Browser scenarios use a disposable encrypted vault and stub providers. Test live owner login, device notifications and external account permissions separately.
