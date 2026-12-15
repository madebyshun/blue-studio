# Blew

**A design assistant inside your assistant, powered by Venice.**

Connect Blew to Claude, ChatGPT, Codex or Cursor and ask for a launch post, a product picture or a short clip. It evolved from BlueAgent and was rebuilt so that **every AI call is routed through the Venice API**, with no other inference provider and no silent fallback.

## What works today

- **MCP server** with accounts, OAuth sign-in and trial credits. It studies real posts, draws graphics with exact editable text, and makes images and video.
- **Real posts on the home page.** A wall of launch, funding, hiring and brand posts from X. Each has its own page with a note on what to borrow, a prompt to hand to an assistant, and a layout that shares its structure.
- **Make it yours.** A post page turns its structure into your own post: type a name and color, edit the words, save PNG or SVG.
- **Brand kit.** The same name and color give a brand board, a logo, a profile picture and an X cover, saved one by one or as a zip. The chosen logo is drawn at the head of every post. It also writes a `DESIGN.md`, tokens and a stylesheet so a coding agent can build a site in the brand. For assistants, the tool checks the color against competitors and warns about generic choices. Logos are drawn from letter outlines, so no fonts are needed.
- **Create.** AI creative tools that run on models served by Venice: make, change one thing, animate, cut out and enlarge. While it opens in small groups, `/create` shows a real result from each tool, the models switched on, and one field for an email.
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

**Words in PNGs.** A server may have no fonts, so `packages/agents/letters.ts` draws the words of a picture from outlines before it becomes a PNG or JPEG. The outlines are in `packages/agents/glyphs/text/`, from four fonts under the SIL Open Font License, made by `node scripts/build-letters.mjs`. They cover European languages, Vietnamese, Greek, Cyrillic and common signs. Emoji are left out of PNGs, and other writing, such as Chinese or Arabic, is named in a warning. SVG files keep their words as text.

**Skills.** `skills/` has `launch-post`, `brand-kit`, `product-photo` and `launch-video`.

**References.** Blew stores links and our notes, not copies. Pictures load from X, and a clip plays in X’s own embed when the visitor presses play. A post needs an entry in `packages/agents/reference-media.json` to appear on the wall; assistants can search it either way. Add one with `npm run reference:add -- <x.com link> <topic>`, look at the post, and write the note yourself.

### Putting it on a public address

Two ways. One long-running server with a persistent disk (the `Dockerfile`, tried on Railway): the database and the files live on the disk, and the worker runs inside the site. Or Vercel, with Postgres and a Blob store in place of the disk (see “On Vercel” below).

The `Dockerfile` builds that server: Node 22, FFmpeg, Liberation Sans, the built site and the worker, listening on port 3107 (or the `PORT` the host gives) with data in `/data`. It has not been built or run yet, because Docker is not installed on the machine it was written on.

1. Build with the public address, which is written into the prebuilt pages: `docker build --build-arg BLUE_STUDIO_SITE_URL=https://your-address -t blew .`
2. Mount a persistent disk at `/data` and back it up. It holds the database, the media and the key that signs file links.
3. Give the running server its settings: `BLUE_STUDIO_SITE_URL` (the same https address), `VENICE_API_KEY` and the model names from `.env.example`, `BLUE_STUDIO_RESEND_KEY`, `BLUE_STUDIO_MAIL_FROM`, `BLUE_STUDIO_CONTACT_EMAIL` and `BLUE_STUDIO_OPERATOR_EMAIL`. Sign-in stays closed on a public address until the two mail settings are there.
4. Put it behind the host's TLS proxy, forwarding to port 3107.

Without Docker: install FFmpeg and Liberation Sans, set `BLUE_STUDIO_HOST=0.0.0.0`, then `npm run build` and `npm run serve`.

**On Railway.** `.railway/railway.ts` describes the whole setup: one service named `blew` built from the `Dockerfile`, one disk named `blew-data` at `/data` with a daily backup, one copy, never put to sleep. It holds no keys and never touches the variables you type into Railway. None of this has been run against a Railway account yet.

1. Install the Railway CLI, then `railway login`, create an empty project with `railway init`, and run `railway config plan`. It lists what would be created. `railway config apply` creates it after you confirm.
2. In Railway, open the `blew` service and give it an address: a generated one or your own domain.
3. Add the variables from step 3 above, with `BLUE_STUDIO_SITE_URL` set to that https address, and `BLUE_STUDIO_EARLY_ACCESS=on` to open with a list. Railway hands `BLUE_STUDIO_SITE_URL` to the build by itself.
4. Deploy with `railway up --service blew` from this folder, or connect the GitHub repository to the service in Railway. `railway up` sends the folder without `.env.local`, the local database or anything in `.gitignore` and `.railwayignore`.
5. Change `BLUE_STUDIO_SITE_URL` later and the site must be deployed again, because the address is built into the pages.

Each deploy takes the site down for a short moment, because the disk can only be attached to one copy at a time. To run a command on the server, such as the waiting list: `railway ssh --service blew`, then `sh scripts/server-run.sh npm run waitlist`. The wrapper runs it as the site's own user so the files on the disk stay readable.

**On Vercel.** Blew keeps its data in Postgres and its files in a media store, so it also runs where there is no disk. `vercel.json` describes it: the site as Vercel Functions, and the worker as one Vercel Daemon built from `Dockerfile.worker`. The live site runs this way since December 15, 2026, at https://useblew.xyz; `www.useblew.xyz` and the older `blew-blond.vercel.app` lead there.

1. Create a Vercel project from the repository, with the repository root as its root directory.
2. Add a Neon Postgres database to the project (Storage, then Neon). It sets `DATABASE_URL`. The tables are made on the first request.
3. Add a private Blob store (Storage, then Blob, access private). It sets `BLOB_READ_WRITE_TOKEN`.
4. Add the variables from the list above, plus `BLUE_STUDIO_AUTH_SECRET`: 32 or more random characters. On Vercel it is required, because there is no disk to keep a key file on.
5. Deploy to production. Daemons only run in production, so a preview deployment has no worker and pictures there stay queued.

What it costs to keep running: the worker is one container that is always on, and it looks at the queue every three seconds, so the database does not go to sleep either. A browser upload is limited to 4 MB on Vercel.

**The database.** With no `DATABASE_URL`, Blew uses PGlite: Postgres running inside the site's own process, kept in `.bluebloom/pg`. Only one process can open it, so on this computer the site runs the worker inside itself, and scripts such as `npm run waitlist` need the site stopped first. With `DATABASE_URL` set, the site and the worker are separate processes that share that database. `npm run db:import` copies an older `.bluebloom/workspace.sqlite` across once, ledger included, so the budget cap keeps counting from where it was.

**Register first.** With `BLUE_STUDIO_EARLY_ACCESS=on` the Create page shows what the tool does and takes an email for the list, and a new account gets no credits. Joining needs no code, so the list works before the site can send mail; signing in still does. Posts, logos and brand kits stay free. `/people` is the operator's page for letting people in, one by email or the next in line: it shows who and how much first, then does exactly that, and nobody can get credits twice. On a public address only the account named in `BLUE_STUDIO_OPERATOR_EMAIL` can open it; for anyone else it does not exist. The same from a terminal that can reach the database: `npm run waitlist` shows how many are waiting. `npm run waitlist -- grant --credits 100 --people 50 --notify` gives credits to the 50 who waited longest and sends each one email. Credits are a promise to pay Venice, so grant what the budget can carry.

**Counts.** `/stats` shows the operator how many times each step happened per day: visits, posts opened, graphics saved, sign-in codes asked for, new accounts. One number per day and step, with nothing about who. On a public address only the account named in `BLUE_STUDIO_OPERATOR_EMAIL` sees it.

**Taking a post down.** `npm run reference:remove -- <x.com link>` removes it from the wall and keeps it from being added again. Rebuild for the site to show it.

With a public address set, `/mcp` shows the Add to Claude button. The Studio workspace at `/studio` stays limited to localhost.
