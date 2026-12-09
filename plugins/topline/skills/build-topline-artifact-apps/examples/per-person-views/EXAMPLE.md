# Per-person views

## Example user request

"When someone signs in to the sales portal, reps should see only their own
sales, managers should see their team and a team summary page, and partners
should see only their own company's numbers."

The same shape covers any "different people see different things on login":
a portal per partner, a dashboard per region, a page only finance opens.

## Fit and starting point

Read [Auth and access](../../references/auth-and-access.md) first. Topline
signs people in, decides who can open the app (Sharing) and tells the server
who they are. **The app decides what each person sees**, from its own tables,
in its own server code.

- With the Build MCP: `platform_init_artifact_app` with
  `starter: "per-person-views"`.
- In a Topline coding task: copy `scripts/artifacts/templates/per-person-views`.

Both give the same dependency-free Node app, which includes:

- the `tablesSql()` helper
- `viewerOf()`, `accessOf()` and `scopeFilter()`
- a page that shows only the viewer's pages
- a **People and access** page for the app's editors
- fourteen scaffold checks that sign in as a rep, a manager, a partner and a
  stranger against in-memory tables

When several apps should share one set of roles, see "Shared roles across
apps" below. Who can open each app, and who is an account admin, are managed
in the [Access manager](../access-manager/EXAMPLE.md) ("Admin") app instead.

## The model: roles, permissions, row scopes

| Table (rename to fit) | Holds | Example rows |
| --- | --- | --- |
| `portal_people_roles` | Who has which role | `rae@acme.com` - `rep`; `max@acme.com` - `manager` |
| `portal_role_permissions` | What each role may open or do | `rep` - `page:sales`; `manager` - `page:team` |
| `portal_row_scopes` | Which rows each person sees | `rae@acme.com` - `self`; `max@acme.com` - `team` = `north`; `pat@partner.com` - `partner` = `1002` |

- **Pages and actions** are `PAGES` entries in `src/index.js`, each with the
  permission it needs. `/_artifact/api/me` returns only the pages the viewer's
  roles allow, and the browser shows only those. Every
  `/_artifact/api/page?key=` request checks the permission again and answers
  `403` without it.
- **Rows** are filtered by `SCOPE_COLUMNS`, which maps each scope kind to the
  column that decides who sees a row:
  - `self`: the viewer's own email in `rep_email`
  - `team`: `team`
  - `partner`: `partner_id`
  - `all`: every row

  Values are bound as parameters, and a kind that isn't in the map opens
  nothing. **No scope means no rows**, never every row.
- **Who is who.** Grants store the lowercase email and, when Topline already
  knows the person, their `person_id` (the `x-platform-viewer-id` value,
  looked up in `topline.people` at grant time). A grant matches by person id
  once it has one, else by email. When a request carries no person id, the
  grant matches by the verified email alone, so the person keeps their
  access. Bind `null` for a missing id, never `''`. The read path never
  writes, so drafts can show the pages.

## Create the tables

Run each statement with `platform_run_artifact_workspace_sql` (`scope:
"company"`), or the workspace SQL tool in a coding task. Give each one
`documentation`: a description, plus a sensitivity for every column (emails
are `pii`).

```sql
create table company_data.portal_people_roles (
  email text not null,
  person_id text,
  role text not null,
  granted_by text not null
)
```

```sql
create table company_data.portal_role_permissions (
  role text not null,
  permission text not null
)
```

```sql
create table company_data.portal_row_scopes (
  email text not null,
  person_id text,
  scope_kind text not null,
  scope_value text not null default '',
  granted_by text not null
)
```

```sql
create unique index portal_people_roles_email_role on company_data.portal_people_roles (email, role) where _deleted_at is null
```

The demo pages read a fourth table, `company_data.portal_sales`. Create it
only to try the recipe as it is. For a real app, point `SALES`, `PAGES` and
`SCOPE_COLUMNS` at the person's own table instead. A synced table such as
`source_pestroutes.customers` works too: list it as `:read`.

```sql
create table company_data.portal_sales (
  rep_email text not null,
  team text not null,
  partner_id text not null,
  amount numeric not null,
  sold_at date not null
)
```

```sql
insert into company_data.portal_sales (rep_email, team, partner_id, amount, sold_at) values
  ('rae@acme.com', 'north', '1001', 100, '2026-12-01'), ('sid@acme.com', 'north', '1002', 200, '2026-12-02'), ('zoe@acme.com', 'south', '1002', 300, '2026-12-03')
```

Until a table exists or is listed in `serverTables`, the app answers with a
"Not set up yet" state that names what is missing, rather than failing.

Then make the manifest's `serverTables` list match the table names. List each
table by name; `serverTables: true` never grants the `topline.*` views:

```json
{ "serverTables": ["portal_people_roles:write", "portal_role_permissions:write", "portal_row_scopes:write", "portal_sales:read", "topline.people:read", "topline.app_access:read"] }
```

Declare **no** `tables[]` for any of these. A browser table binding can be read
by anyone who can open the app, so it would show every row and let viewers
grant themselves roles.

## Seed what the person described

Turn the request into rows with workspace SQL. Use lowercase emails and leave
`person_id` null (never `''`). Rows match by email. Once Topline knows the
person, granting the role again on People and access fills in their id.

```sql
insert into company_data.portal_role_permissions (role, permission) values
  ('rep', 'page:sales'), ('manager', 'page:sales'), ('manager', 'page:team'), ('partner', 'page:sales')
```

```sql
insert into company_data.portal_people_roles (email, role, granted_by) values
  ('rae@acme.com', 'rep', 'setup'), ('max@acme.com', 'manager', 'setup'), ('pat@partner.com', 'partner', 'setup')
```

```sql
insert into company_data.portal_row_scopes (email, scope_kind, scope_value, granted_by) values
  ('rae@acme.com', 'self', '', 'setup'), ('max@acme.com', 'team', 'north', 'setup'), ('pat@partner.com', 'partner', '1002', 'setup')
```

Ask the person who should see what if the request doesn't say. Don't invent
people.

## Who can open the app vs. what they see

Roles don't let anyone in. To limit the app to named people, set its Sharing
to **Only people added** and add them there. A partner outside the company
signs in with Google or an emailed code. The People and access page offers
everyone already on that list (from `topline.app_access`), and anyone can be
typed in by email.

## Hierarchies (downlines, regions)

A flat scope row can't express "everyone under me". For a recursive org
chart, keep the hierarchy in its own table (`person_email`, `manager_email`).
Add a scope kind whose filter is a recursive CTE over it, still bound by
parameter:

```sql
with recursive downline(email) as (
  select :viewer_email
  union
  select h.person_email from company_data.portal_hierarchy h join downline d on h.manager_email = d.email where h._deleted_at is null
)
select ... from company_data.portal_sales s where s.rep_email in (select email from downline)
```

## Shared roles across apps

When the company wants one set of roles for several apps, keep them in shared
company tables that one admin page writes and every other app reads:

- Add an `app_key` column (a short, stable name per app, such as
  `sales_portal`) to the roles, permissions and row-scope tables, and name
  them for the company (`company_data.access_grants`, `access_scopes`,
  `access_role_permissions`).
- Exactly one app lists them as `:write` and has the People and access page.
  Every other app lists them as `:read` and filters on its own key
  (`app_key = 'sales_portal'`) in `accessOf`.
- No other app may list them as `:write` or use `serverTables: true`: any app
  that can write them can change everyone's permissions. Anyone who can run
  company workspace SQL can change them too.

A person's role does nothing until they can open the app (its Sharing), and
opening an app without a role shows them nothing.

## Tests

The scaffold checks show the shape to keep as you change the rules. Add one
per real rule:

- Each kind of person sees exactly their pages and rows.
- A missing permission answers `403`.
- No scope returns no rows.
- An unknown scope kind is refused.
- A non-editor can't change access.

Check the deployed draft as the person building it. Their own roles decide
what they see. A draft can only read through server SQL, so People and
access can't save changes there (`draft_is_read_only`). To try each view on
the draft, give yourself a role with workspace SQL. After publishing, change
access on People and access. Setting `previewWrites: true` lets a draft save,
but then the draft changes real rows.

## Don't

- Decide access in browser code, or hide a page without also refusing it
  server-side.
- Build a login page or read tokens. Sign-in is Topline's.
- Interpolate scope values into SQL, or treat "no scope" as "everything".
- Give a role that can't edit the app the power to change access. Only the
  app's owner and editors can, or anyone could grant themselves more.
- Write to `topline.people` or `topline.app_access`. They are read-only.

## Handoff

Tell the person:

- which roles, pages and scopes exist
- who was seeded with what
- that editors manage them on **People and access**
- that who can open the app is set in Sharing
