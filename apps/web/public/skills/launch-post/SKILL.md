---
name: launch-post
description: Design a launch, update, funding, hiring or milestone post with Blew, starting from real posts. Use when the user wants a social graphic, an OG image or an announcement visual with exact, editable text.
---

# Launch post

Needs the Blew MCP server. If its tools are missing, ask the user to connect it from the `/mcp` page of their Blew server.

1. **Get the facts.** Brand name, main color, what happened, and any number to print. Read `blew.brand.json` if the project has one. If a funding or milestone post has no number, ask for it. Never estimate one.
2. **Look at real posts.** Call `find_references` with the topic and the mood the user described. Show two or three links and say in one sentence what each does well. Let the user choose.
3. **Draw it.** Call `create_post` using the chosen reference's `start` (kind, layout, style) and the user's own words. Keep the headline under eight words. Show the images.
4. **Change one thing at a time.** Call `revise_post` with the returned `post` object and only the fields that change.
5. **Hand over.** Give the SVG and PNG links, or save the files into the project. Offer `save_brand` so the next post matches.

Borrow structure from a reference: where the number sits, how much is empty, what is cropped. Do not reuse its wording, artwork, logo or people.

To put a picture in the artwork area, pass `image_id` from `add_photo` or from a finished `create_image`. Pass the same `image_id` again when revising.
