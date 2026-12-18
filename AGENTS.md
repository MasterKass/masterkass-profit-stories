<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Blog content lives in mk_blog_posts, not bundled code; read bounded pages and individual articles via blog*.ts using the existing Selectel/Cloud split, because the publication collection keeps growing. Store only public editorial text here; reviewed gates search metadata, sitemap and RSS until the intended author approves.
- Blog article text is authored only in content/blog/<slug>.json; scripts/sync-blog.mjs (postbuild) upserts it into the server store, `--sql` serves Cloud and `--seed` db/seed.sql, so one edit reaches every store.

- Keep the welcome photo scene in a browser-safe standalone React component with CSS perspective and scroll effects; it remains replaceable without changing the lower page sections.
- Bundle the real welcome-scene photographs (five now) as local JPEG imports; self-hosted deployments cannot serve Lovable's relative asset endpoints.
- Scope welcome-screen colors to semantic CSS tokens so its light palette does not recolor the existing service and pricing sections.
- Home page sections below the welcome scene live in src/components/home-sections.tsx, styled via scoped --mk-* tokens; the bottom wrapper .mk-tail carries the spectrum gradient so blocks can be reordered without touching the hero.
- The day-in-the-life comic renders inline as a full magazine spread at the end of the service page (src/components/day-comic.tsx), never behind a preview button or in a dialog, and panels are laid out in justified rows that keep each artwork's own aspect ratio (.mk-comic-row), because cropping cuts the speech bubbles baked into the artwork.
- Inner pages return home via the shared corner circle in src/components/back-home.tsx (.mk-back-home), so the way back needs no scrolling.
- .mk-card is unlayered CSS with display:block, so it beats Tailwind's flex utility; a card that needs flex layout (like bottom-aligned footnotes) must declare display:flex in its own .mk-* class in src/styles.css.
- Tariff data and AI-unit numbers live in src/lib/tariffs.ts and are asserted by src/lib/tariffs.test.ts; change the figures only together with the billing decision they come from.
- FAQ items in src/components/home-sections.tsx are {q, a: string[]} objects and every answer paragraph renders as its own <p>, so long trust answers stay readable on phones; add new questions in that same shape.
- Shared footer links target existing pages or section IDs; home initialization must preserve hash navigation so links from inner pages reach the requested section.
- Evotor cash-register data reaches cabinets only through the server function in src/lib/evotor.functions.ts (token in a server secret) with pure math in src/lib/evotor.ts, so the token never reaches the browser and the sums stay testable.
- Service leads and tasks (site forms, FN replacement, link-silence check) go to the internal mk_tasks queue via src/lib/tasks.server.ts (Selectel PostgreSQL); the 24h dedup reads mk_tasks, because Bitrix24 was dropped and worker memory does not persist.
- Эвотор: чеки на /api/public/evotor/receipts (токен EVOTOR_WEBHOOK_TOKEN), расчёт баллов в src/lib/evotor-receipt.ts; балансы МК Бонус хранятся в mk_guests, история в mk_bonus_ops; один чек меняет баланс один раз (функция mk_apply_bonus); баланс для кассы — /api/public/mk-bonus/balance.
- МК Бонус для кассы: списание через /api/public/mk-bonus/redeem (функция mk_redeem_bonus, requestId защищает от двойного списания), лимит в src/lib/mk-bonus.ts; подключения Эвотора — /api/public/evotor/events (mk_evotor_accounts), кассы — /api/public/evotor/devices (mk_devices); все адреса проверяют EVOTOR_WEBHOOK_TOKEN.
- Persist validated, normalized contacts in trial sessions and resume past contacts only with a valid phone; this keeps every signup entry path compatible with Evotor link validation.
- Keep the client account presentation separate from the director dashboard; unavailable personal, billing and device data must stay empty rather than inherit shared demo values.
- Login sessions: after the server confirms a phone it sets HttpOnly Lax mk_session (365 days, HMAC claims via LOGIN_CODE_SECRET, src/lib/session-token.ts), renewed per visit; mk_sessions is best-effort (SHA-256 of sid) for logout only, so login never depends on the database.
- Pending call-login state and last phone live in localStorage and are rechecked at once: MIUI kills the tab during calls.
- The owner space (/owner, src/components/owner-dashboards.tsx) shows only real figures; until a data source is wired (Bitrix24, Evotor, card payments) values stay at zero, never invented, so the owners see the true picture.
- Regional contacts use a declarative city list and shared dialog on /contacts; render office addresses only when provided so expansion needs no page redesign or fabricated locations.
- Clients and subscriptions live in mk_clients/mk_subscriptions (phone digits-only via normPhone); onboarding saves tariff, linkEvotorInstall starts the 30-day period once via src/lib/clients.server.ts, and /owner reads counts through owner-session-checked getOwnerTrialCounts, so the funnel no longer depends on Bitrix24.
- Employee profiles and roles live separately in mk_employees/mk_employee_roles; owner-cookie-checked functions register engineers atomically and all phone login/session paths use getLoginRole with canonical phones and active checks, preventing duplicate identities and access after suspension.
- Demo phones (+7900000000X, code 1234) work only on preview hosts (src/lib/preview-host.ts via request URL, or LOVABLE_SANDBOX=1 together with LOVABLE_DEV_SERVER=true for drafts on localhost); мастеркасс.рф drops demo sessions so a shared code never touches real data; PREVIEW_OWNERS map to real owner phones.
- Owner cabinets list: OWNER_CABINETS in src/routes/login.tsx.
- Preview iframe drops mk_session on phones: preview uses SameSite=None + X-MK-Session header (src/lib/preview-session.ts); live uses the cookie only.
- Staff/sessions/clients/points: local() if DATABASE_URL, else Cloud.
- Points are read-only in the staff cabinet; addPoint always refuses and no staff createPoint helper exists, because clients must submit their own consent. "Connected" remains linkState in points.ts.
- Evotor installs/devices: src/lib/evotor-accounts.server.ts (local() or Cloud), so webhooks and linking share one store.
- CRM: site leads in addTask upsert mk_crm_contacts (phone)/mk_crm_companies (INN) + firstLeadStep, so no lead lacks a next step.
- /cabinet uses getClientCabinet for session-owned service history with or without a point; DemoCabinet opens only from an explicit preview-only button for owners, never by default and never as a missing-data fallback.

- Support intake categories and destinations live in src/lib/support.ts; server persistence and the Cloud RPC must agree on pipeline and first stage, so customer selection is preserved in CRM. Scope form styling to .mk-support-form to avoid changing other forms.
- ERVK uses its own pipeline in PIPELINES; keep task input validators and support routing aligned, because staff actions and intake must accept the same pipeline IDs. Preserve the existing internal support category ID for retry compatibility.
- Short support intake derives the task description from the validated category when no details are supplied, so removing the details field never blocks persistence.
- Customer-requested FN/OFD replacement and marking use dedicated pipelines, separate from automated FN care; register their IDs in all staff validators and support destinations so tasks stay actionable.
- Client card form (/client-register) reuses .mk-support-form field styling so its inputs stand out like the support intake form.
- Installed-app icons use the BrandMark facet colors converted by a browser to sRGB, an opaque white square and centered inset geometry; public/crm-icon.svg is the raster master, and versioned icon URLs avoid stale installation caches. Keep legacy icon URLs available for existing installs.
