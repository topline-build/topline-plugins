# Access manager (the "Admin" app)

## Example user request

"Give our admins one place to manage access: every app and who's on it,
everyone in the company with their apps, a switch to make someone an admin,
and each person's role family and locations that our other apps read."

## Fit and starting point

Read [Auth and access](../../references/auth-and-access.md) and
[Acting for people](../../references/acting-for-people.md) first.

| What | Who keeps it |
| --- | --- |
| Signing people in, a stable person id | Topline |
| Who can open each app, who is an account admin | Topline, changed by this app **as the signed-in admin** |
| Each person's Workspace (role family, locations, lock) | This app, in company tables other apps read |

- With the Build MCP: `platform_init_artifact_app` with
  `starter: "access-manager"`.
- In a Topline coding task: copy `scripts/artifacts/templates/access-manager`.

Both give the same dependency-free Node app (one `src/index.js`) with three
tabs:

- **Apps**: every app set to **Only people added**, with how many people are
  on it. Open one to add or remove people.
- **People**: everyone in `topline.people`, with their app count, an
  **Admin** switch (never on your own row) and a **Workspace** dialog. Open a
  person to see and change their apps. **Add person** invites someone as a
  member.
- **Settings**: the role families and locations the Workspace offers.
  Renaming or removing one updates everyone who has it.

Plus scaffold checks against in-memory fakes of the Topline API and the
tables: the admin gate, the approval screen, add and remove app access, the
Admin switch refusing your own row, the Workspace round trip and Settings.

To make it the company's own: set `TITLE` and `COMPANY` at the top of
`src/index.js`, and rename the tables if the company has a convention.

## Who may use it

Only account admins. On every request the app asks Topline
`GET /api/v1/members/{email}` as the signed-in person and goes on only when
the role is `admin`. Everyone else is told they need to be an account admin.

Also set the app's Sharing so only admins can open it (for example **Only
people added** with the admins).

## Manifest

```json
{
  "platformApis": ["members:read", "members:manage", "members:admin", "app_users:read", "app_users:manage"],
  "serverTables": ["admin_role_families:write", "admin_locations:write", "admin_person_workspace:write", "topline.people:read", "topline.app_access:read"]
}
```

No `tables[]`: a browser binding would let anyone who opens the app rewrite
everyone's Workspace.

## Create the tables

Run each statement with `platform_run_artifact_workspace_sql` (`scope:
"company"`), with `documentation` that gives every column a description and a
sensitivity (emails are `pii`).

```sql
create table company_data.admin_role_families (name text not null, sort_order integer not null default 0)
```

```sql
create table company_data.admin_locations (name text not null, sort_order integer not null default 0)
```

```sql
create table company_data.admin_person_workspace (
  person_id text,
  email text not null,
  role_family text,
  locations text[] not null default '{}',
  locked boolean not null default false,
  updated_by text not null,
  updated_at timestamptz not null default now()
)
```

```sql
create unique index admin_person_workspace_email on company_data.admin_person_workspace (email) where _deleted_at is null
```

Until they exist, the app shows "Not set up yet" with what is missing.
Ask the person for the first role families and locations, or let the admins
add them on the Settings tab.

## Go live (in this order)

1. **Publish** the app.
2. **Check its own site name** (Manage link > site name, for example
   `admin-tools.<company>.topline.build`). Publish assigns one if it has
   none, and opening it on a shared address redirects there. On a shared
   address or a company domain it gets no token and can never act for
   people. `admin` itself is reserved.
3. **An account admin approves Acting for people**: the app's settings,
   **Sharing and access**, **Live app** tab, section **Acting for people**
   (a draft can be approved before promoting it). Until then the app shows
   "needs approval". **Every redeploy, including a chat edit, needs a fresh
   approval.**
4. A **non-staff** admin signs in and clicks through. Topline staff on a
   support visit see "Topline staff can't act for people".

Topline tells the app why it got no token (`x-platform-viewer-status`), and
the starter shows a screen for each reason: needs approval, wrong address
(with a link to its own address), draft, staff visit, not a member, not
signed in, or unavailable (reload). With an older platform that sends no
reason, it shows the approval screen with the usual causes. The scaffold checks are the proof of the rules before go-live.

## How another app reads the Workspace

List the table as `:read` (never `:write`) and look up the viewer on every
request, by person id once known, else by email:

```js
// serverTables: ["sales:read", "admin_person_workspace:read"]
export async function workspaceOf(sql, viewer) {
  const { rows } = await sql(`select role_family, array_to_json(locations)::text as locations from company_data.admin_person_workspace
    where (person_id = :person_id or ((person_id is null or :person_id is null) and email = :email)) and _deleted_at is null limit 1`,
    { email: viewer.email, person_id: viewer.personId || null });
  return rows[0] ? { roleFamily: rows[0].role_family, locations: JSON.parse(rows[0].locations ?? "[]") } : null;
}
```

Then filter pages and rows on it as in
[Per-person views](../per-person-views/EXAMPLE.md).

## Limits

- The Apps tab lists only apps set to **Only people added**. Apps open to
  every signed-in member have no people list there.
- Removing someone from the account, signing people out and usage stats are
  not in the Topline API yet.
- Renaming or removing a role family or location updates people's Workspaces
  in a second statement. If that one fails, re-save the affected people.
- Roles and permissions **inside** each app stay with that app (see
  [Per-person views](../per-person-views/EXAMPLE.md), which also covers
  shared roles tables across apps).

## Don't

- Send the viewer token to the browser, log it, or call `/api/v1` from
  browser code.
- Hardcode admin email lists: Topline's member role is the source of truth.
- Let any other app list the Workspace table as `:write`, or use
  `serverTables: true`.
- Copy `topline.people` or `topline.app_access` into a table to edit.

## Handoff

Tell the person:

- the app's link (its own site name)
- that an admin must approve **Acting for people**, and again after every
  change to the app
- the Workspace table and the `workspaceOf` snippet for their other apps
