---
name: blew
description: Design launch graphics, images and short video with the Blew MCP server. Use for announcement posts, OG images, product pictures, edits and teaser clips.
---

# Blew

Endpoint: `POST /api/v1/mcp` (MCP over HTTP, OAuth sign-in). Setup for each client is at `/mcp`.

## Pick the tool

| The user wants | Call |
| --- | --- |
| Ideas or direction | `find_references` |
| A finished graphic with text | `create_post`, then `revise_post` |
| A post from one sentence of news, when the user has not written the words | `draft_post`. A Venice text model writes it. Read the words back to the user before they post. |
| The same look next time | `save_brand` |
| A first identity when the user has no line yet | `draft_brand`. A Venice text model writes the line and picks the look. Ask the user if the line is true. |
| The right references for a specific job | `find_references` with `brief`. A Venice text model picks three and says what to borrow. |
| A logo, brand board, profile picture or X cover | `create_brand_kit`. Write the one line first and read `checks` in the result. |
| A post like one they linked from Blew | `find_references` with `post`, then `create_post` |
| Their own photo or logo in the work | `add_photo`, then `list_creations` for the id |
| To know which models there are, or what one costs | `find_models`. Free, and nothing runs. |
| A new picture, or one change to a picture | `create_image` or `edit_image`. Pass `model` only if `find_models` shows it with `runs_here` true. |
| What to write in a prompt, before you write it | `get_guide` |
| A picture from a public link, into the account | `add_photo` with `url` |
| The same picture, two or four times larger | `upscale_image` |
| The subject cut out, with a see-through background | `remove_background` |
| A five second clip from a still | `create_video` |

## Rules

- Print only words and numbers the user gave you. Ask for a missing figure. Never estimate one.
- `create_image`, `edit_image`, `upscale_image`, `remove_background` and `create_video` return a price and run nothing. Tell the user the credits. Call `approve_quote` only after they agree; pass `wait_seconds: 20` to get an image back in the same reply.
- `create_image` makes eight shapes with `format`: wide 16:9, square 1:1, story 9:16, portrait 4:5, photo 3:2, poster 2:3, print 3:4, cinema 21:9. Pick the shape for where the picture will be used. An edit keeps the shape of its picture.
- In `create_image`, `avoid` lists what must not appear. To adjust a picture the user likes, keep its `seed` and change one phrase.
- `cancel_creation` stops a creation that has not started and returns its credits. Once Venice has it, it cannot be stopped.
- Never start a second creation because the first is slow or needs review. Call `check_creation` again.
- References are for learning. Share the link, borrow the structure, and leave the wording, artwork, logos and people alone.
- `create_post` refuses sample words such as “$0M” or “Your brand”. Ask the user for the real ones.
- To put the logo on posts, pass `post_brand` from `create_brand_kit` as `brand`.
- `create_brand_kit` also returns `design_files`: a `DESIGN.md`, `tokens.json` and `styles.css` for the brand. Save them into the project when the user is building a site.
- A logo from `create_brand_kit` is a starting point. Tell the user to check it against existing trademarks.
- File links stop working after 15 minutes. `list_creations` makes new ones; pass `link_minutes` (up to 1440) when the user needs to open them later.

## Longer methods

- [launch-post](/skills/launch-post/SKILL.md)
- [brand-kit](/skills/brand-kit/SKILL.md)
- [product-photo](/skills/product-photo/SKILL.md)
- [launch-video](/skills/launch-video/SKILL.md)
