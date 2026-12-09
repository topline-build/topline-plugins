# Viewer Identity

Topline signs viewers in and decides who may open an app before any request
reaches it. Artifact code never handles Auth0, sessions, cookies, or tokens.
Instead, the platform proxy tells the app's server code who is viewing through
request headers.

## What the app receives

Every request the proxy forwards to app server code carries these headers:

| Header | Value |
| --- | --- |
| `x-platform-viewer-email` | The signed-in viewer's email, trimmed and lowercased. Absent when the viewer is anonymous (see below). |
| `x-platform-tenant-id` | The tenant (company) that owns the app. |
| `x-platform-artifact-access` | How the viewer reached the app: `owned`, `shared`, `tenant`, `public`, or `internal`. |
| `x-platform-artifact-id`, `x-platform-artifact-version-id` | The artifact and the exact version serving this request. |
| `x-platform-viewer-id` | The signed-in viewer's stable person id in this company: the same in every app, never reused. Absent when anonymous. Key your own people and roles rows on it. |

The proxy forwards only `accept`, `accept-language`, and `content-type` from
the browser and sets every `x-platform-*` header itself, so a viewer cannot
forge them. Read the `x-platform-*` names; the unprefixed `x-viewer-email`,
`x-tenant-id`, and `x-artifact-access` copies are legacy.

Browser code can ask the platform directly with `GET` to `_artifact/me` under
the app's base URL (see below).

Use the proxy headers for server-side identity. For the viewer's display name
or Auth0 subject, use the browser route below.

## When the email is present

Treat a missing email as an anonymous viewer, never as an error to work around.

| How the viewer opened the app | `x-platform-viewer-email` | `x-platform-artifact-access` |
| --- | --- | --- |
| Topline member or collaborator signed in with access to the artifact | Present | `owned`, `shared`, or `tenant` |
| Live app limited to **Only people added**, opened by an approved person (on a Topline address or a company domain) | Present | `public` |
| Live app set to **Anyone with the link** | Present only if the visitor happens to be signed in to Topline in that browser; treat as anonymous | `public` |
| Platform machine call to a `kind: "mcp_server"` app at `/_artifact/mcp` | Absent | `internal` |
| A public route (`audience: "public"`) opened by anyone who can't already see the app, signed in or not | Absent | `public` (and `x-platform-route-audience: public`) |

`public` describes the link, not whether the viewer signed in. Decide
"signed in or not" from the email header alone.

Support "view as" does not apply inside an app: a Topline staff member using
"view as" reaches the app with their own email, not the impersonated person's.

## Browser code: `/_artifact/me`

Every hosted app, static or not, gets a platform route that answers who is
viewing. From the app's root page, fetch it relatively so draft, live, and
version paths all reach it (the profile fields below are filled in only on the
live app's dedicated subdomain):

```js
const me = await fetch("./_artifact/me").then((r) => r.json());
// { signedIn: true, email: "viewer@example.com", displayName: "Example Viewer",
//   auth0Subject: "auth0|example", access: "shared", tenantId: "..." }
```

From a nested page, resolve `_artifact/me` against the app's base URL
with a trailing slash, such as `new URL("_artifact/me", appBaseUrl)`.

On the live app's dedicated Topline subdomain, Topline looks up the signed-in
viewer's own record in the app's company.
`auth0Subject` is the exact Auth0 `sub` saved at sign-in. Either profile field
can be `null` if the value is missing or the viewer has no active customer
membership in the company (for example a Topline staff member, or someone
added to an **Only people added** app from outside the company).

Both profile fields are always `null` on draft and version paths, shared
addresses (including the company's own subdomain), custom domains, apps
published with **Anyone with the link**, viewer-token visits, support "view
as" sessions, and dev sandbox previews.

The platform answers it before the app sees the request, with
`Cache-Control: no-store`. It accepts only `GET` and `HEAD`. Apps cannot declare
their own `/_artifact/me` route; paths under it, such as `/_artifact/me/prefs`,
are still the app's.

When access comes through **Anyone with the link**, the endpoint reports
`signedIn: false` and `email: null`. A viewer with direct Topline access to
the same app can still receive their email.

Use it only to display who is signed in. Anything the browser holds can be
edited, so never send this email back to your own server as proof of who is
asking. Server code reads the headers instead.

## Using it

- **Personalize the page.** Fetch `./_artifact/me` from browser code and greet
  the viewer by `me.displayName ?? me.email`. Use the proxy headers for
  authorization on your server.
- **Scope data.** Filter server-side by the header email. For the platform
  `customers` binding, use the viewer-scoped binding instead; the platform
  filters it for you.
- **App-specific roles.** See [Roles inside your app](#roles-inside-your-app).
- **Writes and audit.** Record the header email as the actor on every write.
- **Require sign-in.** Return `401` when a route needs a viewer and the email is
  missing. For an app that must never be anonymous, also set `viewerPolicy` to
  `private` or `tenant` and do not publish it with **Anyone with the link**.

Python (FastAPI), as in the `python-api` template:

```python
from typing import Annotated
from fastapi import Depends, Header, HTTPException


def current_viewer(
    email: Annotated[str | None, Header(alias="x-platform-viewer-email")] = None,
    access: Annotated[str | None, Header(alias="x-platform-artifact-access")] = None,
    tenant_id: Annotated[str | None, Header(alias="x-platform-tenant-id")] = None,
):
    email = (email or "").strip().lower()
    if not email:
        raise HTTPException(status_code=401, detail="platform_session_required")
    return {"email": email, "access": access, "tenantId": tenant_id}


@app.get("/_artifact/api/me")
def me(viewer=Depends(current_viewer)):
    return viewer
```

Node (`artifactApp(req, res)` handler):

```js
function currentViewer(req) {
  const raw = req.headers["x-platform-viewer-email"];
  const email = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  if (!email) return null;
  return {
    email,
    access: req.headers["x-platform-artifact-access"] ?? null,
    tenantId: req.headers["x-platform-tenant-id"] ?? null
  };
}
```

## Roles inside your app

Topline does not supply roles. Sharing decides who can open an app; the app
decides what each person may do inside it (approver, rep, helpdesk agent).
Every app with roles follows the same pattern; the full code is in
[App roles](../examples/app-roles/EXAMPLE.md).

- **One roles table per app**, a company table such as `<app_slug>_roles`
  with `email` (lowercase), `role`, `granted_by` and `granted_at`, unique on
  email plus role. Add a `person_id` column (the `x-platform-viewer-id`
  value), fill it when the person first arrives, and match on it once set:
  it is the key other tables and apps share (see
  [Auth and access](auth-and-access.md)). Read and write it only from server code
  (`serverTables: true`); declare no `tables[]` binding for it.
- **Check on the server, every request.** Read the viewer from
  `x-platform-viewer-email`, look up their roles with server table SQL (or a
  cache of at most 60 seconds), and answer `403` when the role is missing.
  The browser may read roles from the app's own `GET ./_artifact/api/me`
  (`{ email, roles }`) to hide buttons, but never decides access.
- **No lock-out, no seeding.** A viewer whose `x-platform-artifact-access` is
  `owned` (the app's owner and editors) can always manage roles. The app may
  also grant a `role_manager` role to people who don't edit the app.
- **A "People and roles" page** (`#/people`) where managers add someone by
  email and remove them; every change records `granted_by`. Adding a role
  doesn't share the app, so the page reminds the manager to share it in
  Topline.
- **The customer's own setup** maps in through the lookup: plain email rows
  (default), domain rules in `<app_slug>_role_rules` (`*@finance.acme.com`),
  or a synced roster joined on email.
- **Public routes** never read roles: an anonymous visitor has no email.

Don't hardcode email lists in code or env, decide access in browser code, or
share one roles table across apps (any app that declares a table can write
all of it, so one app could change another's permissions).

## Testing locally

Local runs have no proxy, so send the headers yourself, for example
`curl -H "x-platform-viewer-email: viewer@example.com" -H "x-platform-artifact-access: owned" ...`.
Cover both the signed-in case and the missing-email case in the app's tests.

## People in this account

Two read-only views list the account's people, so app code can show "who has
access" or join people to its own tables without keeping a copy:

- `topline.people`: one row per account member and per person who has
  opened, or been added to, one of the account's apps. Columns: `person_id` (the stable
  `x-platform-viewer-id`), `email`, `display_name` (null when unknown),
  `is_member` (an active member of this Topline account; false for an outside
  app user or an archived member), `member_role` (`admin`, `member`, or null
  when not a member), `first_seen_at`. Topline staff are never listed. Every
  member has a row from the moment they join, so a member can be granted
  access before they first open an app. Preview test identities are not
  people: they never appear here, so join `topline.app_access` to it with a
  left join if such a row could matter.
- `topline.app_access`: one row per person on an app's **Only people added**
  list, for apps that are not archived. Columns: `person_id` (uuid), `email`,
  `app_id` (uuid), `app_title`, `added_by` (`user:<email>`, `app:<id>`,
  `api_key:<id>`, or `topline_staff` for Topline support), `added_at`,
  `last_signed_in_at`, `last_sign_in_method`, `status` (`active` or
  `suspended`).

Each view shows only this account's rows. They are listed under **topline**
in the Data explorer, chat SQL can read them, and server table SQL can read
them when the manifest lists them. Like any table, an admin can limit them
with Data access rules, and with **New tables start: admins only** they start
admins-only until an admin shares them:

```json
{ "serverTables": ["partner_vendors:write", "topline.people:read", "topline.app_access:read"] }
```

```sql
select p.person_id, p.email, p.display_name, v.vendor
from topline.people p
join company_data.partner_vendors v on v.person_id = p.person_id::text
where p.is_member = false
```

Browser `tables[]` bindings can't name them: read them in server code and
send the browser only what the viewer may see.

Never write to them. Any statement that would change them (or a company view
over them) is refused with `topline_view_read_only`. Change who can open an
app in its Sharing settings (Live app access > **Only people added**);
`GET /api/artifacts/<app id>/app-users` lists an app's people. Keep your app's
own permissions (which vendor a partner sees, what a manager approves) in its
own company tables keyed on `person_id`, and decide access in server code.
