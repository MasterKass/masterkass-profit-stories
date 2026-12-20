- CRM board: mk_tasks, PIPELINES in task-board.ts; status derives from stage.
- CRM processing derives from pipeline stages via taskNeedsMaster, separately from assignee_phone; intake assigns the default master, while human-stage transitions record handoff for history and notification delivery.
- Visible task numbers start at 1001 (taskNumber/taskIdFromNumber in task-board.ts: durable record ID plus 1000); storage, URLs, push keys and actions keep the raw ID, so no data is renumbered, and the AI plan converts numbers back in parseAiPlan; client work reads use only the session phone and a narrow DTO without internal events/files, to keep accounting private.
- CRM search: crm.server.ts; manual deals link picked or phone/INN-upserted contacts.
- Preview board: demo deals from task-board-demo.ts when no DB; moves stay local.
- Task assignee & history: TASK_MASTERS + active engineers (task-board.ts); owners never auto-claim on move; every move/assign logs to mk_task_events.
- CRM push uses a messaging-only worker, session-owned subscriptions, provider allowlisting and leased delivery keys; Selectel setup preserves VAPID keys and a minute tick delivers while tabs are closed.
- Task files: bounded PostgreSQL binary storage on Selectel, private session/task-scoped functions; preview uploads remain explicitly local so no staff files go to public storage.
- Master AI assistant: task-ai.functions.ts proposes a plan validated by parseAiPlan (task-ai.ts); it is applied only after the master confirms, via the same task actions, so history is always logged.
- Client cards: self-registered company/contact/Evotor registers/services in mk_client_cards (client-cards*.ts, form /client-register); public submit validated by clientCardSchema, list staff-only; Selectel uses local(), drafts use Cloud, never server memory.
- Client numbers start at 1 and equal the durable card ID (clientNumber), never list position; search before limiting records. Engineer loader and client-cards.query.ts share URL-based query options to keep reload and navigation consistent.
- Legacy CRM contacts/companies stay nested separately from self-registered clients, because existing records do not prove consent.

- Public support intake uses support.functions.ts validation and transactional support.server.ts persistence with a durable submission UUID; contact prefill uses navigation state, never URL parameters, to avoid leaking personal data.
- Calendar events (calendar*.ts, mk_calendar_events) are personal and shared across all cabinets of one person: every read and write is scoped to the session phone only, never to request input or cabinet (cabinet is stored just as the place of creation); day/time are stored as wall-clock strings so no timezone shifts an event.
- Owner, director, accountant and engineer cabinets share EventCalendar and its session-role allowlist, so the same private event actions work in each supported cabinet.

- Calendar completion uses a dedicated session-phone-scoped update in both stores, preserving event content; pendingEventCount drives today’s badge, so completed events remain visible but do not count.
- Tasks show a registered client by phone match (attachClients, staff board reads only); push delivery and client cabinet reads skip it, to keep them lean and private. Site intake upserts mk_crm_contacts by phone keeping the existing name/company, so a repeat request never creates a second client.
- One phone — one client card: site intake (addTask, saveSupport → rememberSiteClient) and the self-registration form both go through upsertClientCard + mergeClientCard, which only fills empty fields, because public forms must not overwrite a client; the card write runs after the task is saved and never fails the request. scripts/backfill-client-cards.mjs repeats the same rule for past site requests on Selectel.

- Invitations are not limited to masters: masters keep opaque HMAC tokens resolved against active masters, while partners and non-master owners get sealed (encrypted) tokens re-checked against their current login role, so no phone goes in URLs and no registry or schema is required. Only a master referrer becomes the task assignee; verified referral metadata (with kind) stays in mk_client_cards.source, preserving the first referrer.
- Referral /support intake shows only category, phone and explicit consent; staff sessions cannot submit client intake or full cards, a partner session cannot submit through an invitation link, and point creation is denied server-side, because the client must act personally. Consent validation records an action, not proof of device ownership.
- Client cash status is read per card by phone in client-cash.server.ts (mk_subscriptions via linkState, devices via devicesForPhones) and shown inside the client card, so there is no separate points list; legacy mk_points rows become cards through the same fill-only upsertClientCard on list load, keeping one phone — one client. A failed status read must never hide the client list.

- Site AskAi calls site-ai.functions.ts; site-ai.server.ts consumes Gateway Responses streams with current chat history and model-specific knowledge. Public chat exposes no client records or tools; errors never masquerade as AI replies. Legacy ask-ai.ts remains deterministic reference content.

- Public site chat uses server-only provider calls with bounded text/history, contact minimization and no automatic inference replay; the UI preserves failed input and discloses external AI processing.
- Site chat and CRM proposals use yandex-ai.server.ts on Selectel (DATABASE_URL) or when Yandex environment settings exist; otherwise preserve Gateway preview calls. Never fall back across providers after a failure, so live CRM data stays with the configured provider; task-ai.server.ts owns proposal generation, while authenticated task-ai.functions.ts owns access and confirmation actions.

- Service clients log in through the existing confirmed-phone flow: resolveLoginRole checks known clients only when no staff record exists, so suspended staff cannot fall back to client access.
- client-cabinet*.ts returns only session-owned profile/subscription data and submits requests through saveSupport with server-derived phone/name; client history is shared before and after a tariff, never copied or rebound.
- Client cabinet without a point renders real service history, not DemoCabinet; subscriptions can supply a point DTO without a legacy mk_points record, because self-service clients never create points manually.
- The owner opens the client cabinet through canOpenClientCabinet, reading and submitting only for the session phone like any client, so owners can see the service as a customer without a second account; engineers and partners stay excluded. The director example (DemoCabinet) opens only by an explicit preview-only button, never as a default view.

- Blog topics (blog-topics*.ts, mk_blog_topics) hold only the topic, the author's raw story and a status, owner-session-checked; article text stays in content/blog, and topicBrief is the copy-paste bridge to Lovable, because Lovable cannot read the Selectel store.
