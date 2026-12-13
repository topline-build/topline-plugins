# Data Freshness and Materialization

Decide how current each metric must be. Record the source's sync window,
the dataset's cache lifetime and the timestamp the viewer will see. For
example, refreshing a page at noon can return a freshly computed total from
a source that last synced at 9 a.m. Label the source coverage separately
from the time the app calculated the total.

## Four supported delivery shapes

| Shape | Request path | Freshness behavior | Best for |
| --- | --- | --- | --- |
| TTL-cached live SQL | Declared route runs bounded SQL on a cache miss. | TTL normally 60 to 300 seconds; use `0` only for a proven sub-minute need. | Interactive reports and joins. |
| Scheduled live-cache warming | `refresh_live_cache` fills Redis before viewer reads; live SQL remains the miss path. | Best effort; UI uses `generatedAt`, while operators monitor warm tasks. | Explicitly requested predictable live reads. |
| Precomputed dataset | Worker runs bounded SQL and writes private tenant-scoped JSON; route reads it. | No live fallback; unavailable before first warm, then last-known-good data. | Dense computation and large reports. |
| Upstream materialized table/view | Approved source/analytics data product is queried as a bounded live dataset. | Its upstream refresh cadence defines source freshness; app TTL adds its own delivery window. | Shared, durable transformations. |

`mode: "precomputed"` requires an enabled `refresh_live_cache` schedule and
`warmParams` for every declared variant. The same schedule mode may warm a live
dataset only when recurring refresh was explicitly requested. Do not use
`precompute_static` for cache-only work. Schedules start only when the app is
published. A draft needs a separate refresh before its first precomputed
result is available.

## Check scheduled refreshes before publication

`warmParams` holds bound values. SQL text such as `"CURRENT_DATE"` stays text. For a moving date, use `"warmParams": [{"startDate":{"$date":"today","offsetDays":-6},"endDate":{"$date":"today"}}]` with string parameters. Topline resolves these to `YYYY-MM-DD` calendar dates before validation and caching. The default zone is the enabled `refresh_live_cache` schedule’s `timezone`. When schedules use different zones or there is no such schedule, give each date an explicit `timeZone`, for example `{"$date":"today","timeZone":"America/Denver"}`. An integer `offsetDays` moves by calendar days, including over daylight saving changes.

At publish, Topline runs each scheduled dataset and variant as the app owner without populating caches. Datasets that require per-viewer access checks remain viewer-only. If a check fails, use the named dataset and zero-based `warmParams` index to reproduce it. Correct the inputs or query before retrying.

For a working draft, exercise every scheduled variant against the final dataset query and limits. A successful page load only covers the parameters it used. If a variant fails, explain which refresh is blocked and fix it before recommending publication. If you cannot run it, report the missing verification. Private copy or spacing edits need no new refresh run just to save.

## Refresh a draft

Use the version you just deployed. Each call can wait up to 20 seconds.
If the refresh is pending, queued or running, wait for `warm.retryAfterSeconds` and
check the same run with the corresponding tool.

| Where you are working | Start a refresh | Check the same refresh |
| --- | --- | --- |
| Topline coding task | Call `refresh_artifact_data` with `artifactId` and `artifactVersionId`. | Pass `artifactId` and the returned `refreshTaskName` to the same tool. |
| External Build MCP session | Call `platform_refresh_artifact_data` with `sessionId`, `artifactVersionId` and a fresh `idempotencyKey`. | Repeat the exact request with the same key. A new key can start another paid refresh. |

Check `warm.state` and each dataset's outcome. A failed dataset can sit
beside a successful one. For `statement_timeout`, inspect the affected
query and its `timeoutMs` budget. If `possiblyTruncated` is set, check
whether the query's `LIMIT` or `maxRows` cut off the result. Confirm the
route returns the expected
data before running smoke. A new deployment needs its own refresh.

## Other schedule modes

`precompute_static` is for rebuilding precomputed HTML/assets; its schedule is
part of the manifest-owned app contract. `maintenance` is available for
maintenance work. All schedules declare a five-field cron, timezone, prompt,
and optional enabled/output-strategy settings. `commit_artifact` syncs them as
manifest-owned Platform schedules, held until publish; there is no tool to
create one by hand, and no raw scheduler job.

## Implementation checklist

1. Use `list_data_catalog` and `describe_data_resource` to verify table names,
   columns and types. Test the final SQL and parameter sets with `run_psql`
   in a coding task or `run_sql` through Workspace MCP. If a query returns a
   pending `queryId`, poll `psql_query_status` or `sql_query_status`,
   respectively, instead of issuing a duplicate query.
2. Declare the final dataset SQL, matching route, and limits (`maxRows`,
   `maxBytes`, `timeoutMs`), plus TTL or precompute parameters.
3. Make the UI label its update/freshness state and handle unavailable, empty,
   partial, stale, and error results.
4. For precomputed data, declare enabled `refresh_live_cache`, refresh the
   draft's data with `refresh_artifact_data` (Build MCP:
   `platform_refresh_artifact_data`), and smoke only after the route has data.
5. For upstream materialization, separately verify the upstream cadence and
   data quality; the artifact app does not own that producer.
