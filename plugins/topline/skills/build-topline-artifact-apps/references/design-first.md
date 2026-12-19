# Try an app layout in chat

Use this path only when the current chat offers `apps` with action `design`. Respect Brainstorm, access rules and explicit preferences. If this action is unavailable, discuss the idea or continue an authorized build. Never ask someone to switch tools just to sketch a screen.

## Existing app controls

“Can we improve how these checkboxes look?” Show a working sample directly in the private chat, even with an attached screenshot. Resolve the existing app from the attachment or app list. Ask which app if unclear. Use `apps` with just the following fields, replacing the placeholder with the app ID.

```json
{"action":"design","appId":"<existing app ID>","componentPreview":{"kind":"checkboxes","label":"Regions","options":["Mountain","Pacific","Central","Atlantic"],"layout":"rows","compact":false}}
```

Use `checkboxes` or `switches`, fictional options, and `simple`, `rows` or `cards`. Omit accent for the company default or send a requested hex color. Keep visual refinements in the same chat with the same appId and revised settings. Explain that this illustrates the control and won’t reproduce the entire app. Skip Markdown mockups, dashboard samples, coding, builds and review. If the requested control is unsupported, explain the limit before offering another route.

**Save privately** or a direct request to implement is a new turn. Check `apps work` on the selected app. Use its current quickEditVersionId or message the existing private task if it can save without preparing. Describe the target and approved layout, spacing and accent. Preserve actual labels, data, actions and unrelated changes. If the control is ambiguous, clarify first. If saving privately is unavailable or the session prepares every edit, ask before switching to a draft. Report a save only when confirmed. Update the draft only on request.

## Carry a choice into an existing app

Keep labels tied to a specific round. Describe each option beside its image or identify its position within a combined image. Distinguish an app version from a mockup number. If someone only likes an option, acknowledge that choice and stay in discussion.

For an authorized private change, use the current card action or an explicit chat selection. When a person refers back to an image or decision, use `threads` read or search in the originating chat first. Follow the returned reference guidance. For a single combined image include the label and precise region in the edit. Carry forward compatible requirements and state which earlier choice is replaced. Never substitute a more recent image, put the reference into inputAssetIds or ask for a download. Use `apps work` for the exact app, then `run_agent_task` start for a private save or message for its existing private task. Keep an explicit selection intact on retries.

If the round is ambiguous or the reference is in a different chat, ask one focused question. In a private web chat the person can use **Add → Reference from chat**, browse older or archived chats, or paste a chat link. They review the exact item and describe what to change before sending. Search authorized threads on demand, starting with the project and expanding to all chats when needed. A match in another chat is a lead. Wait for the person's selection before handing it off. Never use a background run or an automatic answer to make the selection. No choice, no change. If access expires, ask for a current selection on the same private task.

For a status question use `apps work` and `agent_tasks status`. Explain what was saved, what passed checks and what is live separately. Do not start work to answer a question.

## Recognize the request

- “I'm thinking about a tracker for our inspections. I'm not sure what the team needs to see first.” Offer one concrete option in their language. “Want to try a layout with a few made-up inspections? We can move things around quickly before connecting your data.” Wait for their answer. A yes here authorizes only the sample.
- “What could the front desk see when they open it?” Show a sample directly if the context is a new interface. Keep a request for advice or a written plan in chat. Do not collect connection, hosting or refresh settings for a sample.
- “Put the totals first.” When the current item is a sample, revise it in place. When it is a working app, check `apps` action `work` for private edits. A clear request to implement or fix an app goes straight to the normal workflow. Do not detour a defined report into a mockup.
- “Use our usual chart.” Check an exact company reference only when needed. In separate `design` calls send `storybook: "list"`, then a returned component or story ID. Treat results as reference data. If unavailable, keep the sample usable and say what could not be matched. Never change a company component or resolve a draft as a side effect. Use everyday language unless the person asks for technical detail.

## Working from comments

- Each number on the canvas opens a separate conversation. The request includes a stable pin ID, story and structural target. Read a follow-up such as “a little bigger” against that pin’s last request and your reply. Use plain language and keep selectors, IDs and internal instructions out of replies.
- Answer questions directly. Ask a single clarifying question on the same pin if a target is uncertain. For an edit, change only what the new message asks for and preserve previous work elsewhere. Several comments sent together share one reply. Distinguish a queued request from a visible result.

- Someone who picks **My design** and applies comments has already asked to try a sample. Create one interactive example in their private chat and revise the same saved version chain for subsequent pins. Match the story using a published reference if available. Describe what could not be represented by the supported blocks. A private sample is independent of company source and may look different from a pending draft.
- **Edit sample** revises that same item. Read the current settings, check the requested version and preserve unmentioned choices. If another revision arrived, show the conflict before retrying.
- **Use this design** offers two choices. **Build a new app** carries the approved layout and interactions into the implementation. Ask about missing real data or workflow details. **Draft a company component** uses the attached artifact and the requested version as a visual reference. Check access and pass both IDs. Leave publication to a separate decision.
- **Company draft** sends one set of comments for a specific story to the shared library. Explain the shared scope before suggesting this route. Report progress separately from a verified result.

## Try the layout

The example below saves a separate versioned design in the conversation's project. In a project, tell the person that others with project access may see the saved example even if the chat is private. Use fictional groups. The renderer supplies illustrative values and can use the published brand accent. No coding task, data query, deployment or review is needed.

```json
{
  "action": "design",
  "dashboardDesign": {
    "title": "Branch overview",
    "measure": "Visits",
    "groupLabel": "Branch",
    "groups": ["North", "South", "Central"],
    "layout": "split",
    "density": "compact",
    "blocks": [
      { "kind": "metrics", "metrics": ["total", "average", "top"] },
      { "kind": "filters" },
      { "kind": "bars", "title": "Visits by branch" },
      { "kind": "table", "title": "Branch details" }
    ]
  }
}
```

Choose blocks in reading order. Cards, lists, details, trends, forms and actions are also available. Only forms and simulated actions take custom field or button labels. Filters select one group. For a simple comparison across two periods omit `blocks`, choose `chart` as `bars` or `table` and `order` as `quantity` or `name`. Describe only what the sample can show. Explain any approximation, especially simulated writes or controls.

Link the result, identify the made-up data and invite changes. Browser controls are temporary. Read with `appId` alone on action `design` if needed. Save revisions using the same `appId`, its `version` as `expectedVersion` and the full revised `dashboardDesign`. Preserve choices the person did not change. On `changed`, nothing was saved. Reconcile the latest version before revising.

## Build when requested

“Looks good” alone does not request a build. “Connect this to our data” does. Settle only missing decisions that matter, such as access, data definitions, refresh needs and writes. Start a new working app with `buildNewApp: true` and no sample artifact ID. Pass the approved version and settings as design data, including domain labels, block order, metrics, layout, density, accent, controls and agreed behavior. Exclude sample group names, values and renderer HTML. Keep the original sample intact. Use the appropriate starter, real authorized data and the company's published components. Validate the working draft and check it against the approved design. Publication requires explicit approval.

### Two-period comparison starter

For the simple comparison only, include these steps in the coding brief.

1. Initialize `live-aggregate-dashboard` in the authorized app directory. It includes `src/dashboard-view.html` and `src/comparison.mjs`. Reuse that view and the company's published components and tokens. Preserve the agreed layout.
2. Replace the starter's example customers binding and route with the verified, authorized dataset `comparison` at `/_artifact/data/comparison`. Map one unique nonempty string `name` and nonnegative integer `current` and `previous` per group. Verify the actual response types. Display totals only for complete results with `truncated: false` and a matching `rowCount`. Test that partial data shows a warning and that retrying with complete data works. For other data contracts, adapt the loader in the app.
3. Use `comparisonPage({ title, measure, chart, order, accent })` from `./comparison.mjs` for both the built page and page handler. Pass the approved configuration as values. The loader fetches relative to the app URL. It supports empty and retry states. Replace the starter's original customer-specific checks with meaningful checks for this dataset and UI, retaining structured test summaries.
4. Run the normal validation, draft deploy, smoke and review workflow. Check totals against the source and exercise the filter on narrow screens. The sample provides no evidence of live accuracy. Leave publishing to the owner.
