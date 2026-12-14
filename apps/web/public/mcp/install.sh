#!/bin/sh
# Adds the Blew MCP server to the coding agents found on this computer.
# It only calls each agent's own "mcp add" command. It writes no key and edits no file itself.
# Usage: sh install.sh https://your-blew-address
set -eu
SERVER="${1:-${BLEW_SERVER:-}}"
case "$SERVER" in
  http://localhost:*|http://127.0.0.1:*|https://*) ;;
  *) echo "Give the address of a Blew server, for example: sh install.sh https://studio.example.com" >&2; exit 2;;
esac
URL="${SERVER%/}/api/v1/mcp"
found=0
has() { command -v "$1" >/dev/null 2>&1; }
# try <agent name> <what to do next> <command...>: runs the agent's own add command and reports plainly.
try() {
  label="$1"; next="$2"; shift 2
  if "$@"; then echo "$label: added. $next"
  else echo "$label: could not add it. Run: $*" >&2; fi
}
if has claude; then
  found=1
  if claude mcp get blew >/dev/null 2>&1; then echo "Claude Code already has blew. Left as it is."
  else try "Claude Code" "Next, type /mcp in a session, pick blew and sign in." claude mcp add --transport http --scope user blew "$URL"; fi
fi
if has codex; then
  found=1
  if codex mcp get blew >/dev/null 2>&1; then echo "Codex already has blew. Left as it is."
  else try "Codex" "Next, run: codex mcp login blew" codex mcp add blew --url "$URL"; fi
fi
if has gemini; then
  found=1
  if gemini mcp list 2>/dev/null | grep -q "blew:"; then echo "Gemini CLI already has blew. Left as it is."
  else try "Gemini CLI" "Next, type /mcp auth blew in a session." gemini mcp add --transport http --scope user blew "$URL"; fi
fi
if has qwen; then
  found=1
  if qwen mcp list 2>/dev/null | grep -q "blew:"; then echo "Qwen Code already has blew. Left as it is."
  else try "Qwen Code" "Next, type /mcp in a session and sign in to blew." qwen mcp add --transport http blew "$URL"; fi
fi
if has copilot; then
  found=1
  try "Copilot CLI" "Next, type /mcp in a session and sign in to blew." copilot mcp add --transport http blew "$URL"
fi
if has droid; then
  found=1
  if droid mcp list 2>/dev/null | grep -qw "blew"; then echo "Droid already has blew. Left as it is."
  else try "Droid" "Next, run: droid mcp auth" droid mcp add blew "$URL" --type http; fi
fi
if has opencode; then
  found=1
  if opencode mcp list 2>/dev/null | grep -qw "blew"; then echo "opencode already has blew. Left as it is."
  else try "opencode" "Next, run: opencode mcp auth blew" opencode mcp add blew --url "$URL" --global; fi
fi
if has amp; then
  found=1
  try "Amp" "Next, start Amp; it opens the sign-in page in your browser." amp mcp add blew "$URL"
fi
if [ "$found" = 0 ]; then echo "No coding agent with an mcp command was found on this computer (looked for claude, codex, gemini, qwen, copilot, droid, opencode, amp)."; fi
echo "For Cursor, VS Code, Claude and ChatGPT apps, add a remote MCP server named blew with this address: $URL"
echo "Then ask your agent: Use Blew to find three funding posts and two image models. Don't create anything."
