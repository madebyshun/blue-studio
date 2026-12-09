# BlueBloom — interface release candidate

2026-12-04. Local review; not deployed.

## Delivered surfaces

- `/`: complete landing, animated bloom hero, real video dialog, Image/Motion/Storyboard interactive preview, creative formats, workflow, cost/privacy explanation, native FAQ, brief-to-project entry, footer.
- `/studio`: restyled dashboard, real project covers, visual format cards, creative chat/Markdown, Canvas, versions, Assets, Storyboard, Brief, cost approval and saved-state feedback.
- `/guide`: practical steps matching implemented behavior.
- `/privacy`: factual local storage, Venice processing, retention and deletion limits.
- Shared bloom mark, self-hosted DM Sans/Manrope, favicon, social metadata, reduced-motion support, keyboard tabs/dialog controls, desktop/mobile layouts.

## Verified

TypeScript and 20 tests incl. property tests pass; production build passes. All routes/media respond 200; old project bookmarks redirect to /studio. Browser checks: hero, video modal, preview tabs, landing → demo → storyboard, landing brief → persistent project, film template opens 9:16, mobile navigation and FAQ, no mobile horizontal overflow at 390px. No new paid generation required; protected budget remains $0.87488/$5.

## How to review

Open BlueBloom.command, then http://127.0.0.1:3107 for landing and /studio for app. Use “Explore the launch demo” for reviewed media without AI charges. Public logo/media intentionally contains only selected BlueBloom examples; private workspaces remain under protected API routes.

## Public launch gates remain

Production authentication/account recovery; durable private object storage; production queue/worker and failure reconciliation; billing/quotas; security review and reviewed public terms/privacy policy; verify origin and set BLUEBLOOM_SITE_URL; deploy and smoke-test in the intended environment. Local cookie workspaces and host/origin restrictions must not be represented as cloud account security. No production deployment, token or outreach authorized or executed in this interface task.

Additional QA: Escape closes studio dialogs; preview tabs have keyboard navigation; image/film templates initialize correctly; sample template colors/titles match the chosen variant; mobile studio hero spacing corrected. A brief entered on landing is sent only to the local project API, not into a URL or an AI request. Root legacy project links remain compatible. BLUEBLOOM_SITE_URL must be set to the verified final origin for public social metadata.

Final check: production build completed without metadata warnings; 20 tests pass; runtime dependency audit found 0 vulnerabilities. Studio mobile hero is 651px at a 390×844 viewport, content width <= viewport; landing mobile width likewise fits. Preview/worker stopped cleanly after QA. Reopen with BlueBloom.command.
