# Final UI conversion — agentcore-pingone-demo-LAB

**Date:** 2026-12-05  
**Tier:** 2 (independent review and green CI required; no merge in this task)  
**Branch:** `final-ui/convert` from `origin/main` (`0e03284`)

## What and for whom

Give colleagues using this Mock-only AgentCore identity demo the final standalone shell and evidence presentation without changing what the demo teaches. Convert the shared header, Real-or-mock modal, palette, JSON/diagram/evidence presentation and agent-run-style evidence views while preserving the M2M, USER_FEDERATION and OBO flows, diagrams, talk track, Present mode and every hop. Add the new Agent run tab first only where the lab's existing run engines support it; otherwise preserve the current tabs and record the mapping decision.

Canonical shared sources come only from AI-DEMO-Standalone commit `da1b968c1eb3b4824cc2a685fb261a6a5669a052`, except merged TopMenu PR #913's two accessible text-size labels (verified from `73f992b7` without adopting that file's unrelated changes). Shared #874/#887 merged after the snapshot and are excluded; #865/#868 are not on shared `main`. Later TopMenu Shelf-fetching changes #888/#893 are explicitly excluded: the pre-approved separate `ShelfLink` integration is retained. Open lab PR #6 is independent: do not adopt or modify it; whichever lands second must rebase and resolve its Json/main overlap. `components/Json.jsx` is a DIVERGED but intentional adapter to the canonical full JsonPane; retain it rather than replacing Rule 24 behavior with the snapshot's raw JSON component.

## Canonical-file classification

Before editing, compare every vendored file against the pinned snapshot. Classify each as BEHIND (matches an older canonical version), MISSING, or DIVERGED (matches neither the snapshot nor its history). BEHIND and MISSING files are replaced/copied; a DIVERGED file stops for an owner-specific decision rather than being overwritten. Pin files are regenerated with the package command after copying, not hand-edited. `docs/FINAL-UI-CONVERSION.md` records this re-check before push.

## Acceptance criteria

1. The shared header exposes Mock/Real, industry, Present, Talk-track dialog, Shelf, View, Info, Help and one Reset entry (Sign in is not applicable to this lab); old duplicate header controls are removed. Header, mode modal, JSON, evidence and diagram files match the pinned sources and hash pins; CI pins its stylesheet oracle to the immutable commit URL. The two TopMenu deltas are exactly the #913 labels.
2. Mock/Real behavior stays unchanged. Mock is shown by default, Real stays owner-configured and honestly explains why unavailable, and an attempted Real switch never changes engine behavior. The modal names the actual engine and opened views.
3. M2M (five scenarios), USER_FEDERATION (seven), OBO (13), their scenarios, tags, traces/runs, diagrams, movable boxes, playback speed, Reset and industry packs keep working. Agent/evidence changes add no invented steps; playback controls map existing events only.
4. Final shell, token palette, 42px rows, wrapping and responsive behavior are implemented; consonance, one industry default and Size/Reset behavior are restored where applicable. For the stage-first run layout: at 1440/1600px the run surface sits beside a 420–520px Inspector in the viewport on Ready and playing; below the layout single-column breakpoint the stage remains full width above the Inspector, with an explicit open affordance.
5. Keyboard/focus, modal semantics, labels and interactive controls remain accessible; no critical or serious axe finding is accepted. App CSS uses tokens only; content layout uses 600px/900px breakpoints and shell container queries use the canonical 600/900/1200/1440 thresholds. The optional Talk-track dialog is distinct from the Talk-track page and Present's inline script. Reset, Present, both script views, version, Info, Shelf, Help and verify remain reachable at 600–1199px without a substitute Menu; below 600px the tools move into the phone sheet. Vendored CSS is not edited to satisfy lint.
6. New shell/evidence/pins regression tests fail against the old implementation, then pass. The full isolated test/build/content-pack/talk-track gate, repo checks, pins, CSS, UI patterns, UI-standard oracle and Shelf check pass. No new sub-feature with a failing test is committed.
7. Production-Chromium evidence covers every main flow, at 1600/1000 and 375/812 in light and dark (and run layouts at 1440). Screenshots, overflow and focus checks are inspected; `GET /api/info` reports `source: "mock"` from a self-started isolated server.
8. A separate reviewer examines the exact pushed head and full diff. All P0–P3 findings are fixed failing-first and re-reviewed. The resulting PR stays DRAFT with fresh green GitHub CI and is not merged.

## Unhappy paths and boundaries

- Real is not configured: refuse the 409 switch without changing mode; never access a tenant, Real endpoint, credentials or deployment.
- Shared settings can make baseline tests environment-dependent: isolate `HOME`, set `STANDALONE_ENV=/nonexistent/none`, and do not read the owner's `~/Development/.env`.
- Self-confined overflow at 375px must scroll without clipping or a second body scroller; dialogs and sticky headers must remain reachable above/below the fold.
- Event-stream gaps: never synthesize hops or turn a diagram's illustrative nodes into recorded events. Missing IDs or by-id-less trace rows get a documented mapping test.
- Netguard failures, generated-content drift, missing focus support, vendor hash mismatches and old test IDs fail the gate rather than being suppressed.
- Air is unreachable (SSH timeout) while local load is about 36; use the requested local Node 26 fallback and record this in the conversion log. No Docker rebuild.

## Out of scope

No Real engine, tenant access, deployment, Docker rebuild, submodule pin change, shared-source edit, other-lab/PR edit, naming change, dependency upgrades beyond canonical `motion@14.14.0` (with `@xyflow/react ^12.12` only if canonical imports require it), test-ID retention solely for stale tests, or merge/publish approval beyond the requested draft PR. Do not remove existing scope-killing copy without separately named evidence.
