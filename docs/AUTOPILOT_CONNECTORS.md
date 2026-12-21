# DASHIO Autopilot — Connector Capabilities (official-docs check)

Checked: 2026-12-20. Sources are vendor pages that were actually opened (listed per section).
"Unverified" = could not be confirmed on an opened official page; do not claim it to customers until checked.
Scope: what each channel lets us do for the Autopilot loop: **read incoming item + attachments → extract → validate → write to sheet → prepare (not send) a follow-up**.

## Summary

| # | Channel | Officially supported for our loop | Approval / permission needed | Cost / quota that matters | Readiness for us |
|---|---|---|---|---|---|
| 1 | Outlook / Exchange Online (Graph) | **Yes**: read mail + attachments, webhooks or delta, create draft without send | Delegated `Mail.Read` + `Mail.ReadWrite` (draft) + `offline_access`; app-only needs tenant admin consent | Graph is free; webhook subscription renews ≤7 days (≤1 day with resource data) | **Needs owner action** (Entra app registration; publisher verification advised) |
| 2 | Excel on OneDrive/SharePoint (Graph) | **Yes**: append rows to a table (.xlsx only) | Delegated `Files.ReadWrite`; **no application permission** for table rows | Free; batch rows per call | **Now** (with #1 app) |
| 3 | OneDrive | **Yes**: read/download files, delta, webhooks | Delegated `Files.Read`/`Files.ReadWrite`; app-only `Files.Read.All` (admin) | Free | **Now** (with #1 app) |
| 4 | SharePoint libraries | **Yes**: via `/sites/{id}/drive`; per-site access with `Sites.Selected` | `Sites.Selected` + per-site grant by an admin/site owner (or delegated Files/Sites scopes) | Free | **Needs owner action** + customer IT admin |
| 5 | Microsoft Teams | **Partial**: read channel/chat messages possible but gated; posting via Workflows or a bot | `ChannelMessage.Read.Group` (RSC, team-owner consent) or `ChannelMessage.Read.All`/`Chat.Read.All` (admin; protected API approval for app-only). O365 connectors **retired 18–22 May 2026** | Teams Graph APIs **not metered since 25 Aug 2025** | **Not recommended** for v1 (approvals + Teams app packaging) |
| 6 | Telegram Bot API | **Yes**: receive documents/photos, webhook or polling | Bot token from @BotFather; customer must message/add the bot | Free; **getFile download ≤20 MB** (local Bot API server lifts this) | **Now** |
| 7 | WhatsApp Cloud API | **Yes**: receive media, download by media ID | Meta business portfolio, WABA, phone number, display name review; for a SaaS onboarding customers: **Tech Provider + Embedded Signup + App Review**; business verification for higher limits | Customer-initiated/service messages free; templates charged per message (since 1 Jul 2025); SAR billing from 1 Apr 2026 | **Needs owner action** (Meta verification, Tech Provider) — unofficial WhatsApp automation **not allowed** |
| 8 | Voice → data | **Yes**: Google STT, Azure Speech, OpenAI all support Arabic (ar-SA confirmed for Google & Azure) | Cloud account + API key/billing | Google V2 $0.016/min (batch $0.003/min); OpenAI `gpt-transcribe` $0.0045/min; Azure price not readable (5 h/month free tier) | **Now** (pay-as-you-go, needs a card on file → owner approval of cost) |
| 9 | ERPs + ZATCA | Odoo **yes on Custom plan only**; SAP B1 Service Layer **yes** (on-prem/partner-hosted); Business Central API v2.0 **yes**; Zoho Books API **yes** (.sa DC); ZATCA Fatoora **yes, but for the taxpayer's own EGS** | Odoo API key (Custom plan); SAP B1 user + network access to Service Layer; BC Entra app + BC "Microsoft Entra applications" setup; Zoho OAuth; ZATCA CSID via customer's Fatoora portal OTP | Zoho: 1k–10k calls/day by plan, 100/min | **Not recommended now** (one-off per customer; ZATCA is a compliance product, not a connector) |
| 10 | Gmail via Apps Script | **Yes** (our current base) | GmailApp = restricted Gmail scope; distributing to other customers needs **OAuth verification + annual CASA security assessment**; unverified = warning + 100-user cap | Consumer: 20k reads/day, triggers 90 min/day; Workspace: 50k reads/day, 6 h/day; 6 min per execution | **Now** for owner-run copies / same-domain; **needs owner action** before a distributed multi-customer app |

---

## 1) Microsoft Outlook / Exchange Online mail (Microsoft Graph)

- **Supported:** Yes.
  - Read messages; get attachments incl. raw bytes via `/messages/{id}/attachments/{id}/$value` (file attachments; reference/cloud-link attachments return 405).
  - Change notifications on `/me/messages` or `/me/mailFolders('inbox')/messages`; max lifetime **10,080 min (<7 days)**, or **1,440 min** if the subscription carries resource data. Max 1,000 active subscriptions per mailbox (all apps).
  - Delta query supported for `message` and `mailFolder` (polling fallback, no public endpoint needed).
  - **Draft without sending:** `POST /me/messages` "saves the draft in the Drafts folder"; sending is a separate `send` call. We never call it.
- **Permissions:** Read attachments `Mail.Read`; create draft `Mail.ReadWrite`; subscriptions `Mail.ReadBasic`/`Mail.Read` (delegated) or `Mail.Read` (application). Subscriptions reject write permissions when only read is needed.
  - Delegated (user signs in) is the right model for us. Whether Mail.Read/Mail.ReadWrite delegated need admin consent: commonly "No" — **unverified** (permissions reference page truncated); tenants can disable user consent entirely.
  - App-only (`Mail.Read` application) always needs tenant admin consent and should be scoped with **Exchange RBAC for Applications** (replaces Application Access Policies), otherwise it reads every mailbox.
  - Multitenant app registered after 8 Nov 2020: where the customer tenant uses risk-based step-up consent, users **cannot consent to unverified publishers**. Publisher verification is free but needs a Microsoft AI Cloud Partner Program (Partner One) ID and a custom verified domain.
- **Cost/quota:** Graph mail APIs are free. Throttling limits not checked (**unverified**).
- **Risks for a tiny company:** customer IT blocks user consent; publisher verification needs a partner account; webhooks need a public HTTPS endpoint and renewal every <7 days (delta polling avoids this). **Do not build on EWS**: disabled globally from Oct 2026, fully off Apr 2027.
- **Docs opened:**
  - https://learn.microsoft.com/en-us/graph/api/user-post-messages?view=graph-rest-1.0
  - https://learn.microsoft.com/en-us/graph/api/attachment-get?view=graph-rest-1.0
  - https://learn.microsoft.com/en-us/graph/change-notifications-overview
  - (also) https://learn.microsoft.com/en-us/graph/api/subscription-post-subscriptions?view=graph-rest-1.0 · https://learn.microsoft.com/en-us/graph/auth-limit-mailbox-access · https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview · https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/deprecation-of-ews-exchange-online

## 2) Microsoft Excel (Graph workbook API)

- **Supported:** Yes — `POST .../workbook/tables/{name}/rows` appends one or many rows (recommended to batch). Optional `Workbook-Session-Id`; async mode for long operations; 504 → retry.
- **Limits:** **`.xlsx` only** (`.xls` not supported). Files in OneDrive or SharePoint.
- **Permissions:** Delegated `Files.ReadWrite` (work/school). **Personal Microsoft account: not supported. Application (app-only): not supported** → a signed-in user's token (refresh token) is required.
- **Cost:** Free.
- **Risk:** Only works with work/school accounts and a real Excel *table* in the file; concurrent edits by users can conflict. No numeric row/payload limits documented.
- **Docs opened:**
  - https://learn.microsoft.com/en-us/graph/api/table-post-rows?view=graph-rest-1.0
  - https://learn.microsoft.com/en-us/graph/excel-concept-overview

## 3) OneDrive

- **Supported:** Yes — download content (`/content` returns 302 to a short-lived pre-authenticated URL), `driveItem: delta`, change notifications on drive root (personal and work/school).
- **Permissions:** Delegated `Files.Read` (least); application `Files.Read.All` (admin consent; tenant-wide).
- **Cost:** Free.
- **Risk:** Low. App-only `Files.Read.All` is tenant-wide; prefer delegated or `Files.SelectedOperations.Selected`.
- **Docs opened:**
  - https://learn.microsoft.com/en-us/graph/api/driveitem-get-content?view=graph-rest-1.0
  - https://learn.microsoft.com/en-us/graph/delta-query-overview

## 4) SharePoint document libraries (Graph)

- **Supported:** Yes — same driveItem APIs via `/sites/{siteId}/drive/...`; `listItem` delta; change notifications on `list`.
- **Permissions:** Least-privilege path is **Selected scopes** (`Sites.Selected`, `Lists.SelectedOperations.Selected`, `Files.SelectedOperations.Selected`): consent in Entra **plus** an explicit grant `POST /sites/{id}/permissions` (site-level grant effectively needs `Sites.FullControl.All` → customer admin). Delegated access never exceeds the user's own rights.
- **Cost:** Free.
- **Risk:** Needs a cooperative customer IT admin; site grants are a manual step per customer.
- **Docs opened:**
  - https://learn.microsoft.com/en-us/graph/permissions-selected-overview
  - https://learn.microsoft.com/en-us/graph/api/driveitem-get-content?view=graph-rest-1.0

## 5) Microsoft Teams

- **Reading messages/files — Partial:**
  - Channel messages: delegated `ChannelMessage.Read.All`; application `ChannelMessage.Read.Group` via **resource-specific consent** (team owner installs our Teams app and consents for that team only) or tenant-wide `ChannelMessage.Read.All`.
  - Chats: delegated `Chat.Read`; application `Chat.Read.All`, or `Chat.Read.WhereInstalled` for chats where our app is installed.
  - Webhooks on `chatMessage`: lifetime max **4,320 min (3 days)**; resource-data subscriptions require an encryption certificate; 1 subscription per app per channel/chat; 10,000 Teams subscriptions per tenant.
  - **Protected APIs:** Microsoft requires an extra access request (form; reviewed Wednesdays, deployed Fri/Mon) for certain application-permission Teams APIs. "Send message is not a protected API." The exact list did not render on the page — that `ChannelMessage.Read.All`/`Chat.Read.All` (app-only) and `getAllMessages` are protected is **unverified**.
  - **Licensing:** "Starting August 25, 2025, the Teams APIs are no longer metered, and no billing configuration is required."
  - Files shared in Teams live in SharePoint/OneDrive → use #3/#4 for the attachment itself.
- **Posting:** Office 365 Connectors (incl. connector-based Incoming Webhooks) **stopped working after the 18–22 May 2026 rollout**. Replacement: **Workflows app** ("When a Teams webhook request is received") / Power Automate, or our own Teams bot app. Posting via Graph app-only for normal messages: **unverified**. For us a follow-up stays a *prepared* item anyway.
- **Risk:** Needs a Teams app package, admin/owner install, possibly protected-API approval; heaviest Microsoft channel.
- **Docs opened:**
  - https://learn.microsoft.com/en-us/graph/api/channel-list-messages?view=graph-rest-1.0
  - https://learn.microsoft.com/en-us/graph/teams-protected-apis
  - https://learn.microsoft.com/en-us/microsoftteams/platform/webhooks-and-connectors/what-are-webhooks-and-connectors
  - (also) https://devblogs.microsoft.com/microsoft365dev/retirement-of-office-365-connectors-within-microsoft-teams/ · https://learn.microsoft.com/en-us/graph/metered-api-list

## 6) Telegram Bot API

- **Supported:** Yes — bots receive `document` and `photo` messages; `getFile` → download. Latest version on page: Bot API 10.3 (24 Aug 2026).
- **Delivery:** `setWebhook` (HTTPS only; ports 443/80/88/8443; `max_connections` 1–100, default 40) or `getUpdates` long polling (not both).
- **Limits:** **getFile downloads only files ≤20 MB**; bots send files ≤50 MB. Self-hosted Local Bot API Server: download without size limit, upload ≤2000 MB. Send rate ~1 msg/s per chat, 20/min per group, ~30/s bulk.
- **Groups:** With privacy mode on, bots see only commands/replies to them; to see all files in a group, disable privacy mode or make the bot admin.
- **Cost:** Free ("at no cost"); paid broadcasts (Stars) only for >30 msg/s.
- **Permission:** Bot token from @BotFather. The customer's users must start the bot or add it to a group (no access to a user's personal Telegram account — and we should not use user-account automation).
- **Risk:** Low. Telegram is less common for business docs in KSA than WhatsApp. File link validity time **unverified** (section truncated).
- **Docs opened:**
  - https://core.telegram.org/bots/api
  - https://core.telegram.org/bots/faq

## 7) WhatsApp Business Platform (official Cloud API)

- **Supported:** Yes — incoming media messages arrive by webhook with a media ID; `GET /{MEDIA_ID}` returns a URL **valid 5 minutes**; webhook media IDs downloadable for **7 days**.
  - Max sizes: document 100 MB (PDF, Word, Excel, PowerPoint, text); image 5 MB (JPEG/PNG); audio 16 MB; video 16 MB.
- **Requirements:**
  - Meta business portfolio + WhatsApp Business Account + a phone number not tied to the consumer app + display name review.
  - For a SaaS onboarding *customers' own numbers*: become a **Tech Provider**, implement **Embedded Signup**, pass **App Review** for `whatsapp_business_management` / `whatsapp_business_messaging` (Advanced access), use per-client business tokens. Tech Providers have no credit line: each client adds its own payment method and Meta bills them directly.
  - Business verification: needed for higher messaging limits, more numbers, Official Business Account.
  - Exact initial messaging limit numbers: **unverified** (limits page failed to load).
  - Policy: automation is allowed within the 24-h window, but a prompt human escalation path must be available.
- **Pricing (official pricing page):**
  - Per-message pricing since **1 Jul 2025**; template categories marketing / utility / authentication are charged.
  - Messages from users are free. Non-template replies inside the **24-hour customer service window** are free. Utility templates inside the window are free. Service conversations free since 1 Nov 2024.
  - Saudi Arabia: utility & authentication rate cuts (1 Oct 2025; auth also 1 Feb 2025); **SAR billing currency available from 1 Apr 2026** (needs a new WABA to switch currency). Actual SAR rates are in rate cards not opened — **unverified**.
  - Meta changes prices only on Jan 1 / Apr 1 / Jul 1 / Oct 1.
- **Our use case cost:** inbound docs + free-form reply prepared inside 24 h ≈ **free**; only a later template follow-up costs money.
- **Unofficial automation:** WhatsApp Terms of Service prohibit accessing/using the service "through automated or other means", "bulk messaging, auto-messaging", and creating accounts "through unauthorized or automated means" → **web-WhatsApp/QR-scraping tools violate terms and risk number bans. Do not use.**
- **AI policy note:** Press reports (Oct 2025) say WhatsApp Business Solution Terms bar general-purpose AI chatbots from 15 Jan 2026 while allowing business-specific automation; the official clause did not render on the terms page → **unverified**. Our document workflow is business-specific, but keep the AI from acting as a general assistant.
- **Docs opened:**
  - https://developers.facebook.com/docs/whatsapp/pricing
  - https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/media.md
  - https://developers.facebook.com/documentation/business-messaging/whatsapp/solution-providers/overview
  - (also) https://www.whatsapp.com/legal/terms-of-service · https://business.whatsapp.com/policy

## 8) Voice → data (speech-to-text with Arabic)

| Option | Arabic | Price (list) | Notes |
|---|---|---|---|
| Google Cloud Speech-to-Text | 19 Arabic codes incl. **ar-SA** (models `chirp_3`, `long`, `short`), ar-EG, ar-AE, ar-KW, ar-QA, ar-XA… | V2 standard **$0.016/min** (first 500k min/month); V2 dynamic batch **$0.003/min**; V1 first 60 min/month free | No free tier on V2 |
| Azure AI Speech | 18 Arabic locales incl. **ar-SA**, ar-EG, ar-AE, ar-KW, ar-QA; real-time + batch for all | Hourly prices did not render (**unverified**); free F0 tier = **5 audio hours/month** (real-time only) | Same Microsoft account as #1 |
| OpenAI | Arabic dialect support not shown on fetched page (**unverified**; language hints supported) | `gpt-transcribe` **$0.0045/min** (recommended); `whisper-1` $0.006/min (deprecated); `gpt-4o-mini-transcribe` token-priced, deprecated | File upload ≤25 MB; mp3/m4a/ogg/wav/webm etc. |

- **Fit:** WhatsApp voice notes are OGG/Opus (≤16 MB) → acceptable to all three (OpenAI lists `ogg`). Saudi dialect quality is not guaranteed by any vendor page → **test with real samples** before claiming.
- **Risk:** small per-minute costs but needs a billing account; audio may contain personal data (consent/retention).
- **Docs opened:**
  - https://cloud.google.com/speech-to-text/pricing
  - https://docs.cloud.google.com/speech-to-text/docs/speech-to-text-supported-languages
  - https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=stt
  - (also) https://azure.microsoft.com/en-us/pricing/details/cognitive-services/speech-services/ · https://developers.openai.com/api/docs/models/gpt-transcribe · https://developers.openai.com/api/docs/guides/speech-to-text · https://developers.openai.com/api/docs/models/whisper-1

## 9) ERP integrations common in KSA + ZATCA

- **Odoo:** Official external API exists (XML-RPC; API keys since v14). "Access to data via the external API is only available on **Custom** Odoo pricing plans" — **not on One App Free or Standard** (Odoo Online). Self-hosted/Odoo.sh: plan restriction not applicable (**unverified**). Odoo 20 docs list a new "External JSON-2 API" and a separate "External RPC API" page — deprecation timeline of XML-RPC/JSON-RPC **unverified** (pages refused fetch).
  - Opened: https://www.odoo.com/documentation/18.0/developer/reference/external_api.html
- **SAP Business One:** Service Layer = official REST API following OData v3/v4. Runs on the customer's/partner's B1 server → needs network access + B1 user. DB platform and licensing **unverified** (help.sap.com blocks fetch).
  - Opened: https://learning.sap.com/courses/leveraging-the-sap-business-one-service-layer/introducing-service-layer-api-terms-and-documentation
- **Dynamics 365 Business Central:** API v2.0 enabled by default online. Server-to-server via OAuth client credentials:
  - Customer admin registers/consents an Entra app (`API.ReadWrite.All` / `Automation.ReadWrite.All`).
  - Then adds it in BC "Microsoft Entra applications" with least-privilege permission sets (SUPER not allowed).
  - Licensing of S2S: not stated (**unverified**). Entities vendors/purchaseInvoices/journals: **unverified** on opened page.
  - Opened: https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/api-reference/v2.0/ · https://learn.microsoft.com/en-us/dynamics365/business-central/dev-itpro/administration/automation-apis-using-s2s-authentication
- **Zoho Books:** Official REST API v3, OAuth (`Zoho-oauthtoken`), **Saudi data centre `https://www.zohoapis.sa/books/`**, `organization_id` on every call.
  - Limits: 100 req/min per org; per day Free 1,000 / Standard 2,000 / Professional 5,000 / Premium+ 10,000.
  - Opened: https://www.zoho.com/books/api/v3/introduction/
- **ZATCA Fatoora (e-invoicing):** Official APIs exist (Compliance CSID, Production CSID, Clearance for standard invoices, Reporting for simplified) plus a Developer Portal sandbox and SDK.
  - Production onboarding is done by the **taxpayer's EGS unit with an OTP from the Fatoora portal** (ERAD SSO).
  - It is for issuing compliant invoices, not for reading data → out of scope for Autopilot. Never present Autopilot as a ZATCA-compliant invoicing solution.
  - Opened: https://zatca.gov.sa/en/E-Invoicing/Introduction/Guidelines/Documents/DEVELOPER-PORTAL-MANUAL.pdf
- **Risk:** each ERP is a per-customer project (credentials, hosting, field mapping). Better as paid add-on after a customer asks.

## 10) Google Workspace — Gmail via Apps Script

- **Quotas** (official table):

| Item | Consumer (gmail.com) | Google Workspace |
|---|---|---|
| Email read/write (excl. send) | 20,000/day | 50,000/day |
| Email recipients | 100/day | 1,500/day |
| Script runtime | 6 min/execution | 6 min/execution |
| Triggers total runtime | **90 min/day** | **6 h/day** |
| Triggers per user per script | 20 | 20 |
| Simultaneous executions | 30/user | 30/user |
| URL Fetch calls | 20,000/day | 100,000/day |
| Attachments | 250/msg, 25 MB/msg | same |

- **Triggers:** Time-driven triggers can run "as frequently as every minute"; start times may drift within a window. Installable triggers run as the creating account. **Add-ons: time-driven trigger at most once per hour.**
- **Scopes:** Gmail scope classes: `gmail.readonly`, `gmail.modify`, `gmail.compose`, `https://mail.google.com/` = **restricted**; `gmail.send`, `gmail.addons.current.message.readonly` = sensitive; `gmail.labels` = non-sensitive. Apps Script auto-detects scopes; can be pinned in `appsscript.json` `oauthScopes`. That GmailApp requests the full `https://mail.google.com/` scope is **unverified** on opened pages → either way, reading mail = restricted scope.
- **Distributing to other customers:**
  - Restricted scopes require OAuth verification **plus an annual CASA security assessment** by a Google-empanelled assessor (assurance level AL1/AL2; revalidated every year).
  - Who pays / price: not stated by Google (**unverified**; third-party sites quote hundreds to a few thousand USD).
  - Unverified apps: warning screen and **limited to 100 new users** until verified. "Limited audience" (<100 users) and testing are allowed without verification.
  - **No verification needed:** Internal apps (owner and users in the same Workspace org); Personal-mode apps (creator's account only); admin-trusted / admin-installed Marketplace apps.
- **Script copied into the customer's own account:** each copy is its own Apps Script project owned by that user. Google's pages do not explicitly address this case (**unverified**). Practical reading of "Personal mode / same-domain" rules: the user authorizes their own project past the unverified-app warning; no Google verification needed as long as we don't run a shared OAuth client for many users. The warning screen remains.
- **Risks:** consumer accounts hit 90 min/day trigger runtime quickly; 6-min execution cap needs chunking; scaling beyond copies requires verification + CASA cost every year.
- **Docs opened:**
  - https://developers.google.com/apps-script/guides/services/quotas
  - https://developers.google.com/apps-script/guides/triggers/installable
  - https://developers.google.com/workspace/gmail/api/auth/scopes
  - (also) https://support.google.com/cloud/answer/13464323?hl=en · https://support.google.com/cloud/answer/7454865 · https://support.google.com/cloud/answer/13465431?hl=en · https://developers.google.com/apps-script/guides/client-verification · https://developers.google.com/apps-script/guides/services/authorization

---

## Recommended build order after Gmail → Drive → Sheets

1. **Outlook mail + OneDrive + Excel (one Microsoft Graph app):** One Entra app covers three channels, all free, delegated consent works for most SMB tenants, and Outlook is the default mail in Saudi contractors.
2. **Telegram bot:** Zero approval and zero cost, can ship in days; good demo/fallback intake channel (20 MB file cap).
3. **Voice notes → data (Google STT V2 batch or OpenAI `gpt-transcribe`):** Cheap per minute and reuses existing intake (WhatsApp/Telegram/Gmail voice attachments); validate Saudi dialect accuracy first.
4. **WhatsApp Cloud API (Tech Provider + Embedded Signup):** Highest customer value in KSA and inbound handling is nearly free, but Meta verification/App Review takes owner time — start the paperwork now, build after.
5. **SharePoint libraries (`Sites.Selected`):** Same Graph code as OneDrive; only blocked by per-customer admin grants, so offer it to larger customers on request.
6. **Gmail as a distributed add-on (OAuth verification + CASA):** Only when we exceed the 100-user cap or want a shared app; until then keep per-customer copies.
7. **ERP write-back (Zoho Books .sa → Business Central → Odoo Custom → SAP B1):** Per-customer projects with credentials and mapping; sell as paid add-on when a customer asks.
8. **Microsoft Teams:** Heaviest approvals (Teams app, RSC/protected APIs) for a channel where files already land in SharePoint/OneDrive — read those instead.
9. **ZATCA Fatoora:** Not a connector for us; it is regulated invoice issuing. Out of scope.
