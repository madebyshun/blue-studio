---
name: product-photo
description: Generate or edit a product or campaign image with Blew and Venice, showing the price first. Use when the user wants a new picture, a new background, or one change to an existing photo.
---

# Product photo

Needs the Blew MCP server, signed in with generation allowed.

1. **Have a real product?** Use `add_photo` first and edit that photo. A generated image will not match the actual product, so say so if the user has no photo.
2. **Write the shot.** One subject, one setting, one light source, one camera position. Leave out words to print.
3. **Quote.** Call `create_image` or `edit_image`. Nothing runs yet. Tell the user the credits and ask.
4. **Run only after a yes.** Call `approve_quote` once, then `check_creation` until it is ready.
5. **Review the result honestly.** Look at edges, hands, labels and reflections. Name problems before the user finds them.
6. **Edit in single steps.** "Warmer evening light" is one edit. Each edit has its own price, and the original is kept.

If a creation says it needs review, do not start it again. Its credits stay reserved until it is checked.
