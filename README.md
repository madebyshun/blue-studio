# Blew

**A design assistant inside your assistant, powered by Venice.**

Connect Blew to Claude, ChatGPT, Codex or Cursor and ask for a launch post, a product picture or a short clip. It evolved from BlueAgent and was rebuilt so that **every AI call is routed through the Venice API**, with no other inference provider and no silent fallback.

## What works today

- **MCP server** with accounts, OAuth sign-in and trial credits. It studies real posts, draws graphics with exact editable text, and makes images and video.
- **Real posts on the home page.** A wall of launch, funding, hiring and brand posts from X. Each has its own page with a note on what to borrow, a prompt to hand to an assistant, and a layout that shares its structure.
- **Make it yours.** A post page turns its structure into your own post: type a name and color, edit the words, save PNG or SVG.
- **Brand kit.** The same name and color give a brand board, a logo, a profile picture and an X cover, saved one by one or as a zip. The chosen logo is drawn at the head of every post. It also writes a `DESIGN.md`, tokens and a stylesheet so a coding agent can build a site in the brand. For assistants, the tool checks the color against competitors and warns about generic choices. Logos are drawn from letter outlines, so no fonts are needed.
- **Price before every run.** Generation returns a quote first. Budgets are reserved atomically, and uncertain outcomes are never blindly retried.
- **Command line and skills** that use the same tools.
- **Studio workspace** at `/studio`, on your own computer only: brief, chat, images, storyboard, and a short film rendered with FFmpeg. It is no longer linked from the site.

Measured in our own alpha test runs (not user metrics): the full workflow was exercised for under $1 of protected test budget.

## Run it locally

Requires Node ≥ 22.13 and FFmpeg.

```sh
npm install
cp .env.example .env.local   # add your own VENICE_API_KEY
npm run studio               # web + worker
```

Open http://127.0.0.1:3107. The local workspace is at `/studio`. On macOS you can also double-click `BlueStudio.command`.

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
| `apps/web` | Next.js app: home `/`, `/post/[id]`, `/kit`, `/changelog`, `/mcp`, `/account`, `/privacy`, API routes, plus the unlinked local pages `/studio`, `/tools` and `/guide` |
| `apps/worker` | Single PID-locked job worker and FFmpeg film renderer |
| `packages/venice` | Venice client: catalog, quotes, requests |
| `packages/storage` | SQLite (WAL) store, ledger, exports |
| `packages/domain` | Types, taste presets, chat-action parsing |
| `packages/platform` | Auth, billing and storage scaffolding for production |
| `tests/` | Job, ledger, authorization, property and parser tests |
| `scripts/` | Launcher, Venice check, workflow check, brand illustration generator |

## Privacy

Projects and media are stored locally on your machine; Blew storage is described separately from Venice processing. There is no public gallery of user work, no public share page and no training opt-in. File links made for a signed-in account expire after 15 minutes. Each model's privacy tier is shown before a run, and image/video is never described as end-to-end encrypted. See `/privacy` in the app.

## Not production yet

This is a local alpha. The MCP server has accounts, OAuth and expiring file links. The Studio workspace does not use them yet. Before a wide launch the product still needs object storage, a distributed worker lease, rate limits and quotas, a reconciliation UI, crash and failure testing, a backup and deletion lifecycle, and invoice reconciliation. Nothing has been deployed.

## Blew for agents

An MCP server that works as a design assistant inside Claude, ChatGPT, Codex or Cursor. It searches real posts for direction, draws graphics with exact editable text, and generates images and video through Venice after showing the price.

Run the app, then connect:

```sh
claude mcp add --transport http blew http://localhost:3107/api/v1/mcp
```

Type `/mcp` in a session and sign in. `/mcp` in the app has setup for the other clients, `/create` makes and edits pictures on the web, `/models` lists Venice’s catalog, `/inspiration` shows the real posts, `/kit` makes a logo and an X profile, and `/account` holds files, credits, connections and keys.

| Tool | What it does | Cost |
| --- | --- | --- |
| `find_references` | Search real posts on X, with notes on what to borrow | Free |
| `create_post`, `revise_post`, `save_brand` | Three sizes of a post as SVG with named layers, and PNG | Free |
| `draft_post`, `draft_brand` | A Venice text model writes a post from one sentence of news, or a first brand identity from what the business does | Free |
| `create_brand_kit` | A brand board, logo, profile picture and X cover | Free |
| `find_models` | Search Venice’s live model catalog: price, privacy level and whether this server can run it | Free |
| `add_photo`, `list_creations`, `get_account` | Bring a photo in, find files, see credits | Free |
| `get_guide` | What to put in a prompt for each kind of job, with an example | Free |
| `create_image`, `edit_image`, `upscale_image`, `remove_background`, `create_video` | Return a price. Nothing runs yet. Take an optional `model` | Free |
| `approve_quote`, `check_creation` | Start the quoted work and fetch the files. `wait_seconds` on `approve_quote` returns an image in the same reply; `link_minutes` makes links last up to a day | Credits |
| `cancel_creation` | Stop a creation that has not started and return its credits | Free |

**Sign-in.** OAuth 2.1 with PKCE and rotating refresh tokens. An app can register itself, or skip registration by giving the https address of its own client metadata document. Or use or a personal key from `/account`. Accounts use an emailed code. On your own computer no email is sent and the code appears on the page.

**Command line.** `node apps/web/public/cli/blew.mjs --help`. One file, no dependencies.

**Letter outlines.** `packages/agents/glyphs/` holds outline data from six fonts under the SIL Open Font License, made by `node scripts/build-glyphs.mjs`. Logos cover Latin and Latin Extended-A letters.

**Skills.** `skills/` has `launch-post`, `brand-kit`, `product-photo` and `launch-video`.

**References.** Blew stores links and our notes, not copies. Pictures load from X, and a clip plays in X’s own embed when the visitor presses play. A post needs an entry in `packages/agents/reference-media.json` to appear on the wall; assistants can search it either way. Add one with `npm run reference:add -- <x.com link> <topic>`, look at the post, and write the note yourself.

### Putting it on a public address

Not done yet. It needs one long-running server with a persistent disk, because the database and media are local files and the worker runs beside the web app. Serverless hosts won't work as it stands.

1. Set `BLUE_STUDIO_SITE_URL` to the https origin, plus `BLUE_STUDIO_RESEND_KEY` and `BLUE_STUDIO_MAIL_FROM`.
2. Put `BLUE_STUDIO_DATA_DIR` on the persistent disk and back it up.
3. Install FFmpeg and a Helvetica-compatible font such as Liberation Sans.
4. `npm run build`, then `npm run serve` behind a TLS proxy that forwards to port 3107.

With a public address set, `/mcp` shows the Add to Claude button. The Studio workspace at `/studio` stays limited to localhost.
