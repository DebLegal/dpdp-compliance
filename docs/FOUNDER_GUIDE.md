# Complira · Windows founder guide

Use only fictional material. This local evaluation build has no independent security review. Keep the application on one trusted computer. Never put its folder in a public or automatically synchronised location.

## Open directly on Windows

Install Node.js 24 LTS once. Double-click Start-Complira.cmd in the extracted project folder. Wait for the local address and open it in your browser. The embedded single-user app opens Today directly. To use VS Code, open the project folder and follow the terminal steps below.

**Anyone with access to this computer can use all local owner functions while Complira runs.** Never expose or forward the port. Keep Windows locked and stop Complira before leaving your computer. To require sign-in set COMPLIRA_ACCOUNTS=1 in the project .env file before starting. External PostgreSQL and installations with additional user accounts always require sign-in. Keep this setting enabled if removing the last additional account on a shared device.

## Update an existing installation

Stop the server with Ctrl+C. In the same project folder run `npm.cmd run backup`. Save the printed backup outside the project. For a Git clone run `git pull --ff-only origin main`, then `npm.cmd ci` and `npm.cmd start`. For a ZIP installation copy the updated project files into the existing folder, keeping private and .env intact. No reset or password recovery is needed. A single existing owner can use the local workspace directly. Historical accounts and decisions remain stored.

## First start

1. Install the Windows 64-bit Node.js 24 LTS installer including npm. Restart PowerShell afterwards.
2. Extract the project archive. Open the folder containing package.json in File Explorer. Click the address bar, type powershell and press Enter.
3. Paste each line below and wait for it to finish. The first line needs internet for the software download. The .cmd ending avoids changing the Windows script policy.

```powershell
node --version
npm.cmd ci
npm.cmd run setup
npm.cmd run dev
```

4. Wait for “Complira running on 3000”. Open http://127.0.0.1:3000 in your browser on this computer. If another program uses that port, set `$env:PORT="3100"` before starting and use 3100 in the address.
5. Today opens directly in single-user mode. The old login address redirects there too.
6. Leave PowerShell open. Use Ctrl+C there to stop. For later starts, reopen PowerShell in the same folder and run only `npm.cmd run dev`. Restarting ends login sessions. Run one copy at a time. A long first start is normal.

No Docker or paid service is needed. In Settings enter the preparer, firm, timezone, footer and sign-off. The timezone must be an IANA name such as Asia/Kolkata. New engagements use the current setting. Use Explore sample workspace to generate two fictional clients. Return to private switches back. The optional `npm.cmd run sample` creates the same examples while stopped.

## A first job

1. Open Clients, enter a fictional company name and contact details, then Create client. Choose Enterprise trust response, set product to Desk for the example workbook, select a single environment and region, and enter a named buyer, lead and due date. Independent review and sharing require account mode. Settings lets the owner grant access to one private client at a time. A reviewer can approve work prepared by someone else.
2. Open Trust. Download the sample workbook. Select it in the file chooser and leave confirmation unticked. Preview it. Check row count, identifiers, products and warnings. Return, select the identical file again, tick confirmation and import. For custom columns enter all seven source headers separated by | in the displayed order. Use a simple values-only file under 2 MB. A preview never saves answers.
3. Open a question. If proof is missing, go to Requests. Add the owner, question, reason, acceptable proof, period, redaction instruction and requested date. Open the request and copy it. You decide whether to send it. Record Requested and later Received. Receipt alone proves nothing.
4. In Evidence add a redacted operational reference with a precise locator, test date, owner, observation and refresh date. Policies alone cannot verify operation. The refresh date is inclusive. Use Previous to supersede a version. Dispute an incorrect record. Review affected answers and checks again.
5. Return to Trust. Save one claim per assertion with its result and evidence. The first selection is required for support. Extra buttons add mandatory proof or an alternative to the last group. Save the exact answer, including buyer-visible qualifications. Check every claim, then approve the saved wording. No auto-approval. An owner may self-review when permitted.
6. In Reports select Buyer_Responses and Preview. Check every field, audience and withheld count. Return, choose the same type and confirm release. Explicitly approve partial delivery only when appropriate. Download from Frozen releases. The companion file is keyed by sheet and row. The source stays unchanged. Prepare Exceptions separately and keep it internal. Release sends nothing. Withdrawing access cannot recall a downloaded copy.

## Readiness and ongoing work

Add a readiness engagement on the client. Match product, environment and region exactly to link existing evidence. In Scope record facts and explain exclusions. Unknown stays pending. In Vendors add a provider. In Map create a system and activity and select both links. Check missing destinations and owners. In Assessment open each applicable test. Review its required proof and record a dated decision with your note. Give gaps and waiting items an owner, deadline, priority, reason and next step. Verified coverage is operational sampling only.

Use Actions for the remediation plan. Record the finding, impact and acceptance test. Open it to record retesting with closure proof or accept risk with rationale and revisit date. Prepare Readiness_Review, Data_Map and Action_Plan separately in Reports. Check the PDF and each spreadsheet before sharing. Client viewers see only explicitly shared client releases. Keep Evidence_Register and Review_History private.

Use Compare with previous on the same engagement to record one daily snapshot. The first establishes a baseline. On a later date review changes, proof coming due and unanswered requests. Enter next decisions and preview Monthly_Changes. Schedule reminders yourself. Keep fees, invoices and receipts in the private commercial section of the client profile. Use a separate unique reference per payment and enter rupees, e.g. 4000.00.

## Recovery

Stop the server first. Run `npm.cmd run backup`. Copy the printed JSON file to encrypted storage outside this folder. It contains private records, original workbook bytes and password hashes. Keep older copies according to an agreed retention period. These files are not encrypted by the app.

To test recovery without overwriting anything, open a new PowerShell window in the project folder. Use the real backup file path in the second line. Leave DATABASE_URL unset and use a new empty destination each time.

```powershell
$env:DESK_DIR="private-recovery-01"
npm.cmd run restore -- "C:\Backups\backup-123.json"
npm.cmd run dev
```

Check workspace access, client count, evidence links and release hashes. Stop the server. Closing this PowerShell window returns later starts to the original directory. To continue with the restored copy, put DESK_DIR=private-recovery-01 in the local .env file. Preserve the original until recovery has been checked. Never reset a database to fix setup.

## Five-minute demonstration

- Minute 1. Explore the fictional workspace, point out the sample label and open MangoBay Cloud from Today.
- Minute 2. Open the access question. Record and copy a request for a redacted review log.
- Minute 3. Record a fictional operational reference with a future refresh date, then link it to a claim.
- Minute 4. Draft a narrow answer, approve it and preview the companion workbook with the other question withheld.
- Minute 5. Release a partial fictional file. Dispute the reference and show Recheck. Open Pinebridge Demo to check isolation, then return to private.

## Optional tests

Run `npx.cmd playwright install chromium` once, then `npm.cmd run verify`. It uses throwaway databases under private, port 3157 and fictional examples. New test outputs are under private/qa-*/outputs. No test passwords are supplied.

## Additional options

Buyer_Template_Copy is available for one fully approved plain XLSX with the seven sample headers in order, text values only, empty incoming Answer and Notes columns and every sheet visible and included. The new file uses fresh formatting and keeps sheet names and source row numbers. It strips original metadata and does not reproduce styling. Use the companion output for partial responses. No unscanned source file is offered for download.

Open an activity in Map to link additional system and provider paths. Each appears in the map export. Use the same engagement for monthly comparisons. While running, the server checks freshness every minute and records one scheduled review per engagement per local day. It also checks on requests. An expired or disputed reference can suspend a release. The next release for the same type and audience supersedes the previous one.

In Settings, the owner can dry-run docs/examples/browser-backup.json. Submit the same file again with confirmation. Imported review positions are historical text only. Unknown fields and unsupported types fail the whole import. Never select a database backup in this form.

Archive can be reversed. To permanently remove an archived client, revoke its accounts, enter its exact name and confirm. Deletion removes live records including frozen documents and strips audit reasons. It retains event identifiers, timestamps and actors. Old backups and downloaded copies remain. Follow your retention decisions separately.

## Running an engagement from start to handover

Open Clients, choose the company and select its engagement. The Overview shows the stages for that service. For a buyer-only job start at Buyer responses. Confirming scope adds the readiness stages. The Today counts link to your queues.

1. Record scope facts, including unknowns and claimed licences. In Controls choose only relevant additional tests. Explain why the module belongs in this engagement. Infrastructure, payments, healthcare, education and workforce prompts are operational examples. They do not establish that any particular rule applies. A reviewer adds a module once. It stays with the engagement.
2. In Map add systems and processing activities. In Vendors add service providers. Open an activity to revise its facts with a reason. Changes to a verified activity require another test. Use Questions to see missing facts, unresolved applicability and outstanding requests together. Add owner-specific questions and document resolutions. Correct the underlying record to clear a generated question.
3. In Assessment record evidence and a decision per subject. Gap, Waiting and Recheck items flow to Results. Open a finding. Rate likelihood and impact from 1 to 3 based on your judgement. Their product ranges from 1 to 9. The score only helps order work. It does not quantify legal exposure. Record your rationale separately and flag management or buyer attention if needed.
4. Create the linked action, then use Actions for the retest. Closing the action does not verify the underlying check. Return to Assessment and review the test again. In Results review every open rating, record meeting notes and confirm sign-off. Independent review requires separate accounts.
5. In Reports preview Gap_Register. Inspect every field before release, especially the next step and owner names. The workbook omits internal rating reasons and evidence locations. Changes to ratings or the underlying register require another review. Existing downloads remain in the recipient's hands.

## Optional protection for stored workspace data

By default the local app still uses ordinary database storage. For a new protected workspace, set COMPLIRA_KEY to 64 hexadecimal characters from a secure random generator before setup. Use a password manager or protected environment variable. Keep an independent recovery copy. Losing the key means losing access to the encrypted data. Never put a key in GitHub, screenshots or chat.

For an existing local installation, stop the app, back up without a key, and verify the backup. In a new PowerShell window use a new DESK_DIR and leave DATABASE_URL unset. To enter a key saved in your password manager without putting its value in shell history, use the following commands. Substitute the real backup path.

```powershell
$env:DESK_DIR = "private-protected"
$env:COMPLIRA_KEY = [System.Net.NetworkCredential]::new("", (Read-Host "Workspace key" -AsSecureString)).Password
npm.cmd run restore -- "C:\Backups\backup-123.json"
npm.cmd start
```

Use that directory and key every time you start, back up or restore the protected installation. Double-clicking the launcher without these settings can open the older installation. Check record counts, released files and a new encrypted backup before retiring anything. Old databases, old backups, downloaded files and account table metadata remain outside this protection. Use disk encryption and secure local access. Encryption does not restrict who can use a running single-user app.
