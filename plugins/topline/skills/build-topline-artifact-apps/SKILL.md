---
name: build-topline-artifact-apps
description: Design, build, extend, or review applications on the Topline artifact-app contract. Use for dashboards, reports, internal tools, tenant or viewer-scoped portals, private APIs, FastMCP servers, external webhook boundaries, bounded Bedrock features, customer-published Storybook and brand references, live or precomputed SQL datasets, cache warming, materialized data products, scheduled refreshes, and questions about whether work belongs in an artifact app, connector, Scheduled Work task, or platform service.
---

# Build Topline Artifact Apps

Build the smallest truthful application that fits the artifact contract. Start new builds from a blessed template and keep runtime authority behind platform routes and brokers. For a working build, leave a deployed, smoked, validated draft for operator-controlled promotion.

First time using this skill — or unsure what a step produces? Read [Worked walkthrough](examples/worked-walkthrough/EXAMPLE.md): one small request ("summarize a visit note") taken through every section below in order, ending at the operator-controlled draft. It doubles as the minimal one-Bedrock-call reference for artifacts that do not need an agent loop.

## Try a layout before building

When someone is exploring a new screen in Builder chat, offer a quick example with made-up data if the layout is open. Show it directly when they ask what it could look like. Follow [Design first](references/design-first.md) to continue each pin’s conversation, batch only explicitly grouped notes and revise the same sample until asked to implement. A personal sample and a shared company draft have separate audiences. Explain the scope in plain language. Discuss questions in chat and honor clear implementation requests and defined reports without adding a design step. Keep technical tool names out of the conversation unless requested.

## Match the effort to the request

In chat, check `apps` action `work` for an existing app. Choose the least expensive step that satisfies the person's intent. Honor explicit preferences and avoid asking the person to pick a technical mode.

| Intent | What to do | Time and compute |
| --- | --- | --- |
| Discuss, estimate, check status or reopen an existing result | Answer from current evidence. Link the matching draft when available. | No new coding task or build |
| Explore or revise a sample layout | Use the available chat design action. Explain that values are illustrative. Look up exact company components only as needed. | Chat and a browser render, no coding sandbox |
| Explore checkbox or switch styling in an existing app | Show `apps` action `design` with appId and componentPreview immediately. Keep refinements there until asked to apply. Follow [Design first](references/design-first.md). | Local interactions, no coding or build |
| Change copy, layout or small bits of logic | For an available private save, use `run_agent_task` start or delegate with `artifactId`, `quickEditVersionId` and a clear private-save brief. | Coding time, often seconds for small edits. No deployment or full review |
| Check a calculation or behavior | Request the smallest useful check. Say what it covered. Use a running preview only when needed and available. | Tests and a running sandbox use additional compute |
| Try the updated app or change data connections | Use `apps` action `prepare` with the saved revision for a requested draft of existing edits. Use a normal build for configuration. | Build, deployment, checks and review can take minutes |
| Publish | Confirm the reviewed version still matches the draft and require explicit approval. | No new build merely to inspect a version |

For “I like A” or “use version 2”, follow [Design first](references/design-first.md) to carry the selected option from chat. A preference alone stays in discussion. Only start coding on an authorized change.

Reuse an active task with `run_agent_task` action `message`. During preparation, changes queue for later. Never interrupt or repeat the build. For a pause, open the task's chat. On failure, check the last confirmed save, explain what remains and offer one recovery step. Never retry a failed preparation automatically or silently replace a private save with a build. If a private batch cannot include a configuration change, explain that before changing scope. The running app stays unchanged by private edits. Report what the team can see in plain language.

## Classify the request before coding

1. State the user, recurring job, decision or action, data grain, freshness need, viewer boundary, writes or side effects, and failure cost.
2. Read [Capability map](references/capability-map.md) to classify the work as artifact-native, artifact-adjacent, or platform-service work.
3. Read [Choosing an app pattern](references/choosing-an-app-pattern.md) and select one blessed template from `scripts/artifacts/templates/`.
4. Do not force a queue consumer or a truly headless service into an artifact app. A recurring sync or ETL job is fine: it runs as scheduled routes that save progress and pick up where they stopped (step 6). An API-first artifact keeps a minimal private operational or documentation page at `/`.
5. One app is one artifact. When an app needs a website plus an API, or code in two languages, declare `parts` in one manifest (start from the `web-and-api` template) instead of splitting it into two artifacts. Each part builds in its own directory; static parts serve built files, server parts run on their own machine size, and routes pick the part. Use relative asset URLs and hash routes (`#/reports`) for pages inside a static part.
6. When the request is to sync data from an outside system into Topline (connect an API, copy a vendor's data, "build a pipeline like this repo"), the pipeline is a normal app the customer owns: read [Data source apps](references/data-source-apps.md). The app's own code calls the API (any auth, paging or logic it needs, ported from the docs or a reference repo), keeps the vendor's keys in app secrets, runs on its own `call_route` schedules, and writes its tables through `/api/v1/sources` into `source_<group>`, where they show on the Data Sources page with the catalog, sensitivity and access rules of any source. When a reference repo or doc is given, port its behavior table by table and list every difference for the person. Existing built-in connections keep their **data pipeline artifact** ([Data pipeline artifact](examples/data-pipeline-artifact/EXAMPLE.md), `list_pipeline_artifacts`, `read_pipeline_artifact`, `save_pipeline_artifact_draft`) for changing what they sync or when.
7. When a normal artifact app needs a published customer document collection, open [Knowledge Base-backed app](examples/knowledge-base-backed-app/EXAMPLE.md). Declare only the exact approved base and read operations in `knowledgeBases[]`; use the platform broker instead of a source binding, public HTML endpoint, bearer token, or direct Bedrock call. Hosted MCP artifacts cannot declare Knowledge Bases.
8. When people need to add or edit records in the app, or the request replaces a spreadsheet, open [Replace a spreadsheet](examples/replace-a-spreadsheet/EXAMPLE.md). Tables hold that data. While tables are on there are no private workspace tables: every table, scratch included, is a table.
9. When the app signs people in, limits who sees what, keeps roles or permissions, or invites people, read [Auth and access](references/auth-and-access.md) first: Topline signs people in, decides who can open the app and gives each person a stable id; the app keeps its own roles and permissions keyed on that id and decides what each person sees in server code. When different people should see different pages or rows after signing in, start from [Per-person views](examples/per-person-views/EXAMPLE.md) (starter or template `per-person-views`); for the company's admin app or a member directory (who can open which app, invites, removing members, who is an admin), [Access manager](examples/access-manager/EXAMPLE.md), which acts for the signed-in admin through the Topline API ([Acting for people](references/acting-for-people.md)). When the app only needs "who may click approve", open [App roles](examples/app-roles/EXAMPLE.md): an app-owned roles table checked in server code, and a "People and roles" page. Topline does not provide roles inside apps.

## Design the data and freshness contract

Read [Data freshness and materialization](references/data-freshness-and-materialization.md) before declaring datasets, source bindings, cache policy, precomputation, materialized relations, browser polling, or schedules.

- Use bounded live SQL plus a nonzero cache TTL for ordinary read-heavy dashboards.
- Use `refresh_live_cache` to warm live caches or recompute `mode: "precomputed"` datasets without creating an artifact revision.
- When `platform_capability_status` shows `families.appMessaging` available (in a Topline coding task: when your instructions say app messaging is on), an app can message people in Slack or by email (`notify`) and run one of its own routes on a schedule (`mode: "call_route"`). See [Message people and run on a schedule](references/server-runtime-recipes.md#message-people-and-run-on-a-schedule).
- Let the platform worker store precomputed results as private tenant-scoped JSON in platform object storage. Keep browser reads on relative declared `/_artifact/data/*` routes.
- Keep reusable ingestion in source tables (`source_<group>`) that other apps and chats read, not in one app's private tables. A data source app (step 6) writes them on its own schedule.
- Use `precompute_static` only when the intended output is a new static artifact revision.
- Show last successful update, current scope, partial or stale state, and recovery behavior in the application.

## Preserve runtime and security boundaries

Read [Security and runtime boundaries](references/security-and-runtime-boundaries.md) before adding APIs, secrets, viewer scoping, webhooks, Bedrock, state, or writes.

- Fetch artifact routes relatively; never call global platform `/api/*` routes from browser code.
- Keep database connections, source credentials, raw secrets, AWS credentials, and Bedrock calls out of browser bundles.
- Use declared secret bindings and server-side artifact routes for third-party APIs.
- For server code that saves to tables, stores files, accepts uploads or reads a secret, copy the contracts in [Server runtime recipes](references/server-runtime-recipes.md): company-table system columns (`_row_id`, `_version`, ...; there is no `_id`), the server table SQL helper, the `ARTIFACT_STORAGE_BINDINGS` shape, the real upload ceiling, `platformSecrets` and Python part requirements.
- Require platform viewer or tenant authorization for normal app routes.
- For the current viewer's profile in browser code, fetch `_artifact/me` under the app's base URL. It includes their display name and Auth0 subject when available. For server-side authorization and audit, use the proxy-set `x-platform-viewer-email` header. See [Viewer identity](references/viewer-identity.md).
- Serve people who are not signed in on public routes: mark a page, its assets and its api route `"audience": "public"` for a quote form, booking page or status page, and keep the back office private in the same app. Public routes go live on publish, after the person confirms the public list; drafts stay members-only. A public page writes only through server code (`serverTables: true`), never `tables[]`. See [Public form, private board](examples/public-form-private-board/EXAMPLE.md) and [Security and runtime boundaries](references/security-and-runtime-boundaries.md).
- Receive external webhooks on a webhook route: a public `api` route with a `webhook` block that names the provider headers to pass (`passHeaders`) and, for HMAC senders, a `verify` setting whose signing secret is a `secretBindings` entry. Topline passes the exact body and checks the signature before the handler runs; the app dedupes on a delivery ID in a table and answers 2xx quickly. See [Webhook receiver](examples/webhook-receiver/EXAMPLE.md) and [Webhook provider recipes](references/webhook-recipes.md). There is no platform queue or replay.
- The other machine ingress is a live validated `kind: "mcp_server"` app at exact `/_artifact/mcp`, authenticated by a platform-managed bearer that artifact code never receives. MCP server apps can't have webhook routes.
- For an MCP server, use `fastmcp-server`, keep FastMCP 3.4.7 hash-locked with stateless JSON Streamable HTTP, and leave connection, tool review, coding/chat enablement, and agent assignment to Developer Access. MCP artifacts cannot currently declare `sourceBindings`, `datasets`, or refresh schedules because machine ingress cannot authorize artifact-data callbacks; use approved secret-bound external APIs or platform-service work instead.
- Keep simple artifact chat to one bounded server-side Bedrock `Converse` call unless the operator explicitly requests a larger supported architecture.
- When the person asks for a chatbot or question box whose answers include charts or tables, open [Chatbot that answers with charts](examples/chat-result-cards/EXAMPLE.md) and use the vendored A2UI results kit: the one reviewed exception to a single Converse call, with one display tool, `show_result`, checked on the server and drawn by `ResultCards`. Do not hand-write chart components for chat answers.

## Build from maintained sources

1. In a Topline coding task, copy the selected directory from `scripts/artifacts/templates/` into `artifact-apps/<stable-slug>`. With the Build MCP (the Topline plugin) those templates are not on disk: run `platform_init_artifact_app`, with the `starter` that [Choosing an app pattern](references/choosing-an-app-pattern.md#build-mcp-starters) maps to your template.
2. Treat the package-local `artifact-app.json` as authoritative.
3. For UI-bearing apps, read [Customer brand and Storybook](references/customer-brand-and-storybook.md), inspect the customer's published design-system Storybook through its MCP, and use the vendored implementation under `src/design-system/`.
4. Use real domain language and verified data shapes. Do not ship hardcoded task, tenant, sample, or fallback rows.
5. Keep implementation notes, query mechanics, tool names, and validation markers out of the user-facing UI.

The customer can describe its brand in the design-system Storybook. Treat that published description, its rendered stories, components, tokens, and approved assets as the visual reference for app design. Also apply `$design-dashboard-interfaces` for dashboard composition and Storybook validation. Do not substitute generic styling when a published customer reference exists.

Read [Example catalog](references/example-catalog.md) and open only the closest golden specimen under `examples/`. Examples teach decisions and contract shape; blessed templates remain the copyable source foundation.

For a map, territory editor, address search, or other location-aware surface, open [Customer-scoped map](examples/customer-scoped-map/EXAMPLE.md). It shows the platform-service boundary required for customer-account Amazon Location access; it is not permission for an ordinary artifact to call Scheduling's global `/api/*` routes.

## Validate in layers

Read [Validation and lifecycle](references/validation-and-lifecycle.md) before the first commit or deployment.

1. Ground every source or relation with current catalog and schema tools.
2. Run the exact final SQL with production and warm parameter variants and declared bounds.
3. Run the package's local validation (Build MCP: `platform_inspect_artifact_app`; coding task: `validate-local` from the repository root).
4. Save the source and deploy the draft with your surface's tools (Build MCP: `platform_deploy_artifact_app` in a build session; coding task: commit, source sync and draft deploy bridge tools). The validation reference maps every step to exact tool names.
5. Poll the existing deployment when a deploy response is delayed; do not create duplicate versions or deployments to retry unknown state.
   When a tool returns `resourceAdvice`, the app ran out of memory, time, or disk: apply the suggested `resources` value and redeploy (at most twice per problem), otherwise change the code. Never ask the user about machine size. If an open problem says Topline raised the live app's size, carry that value into the manifest. See "Machine size and resource failures" in the validation reference.
6. Run rendered smoke and fix loading, browser, dataset, auth, overflow, and fallback-data failures.
7. Compare displayed headline values with bounded direct control queries.
8. Prepare validation, request review, and stop on escalation or unavailable reviewer infrastructure. The reviewer reads the page's text as it first loads; build every brief requirement, including charts, so it shows there (see "What the reviewer can check" in the validation reference).
9. Leave live promotion to the operator. If the app saves records, say in your summary that the draft can't save unless its manifest sets `previewWrites: true` (then the draft writes real rows), and that publishing (private to them until they share it) is how to try saving otherwise; never tell the person to add, edit or delete rows on a draft without `previewWrites`.

## Keep the contract maintainable

- Prefer one clear pattern over speculative flexibility.
- Add a golden example only when it teaches a materially distinct topology or boundary.
- Label proposed capabilities as proposed; never present them as current runtime behavior.
- Update the closest reference and example when the manifest or platform contract changes.
- Preserve source integration, draft deployment, validation, live promotion, and customer rollout as separate outcomes.

## Reference index

- [Capability map](references/capability-map.md)
- [Choosing an app pattern](references/choosing-an-app-pattern.md)
- [Data freshness and materialization](references/data-freshness-and-materialization.md)
- [Customer brand and Storybook](references/customer-brand-and-storybook.md)
- [Security and runtime boundaries](references/security-and-runtime-boundaries.md)
- [Auth and access](references/auth-and-access.md)
- [Viewer identity](references/viewer-identity.md)
- [Acting for people](references/acting-for-people.md)
- [Server runtime recipes](references/server-runtime-recipes.md)
- [Validation and lifecycle](references/validation-and-lifecycle.md)
- [Example catalog](references/example-catalog.md)
