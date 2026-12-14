---
name: launch-video
description: Plan and make short launch clips with Blew, from real launch videos to a five second shot. Use when the user wants a product teaser, a moving hero image or shots for a launch film.
---

# Launch video

Needs the Blew MCP server, signed in with generation allowed. Each clip is five seconds, silent, and starts from a still image.

1. **Study real ones.** Call `find_references` with `media: "video"`. Share the links and agree on one idea to borrow: a light burst, a tight crop, a person talking.
2. **Plan shots in words.** One to three shots. For each, write the first frame and a single camera or subject move.
3. **Make the stills first.** They cost far less than video. Use `add_photo` or `create_image`, and get the user to approve the frame.
4. **Quote each clip.** Call `create_video` with the `image_id` and the motion. Tell the user the price of every clip and the total before any `approve_quote`.
5. **Wait, don't repeat.** Video can take several minutes. Keep calling `check_creation`. Never approve a second quote because the first is slow.
6. **Add words later.** Text inside generated video warps. Put titles on an end card from `create_post`, and join the clips in an editor or with FFmpeg if the user has it.
