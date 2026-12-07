# Access manager

## Example user request

"Give our admins one place to manage permissions: a list of everyone, click a
person to see which apps they have and what they can do in each, and add or
remove access there."

## Fit and starting point

Read [Auth and access](../../references/auth-and-access.md) first.

| What | Who keeps it |
| --- | --- |
| Signing people in | Topline |
| Who can open each app (its Sharing settings) | Topline |
| A stable person id per person | Topline |
| What each person may do inside the company's apps | This app |

This app keeps those permissions in three **shared** company tables. It is
meant to be the only app that writes them. Every other app reads them and
checks them in its own server code. Topline doesn't enforce that on its own:
see "Who else can write the tables" below.

- With the Build MCP: `platform_init_artifact_app` with
  `starter: "access-manager"`.
- In a Topline coding task: copy `scripts/artifacts/templates/access-manager`.

Both give the same dependency-free Node app, which includes:

- **People**: searched from `topline.people`.
- **A person's page**: the apps on whose access lists they appear (from
  `topline.app_access`), plus their roles and row scopes per app, with add
  and remove.
- **Role permissions per app.**
- Thirteen scaffold checks against in-memory tables.

## Who may use it

- The app's owner and editors (`x-platform-artifact-access: owned`).
- People granted `access_manager: admin` in `access_grants`.

Everyone else gets `403`. Set the app's Sharing to **Only people added** with
just the admins, so nobody else can even open it.

## Create the shared tables

Run each statement with `platform_run_artifact_workspace_sql` (`scope:
"company"`), with `documentation` that gives every column a description and a
sensitivity (emails are `pii`). Use these names unless the company already has
a convention. Other apps will look for them.

```sql
create table company_data.access_grants (
  email text not null,
  person_id text,
  app_key text not null,
  role text not null,
  granted_by text not null
)
```

```sql
create table company_data.access_scopes (
  email text not null,
  person_id text,
  app_key text not null,
  scope_kind text not null,
  scope_value text not null default '',
  granted_by text not null
)
```

```sql
create table company_data.access_role_permissions (
  app_key text not null,
  role text not null,
  permission text not null
)
```

```sql
create unique index access_grants_email_app_role on company_data.access_grants (email, app_key, role) where _deleted_at is null
```

- **`app_key`** is a short, stable name for each app the permissions cover,
  such as `sales_portal` or `partner_portal`. Use the same key in that app's
  code. Write one key per app into the handoff.
- **Grants** store the lowercase email and, when Topline knows the person, their
  `person_id` (looked up in `topline.people` when granted). Granting again
  once Topline knows the person fills in the id on an email-only grant.

The manifest lists the tables as `:write` and Topline's people views as
`:read`:

```json
{ "serverTables": ["access_grants:write", "access_scopes:write", "access_role_permissions:write", "topline.people:read", "topline.app_access:read"] }
```

No `tables[]`: a browser binding would let anyone who opens the app rewrite
everyone's permissions.

## How another app reads them

In the business app's manifest, list the shared tables as `:read` (never
`:write`) next to its own tables:

```json
{ "serverTables": ["sales:read", "access_grants:read", "access_scopes:read", "access_role_permissions:read"] }
```

In its server code, look up the viewer's access for its own key on every
request. Read the viewer from the proxy headers as in
[Per-person views](../per-person-views/EXAMPLE.md). Then filter pages and rows
exactly as that example does:

```js
const APP_KEY = "sales_portal";
// By person id once the grant has one, else by email. A request without a person id
// (:person_id is null) matches by its verified email. Bind null for a missing id, never "".
const MATCH = "(person_id = :person_id or ((person_id is null or :person_id is null) and email = :email)) and app_key = :app_key and _deleted_at is null";

export async function accessOf(sql, viewer) {
  const who = { email: viewer.email, person_id: viewer.personId || null, app_key: APP_KEY };
  const roles = (await sql(`select distinct role from company_data.access_grants where ${MATCH}`, who)).rows.map((r) => r.role);
  const permissions = roles.length
    ? (await sql(`select distinct permission from company_data.access_role_permissions where app_key = :app_key and role in (${roles.map((_, i) => `:r${i}`).join(", ")}) and _deleted_at is null`,
        { app_key: APP_KEY, ...Object.fromEntries(roles.map((role, i) => [`r${i}`, role])) })).rows.map((r) => r.permission)
    : [];
  const scopes = (await sql(`select scope_kind, scope_value from company_data.access_scopes where ${MATCH}`, who)).rows;
  return { roles, permissions, scopes };
}
```

## Who can open an app

That stays with Topline:

- Each app's Sharing settings decide who can open it.
- The person's page lists the apps they're on the access list of, from
  `topline.app_access`.
- Members also open apps shared with the whole company, which have no row
  there.

To give someone a new app, add them in that app's Sharing (**Only people
added**), then grant their role here. A role without access to open the app
does nothing. Access to open the app without a role shows them nothing.

## Seeding

Ask the person:

- which apps the access manager covers (their app keys)
- the roles and permissions for each app
- who the first admins are

Insert them with workspace SQL (lowercase emails, `person_id` left null,
never `''`), for example:

```sql
insert into company_data.access_grants (email, app_key, role, granted_by) values ('cindy@acme.com', 'access_manager', 'admin', 'setup')
```

## Tests

The scaffold checks show the rules to keep:

- An admin, and the app's editors, can manage.
- Anyone else gets `403`.
- Grants and scopes are stored per app key, with lowercase emails.
- A bad app key is refused.
- Revokes remove the grant.
- People search still works before Topline's people views exist.

- An admin whose person id is missing still matches by email, and a grant
  saved with an empty id matches nobody else.
- A real failure of Topline's people views is an error, not an empty list.

On the deployed draft, open it as an editor and check the people list and a
person's page. A draft can only read through server SQL, so it can't save
grants (`draft_is_read_only`). Seed the first admin with workspace SQL, and
manage access after publishing. Setting `previewWrites: true` lets a draft
save, but then the draft changes real rows.

Until the tables exist or are listed in `serverTables`, the app shows a "Not
set up yet" state that names what is missing.

## Who else can write the tables

Listing the tables as `:read` keeps a business app from writing them. Two
other routes can still write them:

- An app with `serverTables: true` can read and write every company table,
  the access tables included. Its editors could grant themselves
  `access_manager: admin`. Give every other app a `serverTables` list.
- Anyone who can run company workspace SQL (in chat or a coding task) can
  change the rows directly.

Treat the access tables like any other company data: whoever can change
company tables can change who gets what.

## Don't

- Let any other app list the access tables as `:write`, or use
  `serverTables: true`. Any app that can write them can change everyone's
  permissions.
- Bind them to the browser with `tables[]`.
- Copy `topline.people` into a table to edit. It is read-only. Names and
  emails change in Topline, and the view always shows the current ones.
- Use the access manager to let people into an app. That is the app's
  Sharing.

## Handoff

Tell the person:

- the app keys
- the roles and permissions per app
- who the admins are
- how a business app reads the tables (the `accessOf` snippet above)
