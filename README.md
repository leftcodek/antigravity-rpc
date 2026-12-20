<div align="center">

<img src="assets/logo.svg" alt="Antigravity Discord RPC" width="96" height="96" />

# Antigravity Discord RPC

**Живой Discord Rich Presence плагин для Google Antigravity — 0 зависимостей, автостарт, реалтайм-статус агента.**

[![Zero Dependencies](https://img.shields.io/badge/dependencies-0-23A55A?style=flat-square)](scripts/rpc-client.mjs)
[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![Antigravity Plugin](https://img.shields.io/badge/Antigravity-Native%20Plugin-5865F2?style=flat-square)](plugin.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)
[![Built with Google Antigravity](https://img.shields.io/badge/Built%20with-Google%20Antigravity-4285F4?style=flat-square)](https://github.com/leftcodek/antigravity-rpc)

</div>

---

## Что показывает в Discord

- **Проект и модель** — имя текущего workspace и активной модели (`Проект: zond • Gemini Neon`).
- **Реальное действие агента в моменте** — через нативные хуки Antigravity (`SessionStart`, `PreInvocation`, `PreToolUse`, `Stop`):
  - `Думает над задачей...` / `Анализирует результат...`
  - `Читает main.cpp` / `Редактирует overlay.cpp` / `Пишет shader.hlsl`
  - `Выполняет: Package build` / `Запускает cmake`
  - `Ищет по коду` / `Ищет в интернете` / `Работает в браузере`
  - `Готово • Ожидает промпт`
- **Автостарт и автоочистка** — встроенный минимальный Stdio MCP-мост (`tools: []`, 0 токенов контекста) сам поднимает фонового демона при открытии Antigravity и мгновенно очищает статус при закрытии приложения или выключении плагина.
- **Таймер сессии** — считает время работы над проектом и сбрасывается при смене проекта.
- **Приватность и языки** — переключение `ru` / `en`, скрытие имён файлов (`showFileName: false`) и модели (`showModel: false`).
- **0 внешних пакетов** — чистый Node.js ESM поверх локального Discord IPC (`\\.\pipe\discord-ipc-0..9` / Unix socket), никакого `npm install`.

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

После установки перезапусти Antigravity (или отправь любой промпт) — плагин включится автоматически и появится в разделе **Plugins / Customizations**.

---

## Управление через CLI

```powershell
# Проверить статус демона и подключения к Discord
node "$env:USERPROFILE\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" status

# Проверить подключение и отправить тестовый статус
node "$env:USERPROFILE\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" test

# Скрыть имена файлов (для приватности)
node "$env:USERPROFILE\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" config showFileName false

# Переключить язык статусов (ru / en)
node "$env:USERPROFILE\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" config language en

# Использовать свой Discord Application ID
node "$env:USERPROFILE\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" set-client-id YOUR_APP_ID

# Остановить демона и очистить статус
node "$env:USERPROFILE\.gemini\config\plugins\discord-rpc\scripts\cli.mjs" stop
```

> В плагин также встроен скилл `discord-rpc` — можно просто написать агенту в чат: *«скрой имена файлов в дискорде»*, *«проверь статус discord rpc»* или *«поставь мой clientId ...»*.

---

## Конфигурация (`config.json`)

| Ключ | По умолчанию | Описание |
| :--- | :--- | :--- |
| `clientId` | `1584147702902562878` | Discord Application ID (можно заменить на свой). |
| `language` | `"ru"` | Язык статусов: `"ru"` или `"en"`. |
| `showFileName` | `true` | Показывать имя файла (`Редактирует main.cpp`) или общую фразу (`Редактирует код`). |
| `showModel` | `true` | Показывать модель рядом с именем проекта. |
| `largeImageKey` | `"antigravity"` | Имя ассета из Discord Developer Portal или прямая `https://` ссылка на картинку. |
| `largeImageText` | `"Google Antigravity"` | Подпись при наведении на большую иконку. |
| `smallImageKey` | `""` | Опциональная маленькая иконка-бейдж. |
| `idleAfterSec` | `120` | Через сколько секунд без событий перевести статус в `Ожидает промпт`. |
| `clearAfterMin` | `0` | Автоочистка по простою в минутах (`0` — держать статус, пока открыт Antigravity). |

---

## Свой Discord Application (опционально)

По умолчанию плагин работает из коробки. Если хочешь собственное название или иконку:

1. Открой [Discord Developer Portal](https://discord.com/developers/applications) → **New Application** → назови приложение (например, `Antigravity`).
2. Загрузи [assets/antigravity.png](assets/antigravity.png) (512×512) в **Rich Presence → Art Assets → Add Image(s)** под именем `antigravity`.
3. Скопируй **Application ID** и выполни `cli.mjs set-client-id <ID>`.

---

## Архитектура

```text
Antigravity
 ├── mcp_config.json ──▶ scripts/mcp-bridge.mjs  (автостарт при запуске, STOP при закрытии)
 └── hooks.json      ──▶ scripts/hook.mjs        (<30ms, не блокирует агента)
                              │
                              ▼  127.0.0.1:47829 (single-instance)
                     scripts/daemon.mjs          (debounce, watchdog, reconnect)
                              │
                              ▼  \\.\pipe\discord-ipc-0
                     scripts/rpc-client.mjs      (чистый Discord IPC, 0 deps)
```

## Лицензия

[MIT](LICENSE)

---

*Built with Google Antigravity.*
