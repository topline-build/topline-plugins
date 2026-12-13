# Design first for comparison dashboards

Offer this once in ordinary Topline chat when the `apps` tool offers `design` and the layout is unsettled. For example, “Would you like to try the layout with sample data first, or build the working dashboard now?” Honor the person's choice. Follow the existing Brainstorm and authorization rules. Never route an app design into company Storybook authoring.

## Try the layout

For an explicit design request, call `apps` with the following shape. This saves a separate draft in the conversation's project. Explain that people who can see the draft may see it. Use fictional group names. The renderer generates the numbers. Use the company's published brand accent if known. The pilot supports a single count, a group filter, and two periods. Describe unsupported requests honestly and offer a normal build for richer interactions.

```json
{
  "action": "design",
  "dashboardDesign": {
    "title": "Visits by branch",
    "measure": "Completed visits",
    "groups": ["North", "South", "Central"],
    "chart": "bars",
    "order": "quantity",
    "accent": "#11695d"
  }
}
```

Return the preview link. To revise, repeat the call with the returned `appId`, its `version` as `expectedVersion` and the full revised `dashboardDesign`. Use `table` for a numbers-only view or `name` to sort alphabetically. If `status` is `changed`, no edit was saved. Reconcile the latest settings before trying again. Read the current design with `apps` action `design` and just `appId`. The controls inside the preview are temporary. Ask for feedback in the same chat. No coding task, data queries, deploy or reviewer are needed for a design revision.

## Build the approved design

Once asked to implement, confirm the metric, date boundaries, freshness and access. Start a new app with the normal coding tool. Include the approved version, title, measure, chart, order and accent as data. Omit the example group names, HTML and numbers. Keep the preview as a reference. The brief should name the following steps.

1. Initialize `live-aggregate-dashboard` in the authorized app directory. It includes `src/dashboard-view.html` and `src/comparison.mjs`. Reuse that view and the company's published components and tokens. Preserve the agreed layout.
2. Replace the starter's example customers binding and route with the verified, authorized dataset `comparison` at `/_artifact/data/comparison`. Map one unique nonempty string `name` and nonnegative integer `current` and `previous` per group. Verify the actual response types. Display totals only for complete results with `truncated: false` and a matching `rowCount`. Test that partial data shows a warning and that retrying with complete data works. For other data contracts, adapt the loader in the app.
3. Use `comparisonPage({ title, measure, chart, order, accent })` from `./comparison.mjs` for both the built page and page handler. Pass the approved configuration as values. The loader fetches relative to the app URL. It supports empty and retry states. Replace the starter's original customer-specific checks with meaningful checks for this dataset and UI, retaining structured test summaries.
4. Run the normal validation, draft deploy, smoke and review workflow. Check totals against the source and exercise the filter on narrow screens. The sample provides no evidence of live accuracy. Leave publishing to the owner.

For clients without the chat tools, do not promise the in-chat preview. Continue with the ordinary design discussion or authorized build.
