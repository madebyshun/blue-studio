# Blue Studio

**Image, video and chat in one private creative room, powered by Venice.**

Started 2026-12-04 · Stage: local alpha · Founder: Shun

Blue Studio helps founders and creators turn a single brief into an on-brand launch pack: images, short videos and post-ready copy. A creative-director chat steers each project, and the canvas, asset library and storyboard are where results are edited. It evolved from BlueAgent and was rebuilt so that **every AI call is routed through the Venice API**, with no other inference provider and no silent fallback.

> Not affiliated with or endorsed by Venice or Base. A token ticker ($BBB) has been proposed; no token has been launched.

## What works today

- **Brief → directions → image → edit → video → film → export**, end to end on Venice: chat (GLM 5.2), image (flux-2-pro), local edit (FireRed) and image-to-video (Kling v3 Turbo), then a deterministic 15-second H.264 film rendered with FFmpeg and a curated ZIP pack.
- **Chat that proposes actions.** The studio chat can suggest up to three next steps (create an image, animate a frame, plan a storyboard, explore directions) as buttons. Nothing runs until you see the cost and approve it.
- **Cost before every run.** Each generation shows the model, its privacy tier and a conservative maximum reservation. Budgets are reserved atomically, and uncertain outcomes are never blindly retried.
- **Originals are never lost.** Edits create new versions; the original asset is kept.
- **Taste system.** 5 formats × 16 curated taste presets compile into real art-direction constraints.
- **Agent-native endpoints.** `/llms.txt`, `/SKILL.md`, `GET /api/v1/taste`, `GET /api/v1/status` and a JSON-RPC MCP endpoint at `POST /api/v1/mcp`.
- **Free Creative Kit** at `/tools`: six 100% client-side utilities (no login, no uploads).

Measured in our own alpha test runs (not user metrics): the full workflow was exercised for under $1 of protected test budget.

## Run it locally

Requires Node ≥ 22.13 and FFmpeg.

```sh
npm install
cp .env.example .env.local   # add your own VENICE_API_KEY
npm run studio               # web + worker
```

Open http://127.0.0.1:3107 for the landing page and `/studio` for the workspace. On macOS you can also double-click `BlueStudio.command`.

- `npm run venice:check` checks the connection. It makes a real API call and may cost a fraction of a cent.
- The total test spend is capped by `BLUE_STUDIO_BUDGET_USD` (default $5). The reserve is a safety ceiling, not an invoice.
- The built-in launch demo needs the reviewed demo pack in `output/`, which is not included in this repository.

Checks:

```sh
npm run typecheck
npm test
NEXT_DIST_DIR=.next-verify npm run build
```

## Project layout

| Path | Contents |
|---|---|
| `apps/web` | Next.js app: landing `/`, workspace `/studio`, `/tools`, `/guide`, `/privacy`, API routes |
| `apps/worker` | Single PID-locked job worker and FFmpeg film renderer |
| `packages/venice` | Venice client: catalog, quotes, requests |
| `packages/storage` | SQLite (WAL) store, ledger, exports |
| `packages/domain` | Types, taste presets, chat-action parsing |
| `packages/platform` | Auth, billing and storage scaffolding for production |
| `tests/` | Job, ledger, authorization, property and parser tests |
| `scripts/` | Launcher, Venice check, workflow check, brand illustration generator |

## Privacy

Projects and media are stored locally on your machine; Blue Studio storage is described separately from Venice processing. There is no public gallery, share URL or training opt-in. Each model's privacy tier is shown before a run, and image/video is never described as end-to-end encrypted. See `/privacy` in the app.

## Not production yet

This is a local alpha. Before any public launch it still needs real authentication, private object storage with expiring signed URLs, a distributed worker lease, rate limits and quotas, a reconciliation UI, crash and failure testing, a backup and deletion lifecycle, and invoice reconciliation. Nothing has been deployed.

## Docs

Design and planning docs are written in Vietnamese:

1. [Product brief](docs/01-product-brief.md)
2. [Experience](docs/02-experience.md)
3. [Architecture](docs/03-architecture.md): Venice-only AI, jobs, storage, credits
4. [Roadmap](docs/04-roadmap.md)
5. [Alpha status and release gates](docs/08-alpha-status.md)
6. [Invariants and evidence](docs/09-invariants-and-evidence.md)
7. [Interface release QA](docs/10-interface-release.md)
8. [Research sources](research/sources.md)

Older dated docs use the previous name, BlueBloom.
