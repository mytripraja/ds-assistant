# DS connections

## Web and Android

In Chat, use Messages, calls, notes and rent for shortcuts. On the web choose Tune Hey DS and say the wake phrase alone. Accept the displayed words only if they are distinctive. The extra phrase expires when DS locks or reloads.

In Accounts, add sender labels for email and WhatsApp. In Drafts, select a label and review the recipient and message. Labels do not sign in or switch accounts. Verify the actual sender in the destination app. A bare ten-digit WhatsApp number uses India (+91). For other countries include + and the country code. Approved WhatsApp links include the number and text in the URL and can enter browser history. Email uses the default mail app. Named conversations without a supported address use the clipboard after approval.

Use Planner for calendar export, one-time alarm handoff, dialer and plain text note downloads. Protect exported files separately. DS does not answer phone calls. A separate telephony integration is still required.

## Rental Manager

From the owner's Data Backup or Google Sheets Export screen, download the payments CSV. In DS open Rent, select the file and review totals. Each approved import replaces the previous report. Manual reminders stay separate. No credentials are needed. Names and tenant IDs are omitted. The snapshot includes house IDs, periods, amounts and payment statuses. Encrypted sync applies when enabled. Status totals summarize the exported rows, not missing rent or outstanding balances. Re-export to refresh. No changes are sent to Rental Manager.

## Android 1.4

Export an encrypted backup before updating. Install over the previous signed test APK. In Inbox select Choose sources, select only needed apps, then grant Android notification access if comfortable. It is a broad system permission. Previews are limited to recent notifications with visible content. Work profiles and cloned apps may be inaccessible. Reply from a preview opens draft preparation. No direct mailbox login or full chat history is available. This offline APK uses encrypted file transfer with the web app. Calendar, Clock, mail, WhatsApp and dialer handoffs use external apps.

## Live rent totals on the web

Close other DS tabs first. At https://rent.deepusiva.com/owner/more?tool=dataBackup sign in as the owner, choose the property, and select Connect DS Assistant under Data Backup. Approve a read-only session and unlock the new DS tab. Choose Start report. Keep both pages open. DS displays payment totals by period and status without writing them to the vault. The saved CSV report and the chat command “rent report” remain separate. The live report refreshes every two minutes while visible. The connection lasts up to 15 minutes and stops earlier if you leave either screen, change property or lock DS. Firebase reads can count toward usage limits.

Under Expenses use Evening review for logged expenses and bank entries. Use the calendar button to import a 9 pm prompt, or enable browser alerts in Chat while DS is open and unlocked. “Daily report”, “loan status”, “upcoming payments” and “GST status” use saved DS entries only.

## Billing in 1.5

Choose the company first. The invoice view opens on the previous month. Use one row per invoice with Date,Invoice,Taxable,CGST,SGST,IGST or one row per item price with Date,Item,Unit,Rate. Save the spreadsheet as UTF-8 CSV with those headings. Use YYYY-MM-DD or DD/MM/YYYY and decimal amounts without currency symbols or grouping commas. Use zero for absent tax components. Select the invoice month before importing. Duplicate invoice numbers within a company and month need review. Keep adjustments, credit notes and other tax records separately.

Ask “Price of rice for Uncle” or “GST summary for Dad last month”. Totals are for recorded sales invoices only. Verify against original records. This does not calculate tax payable or file a return.

On Android choose Select PDF to share, check the filename and preview the invoice. Approve sharing and check the recipient in your chosen app. On desktop attach the PDF manually if the browser lacks file sharing. Confirm sent only after verifying delivery. Exported CSV files are unencrypted.

## Reminders in 1.6

Open Routines. On Android, choose Enable work reminders and allow notifications, then Test notification. The next scheduled time appears there. The generic notification conceals private details. Android stores only schedule times and recurrence outside the vault. The receiver reschedules after reboot. Force-stopping DS, notification permissions and battery restrictions may delay or prevent alerts. Existing meal-only alerts have a separate switch. To avoid duplicate notifications, choose one reminder method for each schedule.

On desktop, enable Browser reminders and keep DS open and unlocked. Alternatively export the schedule from Routines and import the ICS file in a calendar that supports notifications. Calendar files contain event titles and dates. Replace imported entries after editing the schedule.

Add meals and laundry in Routines. Adjust individual times before exporting. Enter due dates in Tasks, Payments, Rent or Domains. Next installments follow changes recorded in DS. Confirm your GST filing deadlines separately. The 5th is a review prompt.

## Offline Whisper in the web app

On the hosted Chat page, choose Enable Whisper while online. About 100 MB of model and runtime assets come from the DS origin. Use a current Edge or Chrome browser with enough storage and memory. Select English, Tamil or Auto for mixed speech. Try Choose microphone to switch inputs for this tab.

Tap Speak offline and wait for Speak now. Leave a short pause at the end or press Finish. Cancel discards audio. Check the draft before sending, especially amounts and names. Audio stays in memory during local transcription. Cloud chat and Groq recording have separate approval steps.

Hey DS still uses the basic English wake recognizer. Say the wake phrase alone, wait for the tone and speak the request to use Whisper. A command in the same breath as the wake phrase uses basic recognition. Switching back to basic speech keeps the downloaded files cached. Browser eviction can require a new download. The Android APK is separate.

### Timed tasks and social publishing

In Chat, reply to a reminder question with a time such as 10:30 AM.
Enable DS alerts for browser notifications while open and unlocked. Add to Google Calendar
requests calendar.events.owned separately. Enable the Calendar API and include that scope
in the Google OAuth consent settings for the existing web client. A confirmed export
creates a 30-minute event with a start popup. Edits and cancellations in DS do not change it.

Planner uses an optional Postiz server. Connect accounts in a dedicated Postiz
organization, then set POSTIZ_API_URL to the HTTPS API base ending in /api/public/v1
and POSTIZ_API_KEY as an encrypted production secret in Cloudflare Pages. Redeploy.
Do not paste credentials into chat. Use Planner → Load connected accounts. Schedule
one account at a time. Instagram needs an uploaded Postiz image ID and URL. Reddit
supports text posts without required flair. X and Facebook use text posts.
Check delivery and edit scheduled posts in Postiz. Cancellation from DS deletes the
scheduled Postiz entry. Hosting and provider APIs may have separate fees.
