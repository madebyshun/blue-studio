# BlueBloom — local alpha status, 2026-12-04

## Working workflow

Brief → GLM 5.2 chat → three creative directions → storyboard → flux-2-pro image → FireRed edit → Kling v3 Turbo Standard image-to-video → deterministic 15-second H.264 film, 960×960 → curated ZIP export. Original image and each version retained. Sample illustrations are labelled separately from measured Venice results.

Artifacts: `output/bluebloom-launch-demo.mp4` and `output/bluebloom-launch-pack.zip`.

## Validation

20 tests pass, including 2,400 generated property cases with reproducible seed, plus exhaustive checks of the 36 source/target state pairs. TypeScript and production build pass. Runtime UI confirmed Venice connected and global reserve. MP4 codec/duration and ZIP integrity verified; replacement video frame visually reviewed after LongCat's unwanted text was rejected. See `docs/09-invariants-and-evidence.md` for exact counterexamples, benchmark and limits.

Protected budget: $0.87488 of $5 including earlier tests, not an actual provider invoice. No generation was repeated after an uncertain outcome. Rejected HTTP400 jobs remain in history; corrected payloads were separately quoted.

## Architecture and remaining launch gates

Local-only cookie workspaces, SQLite/WAL, private local media and one PID-locked worker. This is not production authentication or cloud storage. Before public release: real auth, private object storage/signed URLs, distributed worker lease, rate limits/quotas, reconciliation UI, crash/failure injection, backups/deletion lifecycle and invoice reconciliation. No public tunnel, deployment, token launch, wallet operations or outreach occurred.

All known alpha bug regressions are covered by example/property tests as appropriate; no claim of complete historical coverage or formal proof of the entire application. Synthetic asset lookup is >100× faster; whole-app 100× speed and 50% code deletion are not achieved or claimed. Removed only demonstrably unused configuration/imports; retained required functionality and evidence.

## Credentials and provider retention

Dedicated VENICE_API_KEY lives only in gitignored `.env.local`, mode 600. GLM default configured; image/edit models measured. Do not commit or print keys. Existing upstream video media is retained: automatic approval review rejected deletion absent specific approval. The user has been asked and can choose retention or cleanup after confirmed local download.

## Founder review handoff

Mở `BlueBloom.command` hoặc chạy `npm run studio`, rồi http://127.0.0.1:3107. Nút Open Venice demo import 4 asset đã duyệt vào workspace riêng (ảnh gốc, ảnh edit, motion clip, phim 15s), remap parent/shot IDs và copy file độc lập. Import/export không gọi AI hoặc tăng reserve. API integration verified two owners cannot read each other's project/assets; physical copies and IDs differ; ZIP has 9 valid entries.

Browser QA: demo import, dirty status, scene edit → tab switch → save → refresh → persisted edit, Markdown chat formatting, desktop and 390×844 mobile. Header overflow corrected. Defaults now use measured text/image/edit/video models. User delegated retention choice; keep provider media, no upstream deletion. Current total protected budget remains $0.87488.

Ready for local founder review; production launch gates listed above remain open.

Final runtime verification: imported film reports duration 15, readyState 4, no browser media error. Mobile document width 375 at viewport 390 (no horizontal document overflow). One-step studio launcher starts web+worker successfully; shutdown removes worker lock. Local preview processes stopped after verification; run BlueBloom.command to review. No additional paid generation in this handoff.

## Landing + studio interface update

Landing now lives at `/`, working application at `/studio`, with `/guide` and `/privacy`. AntSeed research and adaptation are documented in `research/antseed-interface-review.md`. Shared self-hosted brand typography, real media showcase, video dialog, interactive preview, FAQ, brief entry, template links and mobile layouts have been reviewed. See `docs/10-interface-release.md`. Public launch gates remain explicit; no deployment or additional paid generation occurred.
