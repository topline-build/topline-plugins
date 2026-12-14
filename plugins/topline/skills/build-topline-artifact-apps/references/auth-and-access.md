# Auth and Access

Read this before building anything that signs people in, decides who sees
what, keeps roles or permissions, or invites people. It says which parts
Topline owns and which parts the app owns, so an app never rebuilds sign-in
and Topline never decides what an app shows.

## Who owns what

| Topline owns | The app owns |
| --- | --- |
| Signing people in (Google, or an emailed code where the account has it) | Roles, permissions and teams inside the app |
| Who can open the app (Sharing: members, **Only people added**, company domain, link) | Which rows, pages and buttons each person sees |
| One stable person id per person in the account | Its own people, roles and permissions tables, keyed on that id |
| The lists of people and app access (read-only views) | Any welcome or onboarding messages beyond Topline's invite |
| Member and app invites (emailed in the company's brand) | |

Topline does not keep roles inside apps, and an app never handles Auth0,
passwords, sessions, cookies or tokens.

## What the app gets

- On every server request, the proxy sets `x-platform-viewer-id` (the
  person's stable id in this account, the same in every app),
  `x-platform-viewer-email` and `x-platform-artifact-access`. A viewer can't
  forge them. Absent id and email mean an anonymous viewer. Details:
  [Viewer identity](viewer-identity.md).
- Browser code can fetch `./_artifact/me` for display, never for access
  decisions.
- The read-only views `topline.people` and `topline.app_access` list the
  account's people and who is on each app's list. Server code reads them when
  the manifest's `serverTables` names `topline.people:read` or
  `topline.app_access:read`; chat SQL and the Data explorer read them too.

## Which tool for which job

| The app needs to | Use |
| --- | --- |
| Show who is in the account and who is on each app's list | `topline.people`, `topline.app_access` (`serverTables` `:read`) |
| Add or remove people on apps, invite, resend or withdraw invites, remove members, change who is an admin | The Topline API acting for the signed-in person (`platformApis`): [Acting for people](acting-for-people.md) |
| Decide what each person sees inside the app (roles, permissions, row scopes, locations) | The app's own company tables, keyed on `person_id` |

All three key on the same `person_id` (`x-platform-viewer-id`), so a person's
row in `topline.people`, their app access and their roles in the app join
on it. There is no grant to request: declaring `platformApis` and publishing
is enough, and the app can only do what the signed-in person could do in
Topline. A draft gets no token, so it can read but never change access; the
live app's own site name can.

## How to build access into an app

1. **Let Sharing decide who gets in.** Don't build a login page, a password
   field or a second allow-list. To limit an app to named people, use
   **Only people added** in its Sharing settings.
2. **Keep roles and permissions in the app's own company tables**, keyed on
   `person_id` (the `x-platform-viewer-id` value). Keep the email too when a
   manager grants a role before Topline knows the person, fill in `person_id`
   when granting if `topline.people` has them, and match on the id once set
   (else the email); never write on the read path. An admin can change a
   person's sign-in email (they keep their `person_id`), so treat a stored
   email as display only and fill in `person_id` as soon as it's known: a role
   still matched by email would go to whoever holds that address next. Start from
   [Per-person views](../examples/per-person-views/EXAMPLE.md) (different pages
   and rows per person) or, for the company's admin app over people, app
   access and the member directory (invite, resend, remove, admin role),
   [Access manager](../examples/access-manager/EXAMPLE.md); for a single
   "who may approve" check, [App roles](../examples/app-roles/EXAMPLE.md).
3. **Decide access in server code on every request.** Look up the viewer's
   roles from the header id, answer `403` when they lack one, and send the
   browser only rows the viewer may see. A browser `tables[]` binding can be
   read by anyone who can open the app, so never bind a table that holds
   permission-limited rows or the roles table itself.
4. **Read Topline's people, never write them.** Join `topline.people` or
   `topline.app_access` to the app's own tables for "who has access" screens.
   Any SQL that would change them fails with `topline_view_read_only`. Change
   who can open an app in its Sharing settings, or from an app that acts for
   the signed-in person through the Topline API (`/api/v1/apps/{appId}/users`,
   `/api/v1/members`): see [Acting for people](acting-for-people.md).
5. **Let Topline send the invite.** Adding someone through the API with
   `"send_invite": true` emails them Topline's invite in the company's brand
   with the app's live link; `POST /api/v1/apps/{appId}/users/{person}/invite`
   sends it again. Inviting a member (`POST /api/v1/members`) emails them
   (a chat-only member signs in through chat instead). Without `send_invite` nobody is emailed. Send your own message (with
   app messaging on, `notify` by email) only for anything beyond that, such
   as onboarding steps; the person still signs in through Topline.

## Don't

- Build sign-in, store passwords, or read Auth0 tokens in app code.
- Hardcode email lists in code or environment variables.
- Decide access in browser code, or bind a permission-limited table to the
  browser.
- Share one roles table across apps: any app that declares a table can write
  all of it.
- Write to `topline.people`, `topline.app_access` or Topline's own tables, or
  copy them into the app's tables to edit there.
