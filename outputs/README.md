# Start Smart marketing command center

## Choose how to run it

- Open **Orbit.html** for a single-user workspace. The filename stays the same so the browser can find earlier local data. On first use it copies the earlier orbitV1 data into IndexedDB when present. A fresh local workspace includes Slotwise and nine additional fictional clients. Existing local workspaces receive the nine extra samples once. Use the top client switcher or Agency overview to compare them. Use the same browser profile and path. Clearing site data can erase the workspace. Sign-offs here are manually recorded by one operator.
- Run **Start-Smart.cmd** on Windows with Node.js 24 for the server edition. Keep the terminal open. Visit http://127.0.0.1:4189/ and create the first administrator account. No npm installation is necessary. The server has a separate workspace. Administrators can add the nine examples from Clients using Add sample clients. This creates no user accounts or live connections. It starts empty and does not import browser data. Run only one server against a data directory.
- The server listens on this computer only. Use separate browser profiles to test separate roles. This is an internal pilot with a JSON data store. The default launcher does not publish the app or expose it to the internet. Use test data until your team reviews hosting, access controls and retention.

## Planner and publishing

Overview opens first for the team. Clients open directly into their portal. Switching clients keeps the current page, including the planner view, channel and calendar date. Campaign selections, selected posts, searches, labels and the active discussion reset for the new client.

1. In Feed, select a post to see the channel, caption, media, status and discussion. Previews approximate the post layout. In Month or Week, drag a post to move it. Moving an automatically scheduled post by dragging pauses delivery. Open the editor on touchscreens. Add team notes, choose the week start or hide weekends.
2. Use Filters for searches, channels, campaigns, labels and status. Save named views in this browser. Instagram Grid shows posts newest first and uses the post title if media is missing. The List view supports multi-selection, bulk review, scheduling as manual reminders, duplicating, labels and moving dates. All selected posts must be eligible. The whole group is checked before it is saved.
3. Select New post in a workspace with a campaign. Choose channels, add copy and media, then turn off shared content to edit each channel separately. Channel variants become separate drafts in one campaign. The nine social destinations are Instagram, Facebook, LinkedIn, YouTube, TikTok, Threads, X, Pinterest and Google Business Profile. Email, blog and universal drafts are also available. The available formats in this editor do not certify compatibility with each provider.
4. Choose Daily, Weekly or Monthly to create up to 30 occurrences and 150 total drafts at once. Each goes through its own review. Use Workspace to set publishing times. For a post template, open a saved post and select Save template under Team feedback. CSV examples are available inside the import dialogs. Use ISO dates and 24-hour local times.
5. The default workflow requires a manager followed by a client. Under Workspace, authorised users can choose manager only, client only, optional review or no review. The last two allow managers to schedule drafts without sign-off. A manually scheduled post never goes live on its own. Automatic delivery requires the server connector and explicit selection during scheduling.

## Feedback and guest access

- Team feedback includes quotes, suggested captions and resolution. Save the edited post after applying a suggestion. Team notes are separate from discussions that include clients.
- In the server edition, team members can open the same saved draft or revision and choose Edit caption together. Each person joins explicitly. The temporary shared caption updates about once a second. Concurrent edits prompt a choice. One editor should save to commit the caption. Other fields are not jointly edited. Unsaved rooms expire after ten minutes of inactivity.
- A manager can create a guest link on a post in client review, approved, scheduled or published. Anyone who receives the link and can reach the server can see that post and its attached media and leave a named, unverified comment. They cannot approve, browse other posts or read discussions. The link stops working after seven days, revocation, replacement or a change to the post history. Use signed-in accounts for sensitive material.

## Social inbox and listening

The social inbox is for comments and direct messages. Listening lists brand or competitor mentions. Both support manual entry and CSV import, keyword searches, owner assignment, sentiment labels and Open, Later or Done states. Replies remain drafts until explicitly sent via a connected server. AI reply drafting is optional and sends the selected message and brand context to the configured provider.

For live data, supply a trusted SMART_INBOX_URL and optionally SMART_INBOX_TOKEN on the server. The app has no bundled platform credentials. Configure your own authorised integration to handle these JSON POST events.

- **sync** sends the client ID and clientName when a manager chooses Sync now. Respond with an object containing an entries array of at most 300 records. Each entry needs a stable string remoteId, channel, author, text and kind (Comment, DM or Mention). Sentiment can be Positive, Neutral, Negative or Unrated. The channel and remoteId pair prevents duplicates. The connector determines coverage, collection and sentiment classification.
- **reply** sends client, clientName, channel, kind, remoteId, reply and a unique job ID for a previously saved response. Validate the authorised client and destination, deduplicate jobs, and return {"delivered":true} only on confirmed delivery. An unconfirmed attempt is locked against resending. Check the provider before taking further action.

## Scope of this build

Start Smart runs independently. No Planable subscription, account data or proprietary service is included. This build does not provide native provider OAuth, live web crawling, automatic sentiment classification, two-way external calendar sync, a full image or video editor, or an exact simulation of each social network. It relies on a running server and separately configured connectors for external posting, message delivery and data collection. Test each account and format with a nonproduction destination before rollout.

## Client portal

Open Client portal in the left navigation. A signed-in client lands here automatically. In the offline file, messages are a private preview saved in this browser only. The sample workspace includes example messages.

For a shared conversation, run Start-Smart.cmd, create the administrator, and add a client. In Workspace, select Add login. Assign each client user the Client role and the correct client. Create separate Manager or Creator logins for team members. A team roster entry alone does not provide access. All signed-in users assigned to the same client and agency administrators can read the client's conversations. Keep internal feedback in the private team workflow.

- Use General discussion for account-wide questions. Choose a deliverable to start its own conversation. Reply quotes the original message. The portal checks for updates every four seconds while open. The unread counter applies to the selected client in this browser.
- Use the campaign filter and delivery tabs to check dates and progress. The progress bar counts published items divided by all planned items for the selected scope. An optional approval deadline can be set in the post editor. Without a deadline, the planned publication date is shown.
- A client can see a deliverable's title, channel, date, format and stage before the creative is ready. Save internal work under Team & tasks. Draft captions and internal task details stay off the client portal. Once a manager signs off, the client can open Review to approve or request revisions. Sending a message does not grant approval.
- The server stores messages with each client in its workspace data. Protect your backups. To check both sides on this computer, sign in as the administrator and open a different browser profile for the client.
- For an existing managed HTTPS reverse proxy on the server machine, SMART_PUBLIC_ORIGIN can be set to the exact HTTPS origin with no path. The proxy must preserve the public Host header and route to the loopback listener. Complete the initial administrator setup locally. Only use a hosted deployment after reviewing access, credentials, backups and retention with your team. No public endpoint is configured by default.

## First campaign

1. In Clients, add the brand, audience, contact, positioning, colour, logo and editorial guidance. Open the client before adding social handles. Each product or client has its own workspace.
2. In Team & tasks, add team members for assignment. In the server edition, create sign-in accounts separately under Workspace. Admins manage all clients and accounts. Managers handle internal review, scheduling and measurement for their assigned client. Creators draft content and can submit it for review. Clients can review their own submitted work, view the calendar and read reports. Use a separate client login to sign off on server posts.
3. Choose Plan campaign. Choose a channel and seven or thirty days. Review the editable plan. Templates are starting points and can repeat. AI drafting is optional. Create the campaign to add its drafts. Use Campaigns to build a brief manually.
4. Upload images or MP4/WebM videos in Creative library (up to 8 MB each). Add a design link in a post for Canva or another editor. No Canva account sync is included. The composer supports a primary asset and up to nine additional images or videos. Keep the pilot library small, as assets travel with workspace data.
5. In Content planner, choose Feed, Month, Week, List or Grid. Select a post to edit its creative, owner, account, date and time. Save changes before using review actions. Submit for internal review, then request revisions or approve internally. Client approval moves the post to Publishing. Content changes after submission restart review.
6. Schedule approved posts in the computer's local time. Manual scheduling creates an in-app reminder. Publish manually and mark it published only after confirming delivery. Record metrics from the published post. Publishing failures appear in the queue. Check the platform for duplicate delivery before retrying.
7. Analytics compares campaign metrics and manually entered competitor observations. PDF exports cover 7, 30 or 90 days. Reports use the latest recorded totals for posts published during the period. Missing measurements are excluded. Reach is summed and may include repeat viewers. Built-in PDF fonts have limited support for non-Latin characters. The running server saves the previous complete Monday–Sunday week and previous calendar month as PDFs, with a 30-second scheduler check. It does not backfill every missed period.
8. Track enquiries manually in Lead CRM and compare clients in Agency overview. Workspace exports JSON for inspection. For a full server backup, stop the server and copy the entire data directory, including the PDF files. Keep it private. It includes account password hashes, customer records and assets.

## Optional server integrations

Set environment variables on the server before launch. Never paste credentials into client profiles, campaign text or shared files.

- OPENAI_API_KEY enables AI drafting. OPENAI_MODEL overrides the default gpt-4o-mini. AI requests send the supplied product and campaign details, including brand notes, competitor observations or caption text. Review claims before publication. Usage charges may apply.
- SMART_WEBHOOK points to a trusted POST endpoint, such as an n8n workflow. SMART_TOKEN is an optional bearer credential. Use HTTPS outside localhost. The receiving workflow must map approved client and account identifiers to authenticated platform accounts. Reject unknown mappings and unsupported media. Direct social OAuth and provider-specific publishing workflows are not included.
- SMART_NOTIFY_URL is a separate optional POST endpoint for reminders and report notifications. SMART_NOTIFY_TOKEN sets its bearer credential. Configure routing and recipients in the receiving workflow. Use test destinations first. Setting this URL enables outbound notifications for all server clients. No automatic email or messaging is enabled by default.

### Publishing contract

Choose a matching social handle in the editor before approval. During scheduling, explicitly enable automatic publishing. Keep the server running. The scheduler sends JSON containing event "publish", client, clientName, postId, job, channel, account, caption, hashtags, firstComment, altText, format, additionalMedia (an array of data URLs) and optional primary media as a base64 data URL. Only send a success response after confirmed publication. Deduplicate by job and respond within 45 seconds with a JSON object containing a nonempty string remoteId. A timeout or unconfirmed result enters Failed for manual verification.

For automatically published posts, the same endpoint receives event "metrics" with the remoteId once daily. Return an object with a metrics property containing nonnegative integer counts. Recognised keys are Reach, Impressions, Likes, Comments, Shares, New followers and Website visits. Omitted counters become zero. Manual measurements can be overwritten by the next sync.

The notification endpoint receives event "reminder" with the client, post ID, title, owner, date and status, at most once per day for each pending state, or event "report" with the client, interval, dates, filename and pdfBase64. Return HTTP 2xx. In-app reminders work without a webhook.

## Files

Keep Orbit.html, server.cjs, Start-Smart.cmd and lib together. Public Sans, Lucide and pdf-lib are bundled for offline use. License notices are included in lib.


## Sidebar and channels

The panel button beside Start Smart closes the sidebar. The top-left button reopens it. The desktop preference is stored in the current browser. On smaller screens, close the menu using the same control, Escape or by tapping outside the menu. Expand Channels to filter the planner by social network, then select the same channel again to clear the filter. Channel counts reflect posts in the active workspace.

Social marks are bundled locally for identification. The artwork comes from the Iconify Logos collection (https://github.com/gilbarbara/logos) and Google's Google Business Profile product icon. Trademarks belong to their respective owners.

## Sample content and navigation

Each built-in demo workspace receives a one-time set of example campaigns, posts, visual assets, team tasks, review history, client discussions, leads, inbox messages, mentions, calendar notes, competitor observations and PDF reports. The dates and sample metrics are set when first loaded. These records are fictional. No social accounts are connected by the examples. User-created client workspaces do not receive sample content.

During the current session, each workspace remembers reading positions across sections. Selecting a post updates its details without rebuilding the stream. The app follows the device reduced motion preference when moving to a selected item.
