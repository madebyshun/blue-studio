# BlueBloom — invariant audit and measured evidence

Date: 2026-12-04. Scope: this new local BlueBloom alpha, not Blue Agent's historical bug archive. No claim of global formal verification.

## Performance

Reproducible command: `npx tsx scripts/benchmark.ts`. Synthetic in-memory SQLite fixture, 100,000 assets, 200 measured lookups plus 10 warmups, same 10 rows verified before/after. Median unindexed: 1.963208 ms; indexed: 0.003000 ms; ratio 654.4×. P95 2.210459 → 0.005000 ms. This measures one asset lookup, not network, inference, rendering or the whole product. Small projects will not see this ratio. Indexes also cover job state, project and owner queries.

Worker idle wait 2500 → 100 ms (25× lower maximum scheduling interval, not a measured 25× end-to-end speedup). Active UI polling 500 ms, idle 10 seconds, hidden 30 seconds; idle requests drop 4× and hidden requests 12× relative to the old 2.5-second loop. Video polling is no longer starved by a continuously nonempty generation queue.

## Counterexamples found and fixed

| Invariant | Earlier counterexample | Enforcement/evidence |
| --- | --- | --- |
| Owners cannot overwrite projects | save with a different owner silently returned success | save now throws; 300 generated owner substitutions |
| Terminal jobs cannot resubmit | ready → queued was accepted | explicit transition contract, 36 state-pair checks, 500 random transition sequences |
| Uncertain outcomes retain reserve | release(unknown/ready) freed protected budget | release requires confirmed failed state; random sequences and 300 crash-recovery cases |
| Budget ceiling cannot be caller-expanded | caller could pass a limit above configured $5 | clamp to configured hard ceiling; 300 generated approval sequences, independent DB connections |
| Deletion cannot race a new approval | active-job check preceded deletion transaction | check, render-file list and deletion now share BEGIN IMMEDIATE |
| Stale state cannot overwrite a terminal update | read-validate-write had no compare-and-set | UPDATE checks observed source state, rejects concurrent changes |
| Edit quote uses provider edit price | generation field was used for inpaint models | inpaint price; reject unaccounted input-image surcharges; regression tests |
| Video payload respects model support | aspect_ratio/audio sent even when unsupported; actual HTTP400 | catalog-based payload; successful corrected live job; incompatible duration rejected locally |
| Generated media is valid PNG | byte payload saved as PNG without decoding | sharp decodes, pixel limits, re-encodes PNG |
| Pack includes finished film | ZIP contained source assets but omitted stitched render | shared exportPack includes up to 4 completed films; verified 9-file ZIP |

Additional local bugs already covered: duplicate approvals reserve once; expired quote rollback; crash never automatically requeues submission; deletion retains cost ledger; cost parsing rejects malformed/missing prices; image prompt limits, one variant and EXIF disabled. These are the known bugs in this project, not a claim to cover every past bug in unrelated repositories.

## Test strength and assumptions

Fast-check seed 20261204. Six property suites run 2,400 generated cases with shrinking enabled. Random traces include up to 70 actions; arbitrary approval traces up to 60 caps. State-edge enumeration checks all 36 source/target pairs for six states; it is exhaustive for that finite relation only. It is not an exhaustive proof over all process schedules, the provider, filesystem failures or the entire application.

Budget inductive argument, assuming all approvals use Store.approve and SQLite serializable write locking: base protected reserve is nonnegative; approval inserts a validated nonnegative integer cap only after SUM + cap <= configured limit, in one IMMEDIATE transaction. Release changes only a failed job's ledger row and cannot increase the sum. Completed/deleted content retains ledger protection. Therefore this local reserve sum never exceeds the configured limit through these operations. This is an engineering argument under stated assumptions, not a machine-checked theorem or a proof of Venice's actual invoice.

Not proved: provider billing semantics, exact token metering, distributed worker recovery, secure erasure from SQLite WAL/backups, worker-lock takeover under arbitrary crash/PID reuse, production authentication, encryption, public deployment safety, or brand consistency for arbitrary prompts. These remain explicit production gates.

## Code reduction

Removed unused icon imports, unused per-request-cap environment switches and an empty Next config option. Consolidated ZIP/export logic into one implementation used by API and workflow check. No minification or deletion of tests/research counted as simplifying the product. Did not delete 50% of the codebase: this alpha has little redundant product functionality, and there is no evidence that removing half preserves the authorized workflow. New safety checks and property tests increase source size. This numerical deletion target remains unmet.

## Live workflow

GLM 5.2 chat, three directions, storyboard; flux-2-pro image; FireRed edit; Kling v3 Turbo Standard image-to-video (5 seconds), following a rejected LongCat visual; deterministic 15-second H.264 film at 960×960; ZIP with original, edited image, source video, film, copy, directions, storyboard and provenance. Budget protected: $0.87488 of $5 including the earlier connection check; not reported actual spend. One rejected video job is retained in history and released; retry followed a concrete payload correction, with no resubmission of successful steps.

Sources: https://docs.venice.ai/api-reference/endpoint/image/multi-edit and https://docs.venice.ai/api-reference/endpoint/video/queue. Runtime model catalog was checked before requests. No publication, token or onchain action.

Visual QA caught an additional model-quality counterexample: LongCat added malformed lettering despite a no-text instruction. The motion prompt now excludes project titles/brief copy; a different image-to-video model is being validated. Automated tests establish prompt construction, not that a generative model always obeys it.

Final visual QA: the replacement Kling frame preserves the metal flower and has no added malformed lettering. Latest film: `output/bluebloom-launch-demo.mp4`. Curated pack excludes the rejected LongCat video and superseded film while preserving both original and edited stills. Full version history remains private in the local workspace. Upstream video deletion was not performed: automatic approval review rejected irreversible external deletion without specific authorization; user decision remains pending.
