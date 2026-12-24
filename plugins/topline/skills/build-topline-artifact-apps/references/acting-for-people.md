# Acting for people

An app can call the Topline API **as the person using it**: list the
account's members, invite one, make someone an admin, or add and remove people
on an app's "Only people added" list. Topline checks that person's own rights
on every call, so the app can never do more than the signed-in person could do
in Topline themselves.

The [Access manager](../examples/access-manager/EXAMPLE.md) starter (the
"Admin" app) is built on this. Read [Auth and access](auth-and-access.md)
first.

## Which tool for which job

| The app needs to | Use |
| --- | --- |
| Show who is in the account, or who is on each app's list | `topline.people` and `topline.app_access` views (`serverTables` `:read`) |
| Add or remove someone on an app's list, invite a member, change who is an admin | The Topline API, acting for the signed-in person (this page) |
| Keep roles, locations, teams or anything else the company decides | The app's own company tables |

The views are read-only. Never copy them into a table to edit.

## How it works

1. **Declare the scopes** in `artifact-app.json`. Only these five exist:

   ```json
   { "platformApis": ["members:read", "members:manage", "members:admin", "app_users:read", "app_users:manage"] }
   ```

   | Scope | Allows |
   | --- | --- |
   | `members:read` | `GET /api/v1/members`, `GET /api/v1/members/{email}` |
   | `members:manage` | The reads, plus `POST /api/v1/members` (invite), `POST /api/v1/members/{email}/invite` (resend), `PATCH /api/v1/members/{email}` (`seat_tier`, `profiles`, `memory_access`), `DELETE /api/v1/members/{email}` (remove, `204`), `DELETE /api/v1/members/{email}/invite` (withdraw a pending invite) and `POST /api/v1/members/batch` `{ "operations": [{ "op": "add" \| "update" \| "invite" \| "remove" \| "withdraw_invite", ... }] }` (one result per row) |
   | `members:admin` | On top of `members:manage`: `PATCH /api/v1/members/{email}` with `{ "role": "admin" }` or `"member"`, only when the person holds account admin rights |
   | `app_users:read` | `GET /api/v1/apps` (every app the person can share: `app_id`, `title`, `live_url`, `access`, `people`, `usage` { `views_7d`, `views_30d`, `days_opened_30d`, `people_30d`, `people_this_month`, `last_opened_at` } or null; `?limit=` up to 500, `?cursor=` from `next_cursor`), `GET /api/v1/apps/{appId}/users` |
   | `app_users:manage` | `POST /api/v1/apps/{appId}/users` `{ "email", "display_name"?, "make_named_only"?, "send_invite"? }` (`send_invite: true` emails Topline's invite with the app's live link; the answer's `invite` is `{ "status": "queued" }` or `{ "status": "not_sent", "reason" }`), `POST .../users/{email}/invite` (send it again: at most one per person per app every 10 minutes, else `429 invite_recently_sent` with `retry_after_seconds`), `PATCH .../users/{email}` `{ "status": "suspended" \| "active" }`, `DELETE .../users/{email}` |

   The same two scopes also open the person-first directory across apps
   (`app_users:read` reads, `app_users:manage` writes): `GET /api/v1/app-people`
   (filters `q`, `app_id`, `status`, `is_member`, `has_apps`; pages by
   `cursor`), `GET /api/v1/app-people/{person}`, `POST .../{person}/apps`
   `{ "app_ids": [...] }`, `DELETE .../{person}/apps/{appId}`,
   `POST .../{person}/suspend` and `/resume`, and `POST /api/v1/app-people/batch`
   `{ "operations": [{ "op": "add" | "remove" | "suspend" | "resume", "email", "app_ids"? }] }`
   (up to 1,000 person x app operations, one result per row). An admin reaches
   every app; anyone else only their own. Members with no apps are listed only
   when the app also declares `members:read`.

   A member row carries `status`: `active`, `invited` (invite sent, never
   signed in: resend or withdraw it), `chat_only`, or `archived` (removed;
   `?status=archived` lists only those). `GET /api/v1/members` pages by
   `?limit=` (up to 500) and `?cursor=` from `next_cursor`. Member invites
   answer `invitation` (`queued`, or `not_required` for a chat-only member,
   who signs in through chat); app adds answer `invite`, whose `not_sent`
   reasons are `invite_recently_sent` (with `retry_after_seconds`),
   `no_live_address`, `person_suspended` and `not_on_app`.

   Declare only what the app uses. With the scopes declared, the deploy
   check lets server code name `"/api/v1/members`, `"/api/v1/apps` and `"/api/v1/app-people`.
   Any other literal `/api/...` path is still refused.

2. **Call the API from server code only.** On each request from a signed-in
   member, Topline adds two headers:

   | Header | Value |
   | --- | --- |
   | `x-platform-viewer-token` | A short-lived token for this person and this request. Never send it to the browser or log it. |
   | `x-platform-api-origin` | Where the Topline API lives. Build every URL from it. |

   ```js
   export function platformApi(req) {
     const token = req.headers["x-platform-viewer-token"];
     const origin = String(req.headers["x-platform-api-origin"] ?? "").replace(/\/+$/, "");
     return async (method, apiPath, body) => {
       if (!token || !origin) return { status: 401, body: { error: { code: "viewer_token_missing" } } };
       const response = await fetch(origin + apiPath, {
         method,
         headers: { "authorization": `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) },
         ...(body === undefined ? {} : { body: JSON.stringify(body) })
       });
       return { status: response.status, body: await response.json().catch(() => ({})) };
     };
   }
   const memberPath = (email) => "/api/v1/members/" + email.replace(/@/g, "%40").replace(/\+/g, "%2B");
   // const me = await platformApi(req)("GET", memberPath(viewerEmail));
   ```

   Errors come back as `{ "error": { "code", "message" } }`. In a member
   path, encode only `@` (`%40`) and `+` (`%2B`).

3. **Publish.** There is no admin approval step: the live deployment gets a
   token for each signed-in member as soon as it declares the scopes. The
   app can only ever do what the person using it can do in Topline.

## Narrower rules are the app's own

Topline's check is the person's own rights. When the company wants the app
to do less than that (only HR may invite, only regional managers may add
people to the Sales app), keep that rule in the app: an app-owned
permissions table checked in server code before each call, managed on a
"People and roles" page. Start from [App roles](../examples/app-roles/EXAMPLE.md).
Never trust the browser for it.

## When there is no token

When there is no token, Topline sends `x-platform-viewer-status` with the
reason, so the app can show the right screen instead of one generic
message. Read it on the app's own same-origin fetches (a page navigation
always reads `unavailable`). On `wrong_address`, `x-platform-app-address`
carries the app's own site name address when it has one: link to it. The
Admin starter (`--recipe access-manager`) has a screen for each reason.

| Case | What the app sees |
| --- | --- |
| A draft or preview | No token, status `draft`. Only the live deployment gets one. |
| The app is opened on a shared address (`live.<company>.topline.build/<id>`, `<company>.topline.build/<slug>`) or a company address | No token, status `wrong_address`. The app needs its **own site name** (Manage link > site name, e.g. `admin-tools.<company>.topline.build`). Publish gives an app that acts for people a site name, and a page opened on a shared address redirects there. A company domain never gets a token (yet). |
| A Topline staff support visit | No token, status `staff_visit`. Staff never act through an app. Test with a non-staff admin. |
| The viewer isn't a member of the account (a guest on the app's list) | No token, status `not_member` |
| Not signed in as a member (a viewer pass or company-domain hand-off) | No token, status `not_signed_in` |
| Anything else (a cross-site request, a server problem) | No token, status `unavailable` |
| The live version doesn't declare a scope the call needs | `403 viewer_scope_not_declared`: add it to `platformApis` and redeploy |
| The app was redeployed while the request ran | `401 viewer_token_stale`: ask the person to reload |
| A token Topline doesn't accept | `401 invalid_api_key` |
| The person lacks the right (e.g. not an admin) | `403` with `insufficient_rights` or `admin_change_needs_admin_scope` |

Rules the API keeps whatever the app does:

- Nobody changes their own admin role.
- Changing or removing an admin needs `members:admin` and the person's own
  admin rights; Topline tells the other admins. An app never removes the
  person using it, nor the account's only admin. (An account key never
  removes an admin at all.)
- Removing a member (or withdrawing their invite) is restored only by adding
  them again (`POST /api/v1/members`), which re-invites them. It doesn't take
  them off app lists: remove those first (`DELETE .../users/{email}`) if they
  shouldn't keep opening those apps as a guest.
- Adding someone to an app works only on an app set to **Only people added**
  (or send `"make_named_only": true` to switch it). A suspended person is let
  back in with `PATCH` `{ "status": "active" }`, not a new `POST`
  (`person_suspended`). Inviting an existing member answers `409
  member_exists`.
- A person who also belongs to another Topline account can't be changed
  through an app (`member_in_other_account`); an admin does it on the People
  page.

## When the app acts on its own (scheduled jobs)

Some jobs run with nobody signed in, such as a sync that keeps the account's
members in line with another system every few minutes. Don't ask anyone for
an account key for this. Declare the account-wide scope the job needs in
`platformApis`, and call the API from the scheduled route with the app's own
token (`x-platform-api-token`, the same token the app already uses for its
tables):

| Scope | Lets the job |
| --- | --- |
| `account_members:read` / `account_members:manage` | list / add, change and remove plain members (`/api/v1/members`) |
| `account_app_people:read` / `account_app_people:manage` | list / change who is on the account's apps (`/api/v1/app-people`), and list the apps themselves with their access (`GET /api/v1/apps`) |

- Saving never turns these on. When the version goes live, Topline asks an
  account admin, who approves in one click on the app, from Home, the chat
  card or App settings > Sharing > App permissions. Support can approve during a support visit. Build and publish as
  usual; nobody has to know about this step while building.
- They work only from the **live** app's scheduled job (a `refreshSchedules`
  `call_route`), while that run is going. A page, a draft or a finished run
  gets `403 platform_api_schedule_only` or `platform_api_schedule_ended`.
  Pages act as the signed-in person with the viewer token instead.
- The approval covers the version that was live when it was given. When a
  new version goes live, the admins are asked again, and the job gets `403
  app_access_version_approval_required` until they approve. Rolling back to
  the version approved last restores its approval.
- Until an admin approves, calls get `403 platform_api_not_granted` with
  `error.details.appSettingsPath`. Have the job record the failure and stop;
  it works on the next run after the approval, with no redeploy.
- The app never makes, changes or removes an admin
  (`admin_grant_needs_person`, `admin_removal_needs_person`), and is
  recorded as `app:<id>` in the audit log.
- `/api/v1/app-people` lists members with no apps only when the app also
  holds `account_members:*`. If the app declares it but it isn't approved
  yet, the list call is refused (`app_access_members_not_held`) instead of
  coming back short, so a sync never removes people by mistake.

## Testing

- Keep the rules in a function that takes `api` and `sql`, and test it with
  in-memory fakes (the Access manager starter's `--test` does this). A draft
  can never call the API, so these checks are the proof.
- After publishing, sign in as a **non-staff** account admin on the app's own
  site name and click through.
