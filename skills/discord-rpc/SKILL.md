---
name: discord-rpc
description: Configure, test, inspect, or stop the Antigravity Discord Rich Presence plugin (set Discord Application ID, toggle filename/model visibility, switch RU/EN labels, check daemon status).
---

# Discord RPC Plugin Skill

Use this skill when the user wants to set up, configure, troubleshoot, or stop Discord Rich Presence for Antigravity.

Plugin root: `~/.gemini/config/plugins/discord-rpc/` (`%USERPROFILE%\.gemini\config\plugins\discord-rpc\` on Windows).

## Commands

Run from the plugin root (or pass full path to `scripts/cli.mjs`):

- **Check status**:
  `node "%USERPROFILE%\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" status`
- **Set Discord Application ID** (17–20 digits from Discord Developer Portal):
  `node "%USERPROFILE%\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" set-client-id <ID>`
- **Test live Discord IPC handshake & SET_ACTIVITY**:
  `node "%USERPROFILE%\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" test`
- **Change settings** (`language` = `ru`/`en`, `showFileName` = `true`/`false`, `showModel` = `true`/`false`, `largeImageKey` = asset key or `https://...` URL, `idleAfterSec`, `clearAfterMin`):
  `node "%USERPROFILE%\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" config <key> <value>`
- **Stop background daemon and clear presence**:
  `node "%USERPROFILE%\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" stop`

## First-Time Discord Setup (if `clientId` is empty)

1. Open https://discord.com/developers/applications and click **New Application**, name it `Antigravity` (this name appears as `Playing Antigravity` in Discord).
2. Copy **Application ID** from **General Information** and run `set-client-id <ID>`.
3. In **Rich Presence -> Art Assets -> Add Image(s)**, upload `assets/antigravity.png` from this plugin folder and name the asset `antigravity` (or set `largeImageKey` to a direct `https://` image URL).
