# Final UI conversion: agentcore-pingone-demo-LAB

Date: 2026-12-05
Standard: `docs/specs/2026-11-29-final-ui-standard.md` @ `da1b968c1eb3b4824cc2a685fb261a6a5669a052`
Branch: `final-ui/convert` · PR: **#41 open as draft** at application HEAD `6d4634f`
Classification: agent run **chat** · business story **yes** · Story **no** · take **no**
State at the end: **implementation, local verification and independent review complete; draft PR #41 published; awaiting owner visual acceptance**

## Source and divergence recheck

Canonical packages were copied from the fixed AI-DEMO-Standalone snapshot above. TopMenu is byte-identical to that snapshot plus exactly merged #913's `A−, smaller text` and `A+, larger text` labels, with its generated hash pin regenerated from those bytes. Later Shelf-fetching changes from #888/#893 are excluded and the lab retains its separate `ShelfLink` integration. Shared #874/#887 merged after the snapshot and remain excluded; #865/#868 are not on shared `main`.

The final immutable comparison reports **91 files, zero mismatches**, with `components/Json.jsx` reported separately as the intentional adapter to canonical Rule 24 `JsonPane` rather than the snapshot's raw JSON component. The snapshot's operator-only `mode-modal/ROLLOUT.md` is explicitly excluded rather than shipped; it is outside the runtime source boundary. **76 pinned file hashes match** their immutable sources; the 18 required generated pin sets pass in `web/src/pins.test.js`. Missing pins for error-boundary, talk-track, server shelf-link and hop-detail were classified, regenerated and added. No remaining BEHIND, MISSING or unreviewed DIVERGED runtime file is known.

## Definition of done

- [x] **2 Palette and shared packages:** canonical stylesheet at the fixed snapshot; package and stylesheet pins regenerated; comparisons above pass. Shared `main` has moved since the fixed snapshot and is not this conversion's oracle.
- [x] **3 Header:** shared TopMenu with one View menu, current test IDs, Shelf link and phone menu. `check-shelf-link.mjs` reports `OK agentcore-pingone-demo-LAB` (link, route and compose). The isolated build has no Shelf URL, so the lab's ShelfLink correctly omits both the Shelf link and verification badge; a configured Shelf has one persistent header badge, including a readable phone tools row, without an additional phone-sheet badge or a duplicate fetch; browser and unit tests assert this.
- [x] **4 Mode modal:** canonical ModeModal says MOCK or REAL according to `/api/info`, not a generic simulation banner. The isolated production server reports `source: "mock", realAvailable: false`; Real stays disabled and was not invoked.
- [x] **5 Agent run:** first/default tab remains a chat over the five existing M2M cases; Sequence default, Flow not offered. Only the three recorded in-process M2M hops enter canonical evidence, with legacy opaque request/response panes retained. Unknown input sends no request; 3LO/OBO get no invented evidence adapter. Final-hop-only denial and lab-owned, not live-gateway, hop teaching are covered by server tests.
- [x] **6 Story:** N/A — this lab has neither Story mode nor a video take.
- [x] **7 Ping names:** existing product nomenclature is retained. The vendored evidence lanes are unchanged (shared Gateway/Authorize labels await shared owner decision 9.4-2); there is no new lab-local override.
- [x] **8 Airline default:** airlines remains the sole default and shows AirGuard Airlines. The four industry packs and scenario/custom config tests pass.
- [x] **9 Take and e2e:** N/A — no take or shipped browser e2e exists. A production-Chromium production-build walk substitutes only for local verification, not for adding a release take.
- [x] **10 Documentation and registry:** README, project agent guidance and Help list all seven tabs and the three distinct talk-track surfaces; generated talk-track/content-pack output has no drift. Existing `docs/shelf-entry.json` and its catalog D114 are unchanged.
- [x] **11 Tests and static checks:** commands/results below. No compatibility IDs were added; legacy scenario hashes remain supported, with malformed/unknown/long/hostile values falling back to the safe first M2M case.
- [x] **Browser:** production Chromium at 1600/1440/1000/375/812, light and dark; seven-tab walk at 1600 and 375 in both themes. Empty/starter state, long content, phone controls and focus, allowed and denied outcomes, Present, Real-unavailable, diagram playback, Talk track and Reset inspected. Screenshots were read; zero page/console errors, zero document/header horizontal overflow. Axe has only the moderate shared `landmark-unique` finding described below; no serious/critical findings.
- [x] **Independent review:** main-session independent review of application HEAD `6d4634fb767c393b63db4be3a01ccde149fe3ec0` is **COMPLETE: no P0–P2 and no application-code defects**. Canonical provenance is clean: only #913 TopMenu labels plus the intentional Json/runbook exceptions; later Shelf-fetching TopMenu code was not adopted. Seven-tab Agent-first/Sequence-default behavior, exactly three M2M hops with denial only on the final hop, dialog/Escape priority, compact/wide navigation, separate ShelfLink and the single phone verification mark were confirmed. One P3 documentation defect is corrected by this docs-only follow-up. **Review limitation:** read-only inspection, not fresh execution.
- [x] **Publication/CI:** PR **#41 is open as draft** at application HEAD `6d4634f`; CI run **47580729370** was independently verified with all **five jobs green** at that SHA. Docs-only record correction `ae1171e` has fresh CI run **47581736644**, with all five jobs green at the new PR head. Do not merge; the PR awaits owner visual acceptance. PR #6 remains untouched; whichever of that PR and this conversion lands second must resolve the `Json.jsx`/`main.jsx` overlap.

## First-review dispositions

| Finding | Disposition and failing-first evidence |
|---|---|
| P1 — failed request became a DENY policy decision | Rejected fetch and HTTP 400 are engine errors, not ALLOWED/DENIED; composer recovers. Regressions in `web/src/App.test.jsx`. |
| P2 — stale response can restore a Reset run | Request sequence/reset/unmount invalidation drops held results; rejected async results always release busy. Regressions cover Reset, network failure and retry. |
| P2 — denial applied to all three recorded hops | All three engine steps ran; only the final rule/decision hop carries DENY. `server/test/evidenceHops.test.js` asserts the complete decision vector and final reasons. |
| P2 — catalog lessons overclaim live JWT/PDP work | Lab-owned `spec` text describes only in-process mock behavior, preserves raw trace evidence, and tests reject external-check claims. |
| P2 — Agent starter actors/views leave misleading blanks | Exact Agent/Gateway/Authorize starter cast and honest empty Topology/Tokens text; no browser, IdP, MCP, 3LO or OBO starter hop. |
| P2 — Agent Present lost simulation/trap/unverified teaching | Agent uses the same relevant Present entries as M2M gate; regression asserts all four lines. |
| P2 — phone lost shelf verification/hidden controls | One persistent header VerifyMark remains visible on phones, avoiding both the missing mark and duplicate requests; its tools wrap below the full-width brand. Responsive controls remain reachable through compact tools or the sheet. No fake badge renders without a Shelf mark. |
| P2 — compact 601–1199px controls/tabs clipped | Lab-local `app.css` now lays out brand, tools and a wrapping seven-tab strip in ordered rows, leaving canonical TopMenu and vendored CSS unchanged. Browser matrix shows zero overflow. |
| P3 — pin manifest and hash parser silently skipped files | Explicit 18-entry required manifest; unsupported/malformed/missing entries fail; JsonPane CSS pin retains generated two-space filename format. |
| P3 — phone tab selection lost keyboard focus | Selection closes the sheet and restores focus to Menu; test focuses the returned control. |
| P3 — exported saved chat could save the wrong turn | Save-run payload is tied to the current run's settled turn, with a regression preventing a later unknown error from replacing it. |
| P3 — Help/README/agent guidance stale | Documents exact-title/ID prompt routing, five M2M + seven 3LO + 13 OBO cases, all seven tabs, current header controls and all script surfaces. |
| P3 — Rule 24 strict checker exited before its strict check | Early `exit $status` moved to the end; strict immutable-oracle stylesheet and Rule 24 run both pass. |
| P3 — browser harness rejected correct canonical responsive descendants | Harness-only fixes distinguish desktop/phone controls, absent Shelf/badges in the isolated no-Shelf deployment, and early `document.documentElement` access. Application code was not changed to suit invalid selector assumptions. |

Focused failing-first receipts include `../logs/phone-sheet-failing-first.log`; first-round focused regressions pass **81/81** in `../logs/final-focused-tests.log`. First review HEAD was `510c76a`; its fixes are included in this candidate and require independent re-review of the new exact HEAD.

### Exact-HEAD review and remaining phone-keyboard findings

Independent review of `f7fe522e0c0f1d20480f9f6f6147086325e68133` found no P0–P2 and returned three P3 observations in the pinned TopMenu, not introduced conversion drift. Its retained review log is outside the repo at `../logs/independent-review-f7fe522.log`.

- **P3 phone tool focus and Escape:** accepted as real keyboard findings despite their canonical origin. The lab-owned `App.jsx` header adapter focuses Menu before removing a sheet tool, so canonical floating dialogs retain Menu as their opener and restore it on close. TopMenu's supported `onVersion` integration uses the same pinned ReleaseNotes component under App ownership and restores the visible desktop version button or phone Menu. Escape closes an actually open sheet through its Menu toggle while ModeModal keyboard priority and Present state stay intact. Failing-first logs: `../logs/phone-tools-escape-failing-first.log`, `../logs/phone-dialog-close-failing-first.log` and `../logs/phone-pointer-desktop-focus-failing-first.log`. Final production-Chromium `../logs/phone-keyboard-final.log` passes light/dark desktop/phone keyboard, dialog open/close focus, Present, async Reset, zero errors and zero overflow; pointer tool close is asserted by tests and the full flow walk. No pinned TopMenu, Help, Talk-track or dialog source changed.
- **P3 `.section-label` has no own CSS rule:** not a functional conversion defect. The text is readable, inherits the popover layout, and correctly labels the Theme and Text-size groups. The canonical TopMenu/stylesheet remain immutable in this conversion.
- **Pre-existing unused `ModeToggle.jsx` and duplicate root `standalone-ui.css`:** left alone under the scoped-touch rule; neither is imported by the new shell. No unrelated cleanup.

The exact corrected HEAD must receive a fresh independent review before publication; the first clean verdict above does not approve any later fix. Test and browser totals in the final gate below supersede earlier candidate totals.

### Compact-boundary review of `842f596`

Independent review of `842f596f8dbd2d3fb385a401a5970447ece2c7a8` returned **NOT CLEAN: one P2, one P3**, with no P0/P1 (`../logs/independent-review-842f596.log`). Both findings are fixed only in lab-owned `app.css` and its repo regression:

- **P2 no navigation at Large text around 640px:** the fixed 599px phone query replaces a second `37.4375rem` threshold that grew to 674px at the lab's 18px root font size. Navigation no longer disappears at 600–674px; the phone threshold does not move with text size.
- **P3 exact 600px kept the basic flex header:** the compact grid begins at 600px, aligned with canonical `.hide-sm`/Menu behavior. Because pinned `.shell-bar` is itself the `shell` size container, its own responsive flex/grid/nav styling now uses viewport/iframe media (a size container cannot style itself); child Shelf/extra and canonical controls continue to follow their container queries. Chromium's exact-600px max-599 rounding is handled in the lab compact row: all desktop `.hide-sm` tools, Shelf and VerifyMark are restored and the redundant phone Menu is hidden. A real 599px iframe still uses Menu and its sheet.
- **Browser-first failing evidence:** `../logs/review-842f596-breakpoint-failing-first.log`, `../logs/review-842f596-breakpoints-browser-failing-first.log`. The response `../compact-boundaries-final.mjs` passes **14 viewport/size/theme cells**, plus a genuine 599px iframe: 599px S/M/L phone layouts; 600px Medium grids with all controls; and 640/673/674px Large-text grids with seven wrapping links and an operable M2M destination. All report zero overflow and zero page/console errors. `../logs/compact-boundaries-final.log` and `../after/compact-boundaries/` are the passing receipts; representative light/dark screenshots were inspected. Fresh full flows and matrices after this remediation are `../logs/browser-after-final-11.log`, `../logs/flow-walk-final-11.log`, and `../logs/phone-keyboard-final.log`.

The exact commit containing this remediation requires another independent review; `842f596` remains unpublished.

### Native-dialog and phone-Shelf review of `8c67be4`

Independent review of `8c67be47478bbf769f5b00a01d5031c31155e3bb` returned **NOT CLEAN: two P3s**, with no P0–P2 (`../logs/independent-review-8c67be4.log`). Both reproductions are remediated in lab-owned `App.jsx` and `app.css`:

- **P3 native Release Notes loses Escape to its hidden sheet:** the dialog-priority selector now also recognizes `dialog[open]`. The pinned ReleaseNotes component is unchanged. The unit regression closes native Release Notes while retaining a sheet reopened beneath it; production Chromium performs the exact keyboard path through Menu in both themes.
- **P3 ShelfLink duplicates into the compact-phone bar:** below 600px the direct row ShelfLink is hidden alongside the other desktop tools, while its separate phone-sheet child stays visible. Test-only failing-first receipts are `../logs/review-8c67be4-findings-failing-first.log` and `../logs/shelf-phone-css-failing-first.log`. With a locally mocked Shelf response, production Chromium measures a header no taller than 64px, **zero visible bar Shelf links and exactly one visible sheet Shelf link** in light and dark. No Real/tenant network was used.
- **Pre-existing desktop child order:** the restored ShelfLink remains after Reset in the desktop row, exactly where `main` and the approved `<ShelfLink/>` restoration place it. That inherited position is preserved rather than the separately approved integration being redesigned for a secondary ordering observation. Canonical TopMenu, ShelfLink and every other pinned component are unchanged; compact reachability is fixed above.

Focused App regressions are **71/71** in `../logs/review-8c67be4-app-green.log`. The final native-dialog/Shelf Chromium receipts are `../logs/phone-keyboard-final.log` and `../after/phone-keyboard/`; ten-cell and seven-tab refreshes after these fixes are `../logs/browser-after-final-10.log` and `../logs/flow-walk-final-10.log`. This remediation invalidated the reviewed `8c67be4`; the subsequent exact commit still requires a clean independent re-review.

### Provenance and dialog-layer review of `cab3112`

Independent review of `cab31124eb562218fb15738834fad5865abe47c9` returned **NOT CLEAN: one P2, two conversion P3s and one pre-existing P3**, with no P0/P1 (`../logs/independent-review-cab3112.log`). The following scoped remediation now requires a new exact-HEAD review:

- **P2 TopMenu source boundary:** re-vendored the immutable snapshot plus only #913's two text-size labels; removed all later #888/#893 Shelf-fetching code and restored the separate desktop/phone ShelfLink child. Added a fixed source-hash provenance test, regenerated the TopMenu pin, and changed the external canonical/pin oracles to accept only this four-line delta. The test fails against the prior source (`../logs/top-menu-provenance-failing-first.log`), then passes. 92 canonical comparisons and 75 pins again report zero mismatches.
- **P3 modal/sheet Escape priority:** the lab-owned header Escape adapter defers to open dialogs, so delayed `/api/info` opening ModeModal over the phone sheet lets Escape close only the modal. It also refuses to act for a Menu with no rendered client rectangle after resize. Failing-first: `../logs/review-cab3112-findings-failing-first.log`; regression and production-Chromium passes cover both cases.
- **P3 non-modal Talk-track layering:** Talk-track remains the pinned non-modal dialog. Only when its panel is open behind a newly reopened sheet does the lab adapter close Talk-track on Escape, leaving the sheet for a separate Escape. Canonical TopMenu, FloatingDialog and TalkTrackDialog source is unchanged.
- **Pre-existing P3 M2M intro placement:** the unchanged intro copy is now scoped to Agent run and M2M gate, rather than appearing above unrelated 3LO/OBO/Real/Diagram/Talk-track pages. The regression checks every tab; production screenshots show the corrected 3LO/OBO layouts.

Focused App regressions finish **70/70** in `../logs/review-cab3112-findings-green-5.log`. Production Chromium passes delayed-info modal priority, resized stale-sheet Help priority, Talk-track-under-sheet priority and all earlier keyboard/focus checks in both themes (`../logs/phone-keyboard-final.log`). Fresh ten-cell matrices and four seven-tab walks follow remediation (`../logs/browser-after-final-9.log`, `../logs/flow-walk-final-9.log`); representative desktop, compact and phone screenshots were inspected with no visible regression.

### Lifecycle, pin-boundary and wide-header review of `d902f38`

Independent review of `d902f38db31116950b59c78d6f64ad2666079b6e` returned **NOT CLEAN: one P2 and nine P3s**, with no P0/P1, plus an unmeasured desktop-width band (`../logs/independent-review-d902f38.log`). Remediation is limited to the affected lifecycle, documentation, lab-owned styles, test isolation and pin contracts:

- **P2 stale run after Reset, and failure-path evidence:** `App.reset` clears the shared Diagram run even when Agent run is unmounted; Agent reset and request start also clear it. A request immediately clears old evidence and advances its reveal key. Failure and completion cannot resurrect an invalidated run.
- **P3 one settled reply, unique turn IDs and consistent Diagram calls:** act-text uses the same stored reply in its chat turn, verdict banner and announcement; rapid unknown prompts cannot collide. Engine decisions map `allow → ok` and `deny → deny`; first-hop teaching explains that its response is the eventual whole-run reply, while only the final hop carries the denial.
- **P3 documentation/source boundary:** Help no longer names a removed badge. The snapshot's operator-only `ROLLOUT.md` is removed and private paths/PIDs are gone. The external canonical oracle now names that one deliberate exclusion explicitly instead of silently weakening comparison.
- **P3 isolation and loaded stylesheet:** server test setup creates a real empty temporary settings file, so plain `npm test` no longer falls through to the owner's shared settings. The checker targets `web/src/styles/standalone-ui.css`; tests require byte equality with the legacy root copy.
- **P3 pin completeness and safety:** unchanged `ReleaseNotes.jsx` is pinned, diagram-kit names its immutable source commit, and pin parsing rejects malformed lines, absolute/deep paths and every `..` path segment with a valid one-subdirectory negative control.
- **Unmeasured 1200–1440px header:** failing-first Chromium reproduced the covered Talk-track destination at 1200px. Lab-owned intrinsic wrapping now makes the complete navigation wrap before controls overlap it, while compact tracks and nav reset to zero minimum width. Measurements cover the requested five widths plus 1600px, three text sizes, both themes and Shelf on/off. Failing-first/focused receipts are `../logs/review-d902f38-run-findings-failing-first.log`, `../logs/review-d902f38-plain-tests-failing-first.log`, `../logs/review-d902f38-pins-failing-first.log` and `../logs/review-d902f38-style-failing-first.log`.

### Final fact, lifecycle and industry-pack review of `dd2c179`

Independent review of `dd2c179048f6a63f95e08ced56ab58b1145aef18` returned **NOT CLEAN: six P3s**, with no P0/P1/P2 (`../logs/independent-review-dd2c179.log`). All findings were reproduced or verified in source and dispositioned without touching a pinned canonical file:

- Lab-owned facts now replace all catalog gateway/PDP facts, alongside the existing lab-specific specs; a regression rejects every catalog fact in the recorded M2M evidence.
- Agent's initial mount no longer clears the M2M gate's shared Diagram run. A genuine Reset/story change still clears it, requests still invalidate stale evidence, and the focused gate → Agent → Diagram regression retains the recorded call.
- Agent, M2M scenario and custom-token evaluations send the selected `vertical`, fixing the mixed industry-pack hop/cast data now visible on the default tab.
- The one remaining absolute settings path is rewritten portably; the repository test scans every Markdown file under `docs/`.
- Per-process test settings reuse one empty temporary file and remove its directory on exit.
- Only the one header `VerifyMark` remains mounted, eliminating its duplicate shelf request. It stays visible on phones rather than moving into a duplicate sheet instance. The separately rendered ShelfLink phone-sheet behavior remains unchanged.
Failing-first and focused receipts are `../logs/review-dd2c179-ui-failing-first.log`, `../logs/review-dd2c179-facts-failing-first.log`, `../logs/review-dd2c179-ui-green.log` and `../logs/review-dd2c179-facts-green.log` (78 focused UI tests, two evidence tests). This amendment requires another independent exact-HEAD review; neither `d902f38` nor `dd2c179` was published.

### Phone Shelf visibility and request-lifecycle review of `67cf770`

Independent review of `67cf770e578c54412fc45c0b0746f648043d4aa7` returned **NOT CLEAN: one P2, four P3s, three P3 nits**, plus one older P3 (`../logs/independent-review-67cf770.log`). No P0/P1 was found. The complete disposition:

- **P2 / one phone mark, one fetch:** removing the duplicate sheet badge also removed the only phone-visible mark. The single persistent header badge now remains visible on phones without another component or request. At the narrowest width its tools wrap below the full-width brand; the initial screenshot caught the squeezed-brand defect, and the corrected final screenshots show a readable two-row header. Ten production Chromium cells cover 375/599px, Small/Medium/Large, both themes and a real iframe (`../logs/phone-verify-final-7.log`, `../after/phone-verify/`).
- **P3 / immutable manual UI-standard check:** the default canonical URL names the exact fixed snapshot rather than the moving shared checkout; `npm run check:ui-standard` runs it, with `STANDALONE_UI_CANONICAL` retained for offline local use. Strict Rule 24 now scans `$root/web/src`, so its behavior does not depend on the caller's directory. The checker was run from outside the repository.
- **P3 / story-arrival lifecycle and older Diagram pack mixing:** only `resetSignal` triggers the Agent reset effect; `key={vertical}` remains the clean industry-remount boundary. Selecting an Industry immediately clears the previous pack's shared Diagram run. A throttled-story regression confirms both that a fresh retail chat survives the late retail story and that no airline evidence remains on the retail Diagram.
- **P3 nits / pins and scan:** `JsonPane.sha256` has no malformed leading blank line and passes `shasum -a 256 -c`; the identifier scanner excludes only the pinned catalog's one unrelated registry-lookup key, not the whole file.

Failing-first receipts are `../logs/review-67cf770-repo-failing-first.log`, `../logs/review-67cf770-phone-lifecycle-failing-first.log` and the screenshot-driven first phone checks `../logs/phone-verify-final-1.log` through `-6.log`. The corrected focused UI/repository suites pass in `../logs/review-67cf770-ui-green.log` and `../logs/review-67cf770-repo-green.log`. This amendment requires a new independent exact-HEAD review; no reviewed candidate has been published.

## Verification evidence

The final candidate gate is `../run-final-gate.sh`; successful result: `ALL CANDIDATE GATES EXITED 0`.

| Check | Evidence/result |
|---|---|
| `npm test` | **128/128 server, 601/601 web (30 files), 29/29 scripts**, zero failures; `../logs/final-all-tests-candidate.log` |
| `npm run build` | Vite production build, 689 modules, exit 0; size warning only; `../logs/final-build-candidate.log` |
| `npm run doctor` | All Mock/offline/safety/scenario/vertical/diagram checks pass; isolated settings file absent; `../logs/final-doctor-candidate.log` |
| `npm run talk-track` and `npm run content-pack` | Regenerated and validates; no generated-file drift afterward; `../logs/final-talk-track-candidate.log`, `../logs/final-content-candidate.log` |
| CSS/pins | `check-css.sh .` and `check-pins.sh .` exit 0; token-definition and undefined-token notes only; `../logs/final-css-candidate.log`, `../logs/final-pins-candidate.log` |
| Immutable canonical/pins | 91 comparisons, only the named Json adapter plus the explicitly excluded snapshot operator runbook, zero mismatches; 76 pinned hashes, zero mismatches; `../logs/final-canonical-candidate.log`, `../logs/final-pins-immutable-candidate.log` |
| Stylesheet + Rule 24 | `STANDALONE_UI_CANONICAL=../isolated/standalone-ui-canonical.css RULE24_STRICT=1 bash scripts/check-ui-standard.sh`: canonical and pin both OK; `../logs/final-ui-standard-candidate.log` |
| UI patterns | `check-ui-patterns.mjs --root .. --app agentcore-pingone-demo-LAB --canonical ../isolated/standalone-ui-canonical.css`: **7 pages: 7 clean, 0 with drift; 6 enforced, 0 failing**; advisory T5 rows only; `../logs/final-ui-patterns-candidate.log` |
| Shelf + attribution | Shelf OK; 0 tracked credits and 0 post-rule commit credits; `../logs/final-shelf-candidate.log`, `../logs/final-attribution-candidate.log` |
| Agent matrix | Ten viewport/theme cells: no page errors, console errors, document overflow or serious/critical axe findings; `../logs/browser-after-final-12.log`, `../after/` |
| Full flow walk | Four desktop/phone light/dark cells cover all seven tabs, phone pointer tool toggling and Reset: no page/console errors or overflow; `../logs/flow-walk-final-12.log`, `../after/flow-walk/` |
| Compact and wide header | 14 compact viewport/theme cells plus the real 599px iframe (`../logs/compact-boundaries-final-16.log`) and 72 wide cells across 1200/1280/1366/1439/1440/1600px, S/M/L text, light/dark and Shelf on/off (`../logs/wide-header-final-9.log`). Every initial tab is in its nav viewport and passes a midpoint hit test; all seven are clicked. At 1600px Large text without Shelf the header is one row; Shelf-enabled wrapping remains readable. Zero overflow or errors; screenshots in `../after/compact-boundaries/` and `../after/wide-header/` inspected. |
| Phone keyboard/focus | Light/dark desktop/phone Escape, Enter activation and dialog close transitions restore their proper visible control; screenshots inspected; `../logs/phone-keyboard-final-12.log`, `../after/phone-keyboard/` |

Browser spot screenshots inspected include `../after/agent-run-light-1000.png`, `../after/agent-run-light-375.png`, `../after/agent-run-dark-1600.png`, and the full-flow light/dark gate, 3LO, OBO, Real, diagram and Talk-track images. Phone selection returns focus to Menu; header tool focus survives the walk.

Air was unreachable at conversion start (SSH timeout), so the authorized local **Node 26.8.2** fallback ran tests/build. Tests and each temporary browser-run server used isolated settings with `STANDALONE_ENV=/nonexistent/none`; the wrapper owns a self-started production listener on `http://127.0.0.1:7648` and stops it after each run. Plain server tests create a real empty settings file under the platform temporary directory, so they do not read shared settings when no environment override is supplied. No Docker rebuild, Real switch, tenant, AWS, deployment or credentials were used.

## Known shared checker limitations / non-blocking advisories

- Canonical `EvidenceColumn` plus this page's own landmark causes moderate `landmark-unique` on `#evpanel` in axe. No serious/critical finding was observed. The shared component remains byte-pinned; this is documented, not locally patched.
- `check-motion-version.mjs .` is **red** in this workspace: it reports missing root Motion dependencies and rejects canonical `ArrowAnimation.jsx`. This workspace installs **motion 14.14.0 in `web`**, where the canonical Motion consumer lives. The failing output is in `../logs/final-motion-candidate.log`; the successful production build and immutable canonical hash match do not make this checker green. Shared Motion code and dependencies were not edited to appease it.
- The shared stylesheet parser reports an unmatched-brace issue in the canonical `max-width: 1200px` container-query region. Both lab stylesheet copies match the fixed immutable source byte for byte; the canonical parser defect was not “fixed” in vendored files.
- UI patterns reports legacy `VerifyMark.css` sub-13px type (advisory T5) and drift against newer shared `main` (V1), while all seven pages are clean. The fixed immutable stylesheet oracle passes; no later moving-main source was adopted.
- Production build warns that its principal JS chunk exceeds 500 kB. The self-contained offline bundle is intentional for this conversion; no speculative dependency split was added.

## Parked / blocked / expected red

Parked: independent final review and draft publication only. Shared lane naming waits for owner decision 9.4-2; no local override invented.
Blocked: none known for this conversion.
Expected red: none expected against the fixed stylesheet oracle. Comparing this fixed-snapshot conversion against newer moving shared `main` reports V1 drift; CI pins the immutable commit URL instead. Final GitHub status is recorded on the DRAFT PR after publication.
