# AGENTS.md — Blew

## Scope and status

Independent product in this repository (renamed Blew on 2026-12-14; formerly Blue Studio and, before that, BlueBloom. Dated docs, the folder, the package name and server setting names such as BLUE_STUDIO_* keep the old names). Blew is an image, video and chat creative tool, evolved from Blue Agent and rebuilt on Venice. Started 2026-12-04. Implementation authorized by the founder on 2026-12-04; local alpha is in progress. A dedicated Venice key and total $5 test spend were authorized; the dedicated key is configured server-side and the image/edit/video workflow has been measured. Provider media retention was chosen on 2026-12-04; do not delete upstream media as routine cleanup. Do not interpret this plan as authorization to spend, launch a token, publish, deploy, register external accounts or send messages.

Read README.md and relevant docs before changes. Preserve user edits. Blue Agent is a separate sibling project: ideas or code may be ported by copying into Blew and rerouting all AI to Venice, but never its secrets or wallets; its Virtuals-only legacy rules are not the provider policy for Blew. Do not modify its code, credentials, wallets, ledgers or deployments as part of routine Blew work.

## Product

An image, video and chat tool. Create launch-ready visual packs for founders and creators. Chat steers a persistent project; assets and storyboard remain editable. Prioritize one complete workflow over a broad model directory.

## Provider policy

All generative AI and AI orchestration in Blew must use the Venice API. No direct OpenAI, Anthropic, Virtuals or other inference calls, and no silent external-provider fallback. Models served by Venice may have different underlying makers; the product claim is routed through Venice, not trained or owned by Venice.

Remotion/FFmpeg/image transforms are deterministic production tooling, not alternate AI providers. Use ordinary non-AI infrastructure as needed. Validate the live Venice model catalog and account capabilities before enabling a model; docs/examples alone are not a successful integration. Never pin unmeasured model IDs from marketing pages.

## Privacy and generated media

Respect per-model privacy capabilities. Never claim image/video is E2EE because text supports E2EE. Explicitly describe Blew storage separately from Venice processing. No raw prompt or reference images in analytics/logs. No public gallery, share URL or training opt-in by default. Signed media URLs expire; verify object authorization on every access. Deletion covers originals, derivatives, shares and upstream artifacts where supported, with a documented backup lifecycle.

## Reliability and money

Quote before paid generation; label estimates versus provider quotes. Reserve credits atomically, persist provider job IDs before polling, reconcile unknown outcomes before retrying. Do not assume Venice supports an idempotency field. A timeout is not proof a job failed or is free. No unlimited-video promise or blind retries. Provider secrets are server-side and never copied from Blue Agent.

## Base and token

Base mainnet is chain 8453; Base Sepolia is 84532 for tests. Never invent addresses or financial activity. No onchain action, token deployment, presale, liquidity, airdrop or token migration without separate explicit authorization. $BBB is a proposed ticker, not a deployed contract or an existing entitlement.

Base Builder Codes are attribution, not a revenue-routing contract or guarantee of grants. Do not claim endorsement by Base/Venice or promise unverified holder perks. No fabricated users, revenue, returns, partnerships or generated media presented as an actual product run.

## Delivery

Use appropriate targeted tests for jobs, ledger and authorization; visually review creative output. Record exact evidence and limitations. Do not create ceremony for simple copy edits. No deployment merely to complete a planning task. Keep implementation choices provisional until the vertical slice validates them.
