---
name: blue-studio-taste
description: Taste-first design, art direction, and short-video prompt system from Blue Studio (tryblue.studio). Use when generating visuals, landing pages, brand assets, or video keyframes without generic AI slop.
---

# Blue Studio — Taste & Creative Direction Skill

Blue Studio (`tryblue.studio`) is a private, Venice-powered creative workspace built around **Cobalt Clean** discipline (`#0047FF`, crisp white surfaces, generous negative space, zero neon clutter).

## When to use this skill
- Directing UI/Web hero visuals, marketing campaigns, posters, or short-film keyframes.
- Converting vague user briefs into sharp, cohesive art-direction prompts.
- Preparing First Frame / Last Frame anchors for 3-step image-to-video workflows.

## Taste Matrix Rules
1. Always pair **1 Format** (`web`, `marketing`, `app`, `art`, `film`) with **1 Taste Preset** (`cobalt-room`, `swiss`, `editorial`, `brutalist`, `luxury`, `minimal`, `retro-tech`, `risograph`, `cinematic`, `architectural`, `kinetic`, `monochrome`, `botanical`, `bauhaus`, `noir-glass`, `base-signal`).
2. Never add typography, logos, or watermarks inside generated images unless explicitly requested — overlay exact captions during deterministic rendering (FFmpeg/Remotion).
3. For video motion prompts, describe **only camera & physical movement** on the supplied keyframe; never inject brand headlines that can mutate into garbled text.
4. Keep originals immutable; iterate via explicit `Use as reference` / `Edit` versions.

## Programmatic Access (MCP & REST)
- Fetch presets JSON: `GET /api/v1/taste`
- Check studio launch gates: `GET /api/v1/status`
- MCP JSON-RPC 2.0: `POST /api/v1/mcp`
  - `list_taste_presets`
  - `compose_taste_prompt` (`{ "idea": "...", "studioMode": "web", "tastePreset": "cobalt-room" }`)
  - `get_studio_capabilities`
