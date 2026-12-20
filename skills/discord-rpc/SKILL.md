---
name: discord-rpc
description: Configure, open the MCP App UI panel (`open_discord_rpc`), toggle OPSEC privacy mode, test, inspect, or stop the Antigravity Discord Rich Presence plugin.
---

# Discord RPC Plugin Skill

Use this skill when the user wants to open the Discord RPC control panel, toggle OPSEC mode, configure templates/buttons/Application ID, troubleshoot, or stop Discord Rich Presence.

- **Open interactive UI panel**: call the `open_discord_rpc` MCP tool (also available in the left sidebar and side pane `+` menu as **Discord RPC**).
- **CLI fallback** (`%USERPROFILE%\.gemini\config\plugins\discord-rpc\scripts\cli.mjs`):
  - `status` — inspect daemon, `rpc_leader.json`, and Discord IPC connection
  - `set-client-id <ID>` — update Discord Application ID
  - `config <key> <value>` — update `opsecMode`, `showWorkspace`, `showGitBranch`, `showFileName`, `showModel`, `showLanguageIcon`, `showRepoButton`, `language`, `detailsTemplate`, `stateTemplate`, `ignoredWorkspaceAction`
  - `test` — run live `SET_ACTIVITY` test
  - `stop` — clear Discord presence and stop daemon
