<div align="center">

<img src="assets/logo.svg" alt="Antigravity Discord RPC" width="96" height="96" />

# Antigravity Discord RPC

**Живой Discord Rich Presence плагин для Google Antigravity — 0 зависимостей, 40+ языков, Git-контекст, OPSEC и нативная панель управления MCP App UI.**

[![Version](https://img.shields.io/badge/version-2.0.0-5865F2?style=flat-square)](plugin.json)
[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-23A55A?style=flat-square)](scripts/rpc-client.mjs)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)
[![Built with Google Antigravity](https://img.shields.io/badge/Built%20with-Google%20Antigravity-4285F4?style=flat-square)](https://github.com/leftcodek/antigravity-rpc)

</div>

---

## Возможности (v2.0)

- **Мгновенное отслеживание фаз агента** через lifecycle-хуки (`SessionStart`, `PreInvocation`, `PreToolUse`, `PostToolUse`, `PostInvocation`, `Stop`) и чтение хвоста `transcript.jsonl`: размышление модели, редактирование кода, чтение проекта, команды в терминале, веб-поиск, субагенты и вызовы реверс-инструментов MCP (`ghidra-mcp`, `ida-pro-mcp`, `lynx`, `robloxstudio-mcp`).
- **Определение языка и контекста Git**: иконки для 40+ языков и форматов (C, C++, C#, Rust, Python, Lua, Luau, TypeScript, Go, Assembly, HLSL, GLSL, WGSL, PowerShell, CMake и др.), автоопределение ветки `.git/HEAD` (включая worktree/detached HEAD) и опциональная кнопка ссылки на публичный репозиторий.
- **Приватный режим (OPSEC)**: отключение показа имени папки, ветки Git, имён файлов, модели, ссылки на репозиторий и текста промпта в один клик, а также список масок исключённых папок (`ignoredWorkspaces`, например `**/secret*`, `*nda*`) с выбором маскировки или полного скрытия карточки.
- **Панель управления MCP App UI**: доступна из боковой панели (`Discord RPC`), меню `+` вспомогательной панели и через инструмент `open_discord_rpc`. Включает живой предпросмотр карточки профиля Discord, шаблоны строк (`{project}`, `{branch}`, `{model}`, `{lang}`, `{file}`, `{action}`, `{prompt}`), ручной оверрайд текста, настройку кнопок и выбор Application ID.
- **Защита от дублирования**: встроенная блокировка ведущего процесса (`runtime/rpc_leader.json` + эксклюзивный порт `127.0.0.1:47829`) предотвращает конфликт нескольких окон Antigravity на одном канале Discord IPC, а при закрытии Antigravity карточка автоматически очищается.
- **0 внешних пакетов**: чистый Node.js ESM поверх локального Discord IPC (`\\.\pipe\discord-ipc-0..9` / Unix socket), никакого `npm install`.

---

## Установка в 1 команду

### Windows (PowerShell)

```powershell
irm https://raw.githubusercontent.com/leftcodek/antigravity-rpc/main/install.ps1 | iex
```

### macOS / Linux

```bash
curl -fsSL https://raw.githubusercontent.com/leftcodek/antigravity-rpc/main/install.sh | bash
```

После установки перезапусти Antigravity — плагин включится автоматически, а в левой боковой панели появится вкладка **Discord RPC** (также можно написать агенту *«открой панель Discord RPC»*).

---

## Управление через CLI

```powershell
# Статус демона, leader-блокировки и подключения к Discord
node "$env:USERPROFILE\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" status

# Живой тест подключения к Discord
node "$env:USERPROFILE\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" test

# Включить OPSEC-режим одной командой
node "$env:USERPROFILE\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" config opsecMode true

# Включить кнопку публичного Git-репозитория
node "$env:USERPROFILE\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" config showRepoButton true

# Переключить язык статусов (ru / en)
node "$env:USERPROFILE\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" config language en

# Использовать свой Discord Application ID
node "$env:USERPROFILE\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" set-client-id YOUR_APP_ID

# Остановить демона и очистить карточку
node "$env:USERPROFILE\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" stop
```

---

## Конфигурация (`config.json`)

| Ключ | По умолчанию | Описание |
| :--- | :--- | :--- |
| `clientId` | `1584147702902562878` | Discord Application ID (можно заменить на свой). |
| `language` | `"ru"` | Язык статусов: `"ru"` или `"en"`. |
| `opsecMode` | `false` | Приватный режим в 1 клик (скрывает проект, ветку, файлы, модель, промпт и репо). |
| `showWorkspace` / `showGitBranch` / `showFileName` / `showModel` / `showPrompt` | `true` / `true` / `true` / `true` / `false` | Гранулярная настройка приватности. |
| `showLanguageIcon` | `true` | Мини-иконка языка (`small_image`) для 40+ языков. |
| `showRepoButton` | `false` | Автокнопка «Открыть репозиторий» для публичных GitHub/GitLab remote. |
| `ignoredWorkspaces` | `[]` | Список glob-масок папок (`**/secret*`, `*nda*`). |
| `ignoredWorkspaceAction` | `"mask"` | `"mask"` (показать «Приватный проект») или `"hide"` (скрыть карточку). |
| `detailsTemplate` / `stateTemplate` | `"{project} ({branch}) • {model}"` / `"{action}"` | Шаблоны строк с переменными `{project}`, `{branch}`, `{model}`, `{lang}`, `{file}`, `{action}`, `{prompt}`. |
| `manualOverride` | `{ enabled: false, details: "", state: "" }` | Ручной оверрайд текста карточки. |
| `customButtons` | `[]` | До 2 своих кнопок `{ label, url }`. |
| `idleAfterSec` / `clearAfterMin` | `120` / `0` | Таймаут перехода в ожидание и опциональной очистки (`0` = держать, пока открыт Antigravity). |

---

## Архитектура

```text
Antigravity
 ├── mcp_config.json ──▶ scripts/mcp-bridge.mjs  (автостарт, STOP при закрытии, MCP App UI + open_discord_rpc)
 │                            └── scripts/ui-app.html (панель управления Discord RPC с живым превью)
 └── hooks.json      ──▶ scripts/hook.mjs        (6 фаз + transcript.jsonl + languages.mjs + Git + RE MCP)
                              │
                              ▼  127.0.0.1:47829 + runtime/rpc_leader.json (leader lock)
                     scripts/daemon.mjs          (opsec.mjs, шаблоны, оверрайд, кнопки, watchdog)
                              │
                              ▼  \\.\pipe\discord-ipc-0
                     scripts/rpc-client.mjs      (чистый Discord IPC, 0 deps)
```

## Лицензия

[MIT](LICENSE)

---

*Built with Google Antigravity.*