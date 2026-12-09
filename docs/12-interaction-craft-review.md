# Blue Studio interaction review — 2026-12-07

Applied the reusable guidance in https://github.com/madebyshun/interaction-craft (skills/interaction-craft/SKILL.md, revision 0c6f947300490175d2e7b63a23ba5ef12966c745). Kept Blue Studio’s cobalt identity; did not adopt Quadra’s theme.

| User action | Feedback and next decision | Invariant |
| --- | --- | --- |
| Open another project | Loading view; recoverable retry if unavailable | A late response cannot replace a newer project intent |
| Leave a dirty project | Save before navigation; inline failure keeps current work | Failed save does not discard edits |
| Return to a project | Restore in-session prompt, reference, selection, taste and view | Browsing does not consume a draft |
| Pin a reference | Visible pinned chip and focus in creative prompt | Raster references only; clearing cannot silently reselect the canvas image |
| Request a generation | Local pending label followed by project-specific cost review | Duplicate activation has one owner; stale quote cannot be approved in another project |
| Submit then keep typing | New draft survives asynchronous completion | Only the submitted draft may be cleared |
| Search projects | Explicit no-match state and Clear search | No match is distinct from no projects or loading |
| Catalog unavailable | Retry models; preserve assets and drafts | Never infer model privacy or substitute invented pricing |

Verification: browser checked real populated workspace, reference focus, clear-reference disabled action, search recovery, draft restoration and small viewport. Unit/property checks cover stale intents, duplicate activation, failure release, and reference formats. Typecheck and separate production build passed. Provider catalog returned fetch failed in the local environment; live quote/generation completion was not tested and no paid generation was run. Mobile chat becomes a dismissible panel so it does not squeeze the canvas. Reduced-motion CSS suppresses added transitions.

Scope: this is bounded regression evidence, not a formal proof of all application concurrency. Draft restoration is in-session, not persisted across browser reloads.
