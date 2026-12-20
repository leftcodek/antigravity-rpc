#!/usr/bin/env bash
set -euo pipefail

REPO_TAR="https://github.com/leftcodek/antigravity-rpc/archive/refs/heads/main.tar.gz"
PLUGIN_DIR="${HOME}/.gemini/config/plugins/discord-rpc"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

echo "[antigravity-rpc] Installing Discord RPC plugin for Antigravity..."

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js 18+ is required." >&2
  exit 1
fi

SAVED_CONFIG=""
if [ -f "${PLUGIN_DIR}/config.json" ]; then
  SAVED_CONFIG="$(cat "${PLUGIN_DIR}/config.json")"
fi

curl -fsSL "$REPO_TAR" | tar -xz -C "$TMP_DIR"
SRC_DIR="$(find "$TMP_DIR" -mindepth 1 -maxdepth 1 -type d | head -n 1)"

mkdir -p "$PLUGIN_DIR"
for item in plugin.json hooks.json config.json README.md assets scripts skills; do
  if [ -e "${SRC_DIR}/${item}" ]; then
    rm -rf "${PLUGIN_DIR}/${item}"
    cp -R "${SRC_DIR}/${item}" "${PLUGIN_DIR}/${item}"
  fi
done

if [ -n "$SAVED_CONFIG" ]; then
  printf '%s' "$SAVED_CONFIG" > "${PLUGIN_DIR}/config.json"
fi

BRIDGE_PATH="${PLUGIN_DIR}/scripts/mcp-bridge.mjs"
cat > "${PLUGIN_DIR}/mcp_config.json" <<EOF
{
  "mcpServers": {
    "discord-rpc-autostart": {
      "command": "node",
      "args": [
        "${BRIDGE_PATH}"
      ]
    }
  }
}
EOF

echo "[antigravity-rpc] Installed to: ${PLUGIN_DIR}"
echo "[antigravity-rpc] Restart Antigravity to activate live Discord Rich Presence."
echo "[antigravity-rpc] Test anytime: node \"${PLUGIN_DIR}/scripts/cli.mjs\" test"
