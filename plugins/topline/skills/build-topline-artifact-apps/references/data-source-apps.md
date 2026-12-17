# Data source apps

A data pipeline is a normal app the customer owns. Its own server code calls the
outside API however that API needs (form-field auth, search-then-get, id cursors,
time zones, re-pulls, deletes), and writes the results into the customer's own
database as a data source: `source_<group>` tables that show on the Data Sources
page, with the catalog, sensitivity and access rules of any other source, and that
every chat and app can read. After it is built it is theirs: they change the code,
tables and schedules any way they want, by prompt or by hand.

Use this for "sync X into Topline", "copy this repo's pipeline", "one feed per
vendor", or any recurring import. A built-in connection that already exists keeps
its data pipeline artifact.

## An app made from the REST template

A new API source added from chat's card (data_source_build add_app) or the Data
Sources Custom tile starts as a copy of Topline's REST template: `src/app.py`
(routes, `/_artifact/jobs/sync`), `src/rest_sync.py` (a generic paged pull),
`src/source.config.json` (base URL, auth, endpoints) and `artifact-app.json`
(sources:write, a `*/15` call_route job). Its keys are already the app's own
secrets, bound in `secretBindings`; read them with the template's `read_secret`
(never ask for them again, never log them). With `auth.type` "custom" the
template signs nothing: the app's code signs requests with its keys however the
API asks. When a coding pass is started on such an app, replace what
`rest_sync.py` stands in for with code written for this API (its paging, cursors,
tables and keys), keep the source and its table group, deploy the draft and check
a run, then stop for the person to Publish: scheduled jobs run only on the
published app.

## Google Sheets, BigQuery and Google Ads

The Data Sources Google Sheets tile copies `scripts/artifacts/templates/google-sheets`
into the customer's app: `src/sync.py` reads each chosen range with the Sheets API,
keeps the first-row header rules (`src/headers.py`), and writes one table per range
keyed by `row_number`, replaced on every refresh (snapshot). Its schedule comes from
the create form's cron and time zone.

The BigQuery tile's wizard copies `scripts/artifacts/templates/bigquery`: `src/sync.py`
copies each chosen table by its change (cursor) column with a lookback of
max(max_staleness + 15 min, 30 min), runs a nightly full refresh of every table
as a snapshot (deleted and late rows), and pages BigQuery results across runs (state
`table.<name>.progress`; the `continue` job picks up a run cut short). Tables
without a change column are copied whole each run. Queries bill `billingProjectId`.
New tables in the dataset are listed on the app page, never copied until added to
`source.config.json`.

The Google Ads tile copies `scripts/artifacts/templates/google-ads`: `src/ads.py`
calls `googleAds:search` through the company's own Google Cloud project (Google's
API policy forbids a shared one). `settings.auth` picks the sign-in:
`service_account` (secret `googleAdsServiceAccountJson`; the service account is added
as a user in Google Ads, and its email shows in the app's error advice) or `oauth`
(secrets `googleAdsClientId`, `googleAdsClientSecret`, `googleAdsRefreshToken`). No
developer token, since Google retired them. Apps made before the service account
option lack its code: to switch one, bring over from the template `src/ads.py`, the
`SECRETS` table and `auth=` argument in `src/app.py`, the `auth` setting in
`src/check.py` and `settings_of`, the service-account advice in `action_for`
(`src/sync.py`; keep the app's own queries), and `google-auth` in `requirements.txt`.
Then set `auth` in `source.config.json` and ask the person to add the key through the
secure key card.
`src/sync.py` replaces `customer` and `campaigns` (snapshots) and upserts
`campaign_daily_performance` for the last `conversionLookbackDays` days in the
account's time zone (all `historyDays` on the first run or when `customerId`,
`historyDays` or `apiVersion` changes), then deletes rows in that window Google no
longer returns. Its saved place (`read.page`) is Google's page token, good for
about two hours.

To read Google data in any app, add `"google_sheets:read"` or `"bigquery:read"` to
`platformApis` and, from server code, `POST <x-platform-api-origin>/api/v1/google/sheets-token`
(or `/bigquery-token`) with `x-platform-api-token`. The answer
`{accessToken, expiresAt, scope, identity}` is a read-only token for the account's
own Google reader identity; the Sheet or dataset must be shared with `identity`.
Cache it until shortly before `expiresAt`; never log it or send it to the browser.
`409 google_identity_shared` means this account still uses Topline's shared identity:
tell the person, or use their own service-account key kept as an app secret.

## PostgreSQL

The PostgreSQL tile's setup page saves a connection (host, TLS, network mode, a
read-only login) and lets the person pick tables; **Start first sync** copies
`scripts/artifacts/templates/postgresql`. Create binds that saved connection to the
app's own source (the setup page's empty source is archived), so the connection's
health checks, failure emails and certificate warnings carry on under the app.
The app holds no database keys and never names the host: an artifact Lambda has no
fixed address to allow-list, so the customer's Topline server runs each read.

From server code, with `"postgresql:read"` in `platformApis`:
`POST <x-platform-api-origin>/api/v1/postgresql/query` with `x-platform-api-token`
and `{sql, params, deadlineMs, maxBytes?, sourceId?}` (`sourceId` only when the app
owns two PostgreSQL sources). The server opens the bound connection, runs one
`BEGIN READ ONLY` transaction with `statement_timeout` just inside `deadlineMs`, and
streams rows through a cursor up to `maxBytes` (8 MB default): the answer is
`{columns: [{name, type}], rows (arrays), truncated, bytes}`; on `truncated`, read on
by keyset. bigint and numeric come back as text, dates and timestamps as PostgreSQL's
own text in UTC, bytea as base64. Anything that writes, a second statement, `SET` or
`COPY` is refused (`postgresql_query_invalid`, `postgresql_not_read_only`); a login
that can reach other servers (dblink, foreign data wrappers) is refused
(`postgresql_remote_sessions_detected`). 503 is brief: retry. 504
`postgresql_statement_timeout`: read a smaller page.

The template's `src/sync.py` reads one table at a time by (cursor, primary key)
keyset, starting `lookbackSeconds` (300) earlier on the cursor at the start of each
read; tables without a cursor column, and every table in the nightly `full` run, are
read as a snapshot so deleted rows go too. `settings.syncWindow` keeps scheduled
runs to the given hours.

## Before writing code

1. Quote the person's goal and the source of truth they gave (API docs, a reference
   repo). When there is a reference, write a table: each piece of it (endpoint,
   table, cursor, filter, delete rule, schedule) and what the app does for it. Show
   every difference to the person before building.
2. Decide the instances. One app can hold many sources, one per `instanceKey`
   (a vendor id, an account id). Each gets its own table group.
3. Decide the tables: columns with types, the primary key, and which columns are
   PII. Keep the API's own ids as keys (with the office or account id when ids are
   only unique inside one).

## Manifest

- A server part (Node or Python).
- `"platformApis": ["sources:write"]` (plus `google_sheets:read` or `bigquery:read`
  to read Google data). Anyone who can set up data sources (every
  Builder) grants it when they save or deploy the app; anyone else's save
  succeeds and leaves a request a Builder or admin approves in place (see
  server-runtime-recipes.md, "no key"). An app made from a Data Sources
  template already holds it.
- The vendor's keys as app secrets (`platform_request_build_secret`, or a magic
  link page that stores them). Never in code, logs, tables or the browser.
- `refreshSchedules[]` entries with `"mode": "call_route"` for each job (see
  [Message people and run on a schedule](server-runtime-recipes.md#message-people-and-run-on-a-schedule)),
  for example an incremental sync every 15 minutes and a nightly snapshot.
  Jobs run only on the published app; a draft never runs on a schedule.
- `resources.timeoutSeconds` as high as the job needs, up to the company's limit.
  A job still saves progress as it goes (below) and picks up on the next run.

Server code gets `x-platform-api-token` (a token that lasts as long as the longest route can run) and
`x-platform-api-origin` on every request it serves, scheduled runs included.
Never send either to the browser, and never send an `Origin` header (403).

## The API

All under `<x-platform-api-origin>`, sending `x-platform-api-token` as a Bearer token
and `Content-Type: application/json`. Only the app that created a source can see
or touch it; anything else is 404.

| Call | What it does |
| --- | --- |
| `POST /api/v1/sources` `{instanceKey, name, tableGroup?}` | Creates this instance's source, or returns the existing one (`created: false`). `tableGroup` defaults to a name made from `name`; a taken one is 409 `group_name_taken`. A source someone deleted answers 409 `app_source_deleted` to any deployment made before the delete (see Deleting a data source). |
| `GET /api/v1/sources` | This app's sources, with their tables, row counts and freshness. |
| `GET` / `DELETE /api/v1/sources/{sourceId}` | Read one; archive one (its tables stay). Creating the same instanceKey again restores it with its table group and rows, but not its saved state, so the next run starts from the beginning (safe: upserts repeat cleanly). The draft and the published app share the same sources (a draft's writes are real), and only the published app can archive (409 `draft_cannot_archive`). |
| `PUT /api/v1/sources/{sourceId}/tables/{table}` `{columns, primaryKey, label?, description?, indexes?, volatileColumns?}` | Creates the table, or adds new columns. `volatileColumns` names columns that change on every pull (a pull time, a random id): written with a new or changed row, never compared, so a row differing only in them is left as it is (never key columns; absent keeps the setting). Types: `text`, `integer`, `number`, `boolean`, `date`, `timestamp`, `json`. Mark PII with `"sensitivity": "pii"`. Columns are never dropped or retyped and the key never changes (409 says what differs): add a new column instead. Call it at the start of every run; it is cheap when nothing changed. A table someone dropped answers 409 `app_table_retired` to any deployment made before the drop: stop declaring it (see Dropping a table). |
| `POST .../tables/{table}/rows` `{mode, rows, state?}` | One batch in one transaction. `upsert` (default) inserts new rows and, on existing rows, replaces only the columns the batch names (other columns keep their values); a row sent with the values it already has (volatile columns aside) is not rewritten, so `_synced_at` is when the row was last added or changed, and the answer counts `changed` and `unchanged`; `insert_only` never changes an existing row's values, only marks it as seen for snapshots (as-sold or first-seen capture); `delete` removes rows by key (rows carry only key columns). `state` is saved in the same transaction, so a checkpoint never runs ahead of its rows. Every value must match its column type (400 `value_invalid` names the column): integers as numbers or digit strings, dates as `YYYY-MM-DD`, timestamps as ISO 8601 with `Z` or an offset (convert the API's local times first). |
| `GET .../tables/{table}/rows?limit=&after=&columns=` | Read the app's own rows back in primary key order, one page at a time: `{rows, next}`. Send `next` back as `after` (URL-encoded JSON) until it is `null`. Key columns and `_synced_at` always come back; `columns=a,b` limits the rest. Integer and number keys in `next` are strings so no digits are lost; read with `parse_float=Decimal` (every non-integer number, json columns included, becomes a Decimal) and send Decimals back as strings. A page can end early at about 8 MB (`pageEnded: "bytes"`); `next` continues it. Use it to reconcile against what the app already stored (a registry of ids to re-check), not to copy data elsewhere. |
| `POST .../tables/{table}/snapshot` `{action: "begin" \| "finish" \| "cancel"}` | Full reconcile for APIs that can't report deletes: `begin`, upsert every row the API still has (across as many runs as needed), then `finish` deletes rows no write named since `begin` (a row sent unchanged counts as named) and returns `deleted` and `rowCount`. |
| `GET` / `PUT /api/v1/sources/{sourceId}/state` `{state: {key: value}}` | The app's saved checkpoints; a `null` value deletes a key. |

Each row also gets `_synced_at`, the time a write last added or changed it.

## Dropping a table

A table the app no longer needs is dropped from a Topline build thread, never by the app:
the coding agent runs `DROP TABLE source_<group>.<table>` with its workspace SQL tool, and
the person confirms on a card that names the table, its estimated rows and the apps, saved
queries and schedules that still mention it. Nothing is dropped until they choose Drop table.
It needs a Builder seat and edit access to the app that owns the source.

- First remove the table from the app's code (no more `PUT .../tables/{table}`) and deploy.
  The drop is refused while the published app, or the current draft, still declares it
  (`source_table_declared_by_live`), and while a database view reads it
  (`source_table_has_readers`, which names the views).
- After the drop, every deployment made before it gets 409 `app_table_retired` if it declares
  the table again, so an older version, a rollback or a same-version redeploy can't bring it
  back. A deployment made later may create it again; it starts empty, and the app's own
  saved checkpoints may only fill it from then on.
- The external Build MCP and chat SQL refuse the drop (`synced_table_drop_not_allowed`): ask
  in a Topline build thread instead. A connector's synced tables can't be dropped.

## Deleting a data source

Deleting the app (App settings, or Projects) deletes the data sources it made too. The
delete dialog lists them with their tables and what reads those tables, and asks whether to
keep the tables (the default: they stay in Data, read-only, and stop updating) or delete
them too. A database view that reads one of the tables blocks "Delete its tables too" and is
named. Deleting the app through the external Build MCP always keeps the tables.

A data source whose app is already gone, or has no live or draft version left, is deleted
from a Topline build thread: the coding agent calls `delete_pipeline_source` with its
`sourceId`, and the person confirms on a card that names its tables, their estimated rows
and what still mentions them. Nothing is deleted until they choose Delete data source; then
every table it owns is dropped. It needs a Builder seat and edit access to its app (once the
app is gone: an account admin or someone with Data Sources access). It is refused while the
app is still deployed (`source_owner_app_live`, `source_owner_app_deployed`): delete the app
instead.

A deleted data source stays deleted. Every deployment made before the delete gets 409
`app_source_deleted` when it asks for that instanceKey again, so an older version, a
rollback or a same-version redeploy can't bring it back. A version deployed later starts a
new, empty data source.

## Python helper

```python
import json, os, time, requests
from urllib3.util import Timeout
from decimal import Decimal
from urllib.parse import urlencode


def plain(value):
    # rows() reads numbers as Decimal (no lost digits); they go back as digit strings.
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, dict):
        return {k: plain(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [plain(v) for v in value]
    return value

class ToplineSource:
    """Writes one source's tables through /api/v1/sources. Build one per request.

    route_ends: time.monotonic() when the route is stopped, taken once as the route starts and
    passed to every source the route builds. No call outlives the route, and the last
    `reserve` seconds stay for cleanup (releasing a lease, saving an error)."""

    def __init__(self, headers, instance_key, name, table_group=None, route_ends=None, reserve=10.0):
        self.origin = headers["x-platform-api-origin"].rstrip("/")
        self.route_ends, self.reserve = route_ends, reserve
        self.session = requests.Session()
        self.session.headers.update({
            "Authorization": f"Bearer {headers['x-platform-api-token']}",
            "Content-Type": "application/json",
        })
        body = {"instanceKey": instance_key, "name": name}
        if table_group:
            body["tableGroup"] = table_group
        self.source = self._call("POST", "/api/v1/sources", body)
        self.base = f"/api/v1/sources/{self.source['sourceId']}"

    def _seconds(self):
        if self.route_ends is None:
            return 60
        now = time.monotonic()
        work = self.route_ends - self.reserve - 1 - now
        left = work if work >= 0.5 else self.route_ends - 1 - now   # inside the reserve: cleanup gets the rest
        if left < 0.5:
            raise requests.Timeout("no time left in this run")       # the next run continues from saved state
        return min(60, left)

    def _call(self, method, path, body=None):
        timeout = Timeout(total=self._seconds())                     # connect and each read cut at the time left
        response = self.session.request(method, self.origin + path, json=plain(body), timeout=timeout)
        if response.status_code >= 400:
            error = response.json().get("error", {}) if response.content else {}
            raise RuntimeError(f"{method} {path}: {response.status_code} {error.get('code')} {error.get('nextAction', '')}")
        return json.loads(response.text, parse_float=Decimal) if response.content else None

    def table(self, name, columns, primary_key, label=None):
        return self._call("PUT", f"{self.base}/tables/{name}", {"columns": columns, "primaryKey": primary_key, **({"label": label} if label else {})})

    def upsert(self, table, rows, state=None, mode="upsert"):
        return self._call("POST", f"{self.base}/tables/{table}/rows", {"mode": mode, "rows": rows, **({"state": state} if state else {})})

    def insert_only(self, table, rows, state=None):
        return self.upsert(table, rows, state, mode="insert_only")

    def delete(self, table, keys, state=None):
        return self.upsert(table, keys, state, mode="delete")

    def snapshot(self, table, action):
        return self._call("POST", f"{self.base}/tables/{table}/snapshot", {"action": action})

    def state(self):
        return self._call("GET", f"{self.base}/state")["state"]

    def rows(self, table, columns=None, page_size=1000):
        after = None
        while True:
            query = {"limit": str(page_size), **({"columns": ",".join(columns)} if columns else {}), **({"after": json.dumps(after)} if after is not None else {})}
            page = self._call("GET", f"{self.base}/tables/{table}/rows?{urlencode(query)}")
            yield from page["rows"]
            after = page.get("next")
            if after is None:
                return

    def save_state(self, values):
        return self._call("PUT", f"{self.base}/state", {"state": values})
```

## Shape of a sync job

```python
TIMEOUT_SECONDS = 120                       # same as resources.timeoutSeconds in the manifest

@app.post("/_artifact/jobs/sync")
def sync(request: Request):
    if request.headers.get("x-platform-scheduled") != "sync" and request.headers.get("x-platform-artifact-access") not in ("owned", "internal"):
        raise HTTPException(403, "scheduled_only")
    route_ends = time.monotonic() + TIMEOUT_SECONDS      # when the platform stops this route
    deadline = route_ends - 20                           # stop starting work here: room for the last batch
    try:
        for vendor in vendors():               # one source per vendor
            src = ToplineSource(request.headers, vendor["id"], vendor["name"], route_ends=route_ends)
            src.table("customers", CUSTOMER_COLUMNS, ["office_id", "customer_id"], "Customers")
            cursor = src.state().get("customers_cursor")
            while time.monotonic() < deadline:
                page, next_cursor = fetch_customers(vendor, cursor)   # the API's own paging, ported as-is
                if not page:
                    break
                src.upsert("customers", [to_row(record) for record in page], state={"customers_cursor": next_cursor})
                cursor = next_cursor
    except requests.Timeout:
        # A call ran out of the run's time: nothing is lost, the next run goes on from the saved cursor.
        return {"ok": True, "continues": True, "warning": "topline_deadline"}
    return {"ok": True}
```

- Batch writes (about 500-1,000 rows a call). Save the cursor with the batch it
  describes, never before.
- Stop before the time limit (`resources.timeoutSeconds`, leaving room for one
  more batch and its write) and let the next run continue from the saved cursor;
  a first load simply takes several runs. Mark a finished snapshot pass in state
  so the next run calls `finish` instead of starting over.
- Make every job safe to run twice: upserts are, and an `insert_only` table keeps
  the first value it saw.
- Count calls per vendor key and back off at the provider's limits; log counts,
  never keys or rows.
- Test on the draft (it makes real writes to real tables, so use the test vendor),
  then show row counts per table to the person before publishing.
