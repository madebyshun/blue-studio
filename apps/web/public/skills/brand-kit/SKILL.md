---
name: brand-kit
description: Make a logo, profile picture, X cover and brand board with Blew that belong to one business and no other. Use when the user asks for a logo, a brand, an identity, a profile picture or a header.
---

# Brand kit

Needs the Blew MCP server. If its tools are missing, ask the user to connect it from the `/mcp` page of their Blew server.

A brand is the set of rules that makes many things look like they came from one place. The logo is one page of it. Work in this order.

1. **Get the facts.** What the business does, for whom, and two or three things that are true only for it: a time, a place, a number, a habit. Ask if you have none. Never invent one.
2. **Write the line first.** One sentence only this business can say, built from those facts. “Bread comes in twice a day, like the tide.” If the sentence would fit a competitor, write it again. Show it to the user before drawing.
3. **Pick a symbol that says one thing.** You must be able to say it out loud: “a loaf cut by the tide”. If the best you can say is “it stands for growth and connection”, pick again. A letter in a tile says nothing.
4. **Take the color nobody near them has.** Ask for the nearest competitors, find their main colors, and pass them as `competitor_colors`.
5. **Call `create_brand_kit`** with `name`, `color`, `mark`, `face`, `cover` and `line`. Read `checks` in the result before you show anything:
   - `checks.color.clear` is false: the color sits too close to a competitor. Show the user the `suggestion` and let them choose.
   - `checks.defaults` lists features shared with brands every model makes. Fix each one, or tell the user why you kept it.
6. **Show the brand board and run the blind test.** Ask the user, or a fresh chat that sees only the board: what kind of business is this, who is it for, and what is the one thing you remember? If the answers miss the line, change the symbol or the color and draw again.
7. **Hand over.** Give the links to the board, the four logo files, the profile picture and the cover. Save `identity` as `blew.identity.json`. Pass `post_brand` as `brand` in `create_post` so every post carries the logo. If the user is building a site or an app, write the three `design_files` (a `DESIGN.md`, tokens and a stylesheet) into the project, and follow `DESIGN.md` when you build.

## What studios do that generated brands skip

- **Name the idea in two or three words.** A studio could say “Worlds Apart” or “food from the street” before it drew anything. Put the idea in your reply, above the board.
- **List the category’s habits, then break one on purpose.** Write down what every competitor’s brand does: the colors, the kind of picture, the tone. Choose one habit to break and say which.
- **Fix one thing and vary one thing.** A logo that never changes color with backgrounds that always do. Decide which is which, and tell the user so later posts follow it.
- **Stay in one tonal world per piece.** Use the brand color with its dark and its tint from the board. Do not add a second hue to one post.
- **A mark is a solid shape.** It must read in one flat color at the size of a browser tab icon. Prefer marks built from two or three simple shapes with a gap cut into them over anything with fine lines.
- **Keep a second direction ready.** If the user is unsure, call `create_brand_kit` again with a different `mark` and `cover`, and show both boards side by side.

Aim for specific, not strange. A brand that could only belong to this business looks different on its own.

The symbols are geometric starting points. Tell the user to check a logo against existing trademarks before relying on it.
