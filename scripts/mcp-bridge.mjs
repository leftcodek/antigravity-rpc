import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DiscordRpcClient } from './rpc-client.mjs';
import { DEFAULT_CONFIG, loadConfig } from './daemon.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(PLUGIN_ROOT, 'config.json');
const RUNTIME_DIR = path.join(PLUGIN_ROOT, 'runtime');
const STATE_PATH = path.join(RUNTIME_DIR, 'state.json');
const LEADER_PATH = path.join(RUNTIME_DIR, 'rpc_leader.json');
const PENDING_PATH = path.join(RUNTIME_DIR, 'pending.json');
const UI_HTML_PATH = path.join(__dirname, 'ui-app.html');
const ICON_PNG_PATH = path.join(PLUGIN_ROOT, 'assets', 'antigravity.png');
const DAEMON_SCRIPT = path.join(__dirname, 'daemon.mjs');
const DAEMON_HOST = '127.0.0.1';
const DAEMON_PORT = 47829;

const APP_URI = 'ui://discord-rpc/app.html';
const APP_MIME = 'text/html;profile=mcp-app';
const RESOURCE_META = {
  ui: {
    prefersBorder: false,
    csp: {
      resourceDomains: ['https://cdn.jsdelivr.net', 'https://img.icons8.com'],
    },
  },
};

function sendToDaemon(message, timeoutMs = 400) {
  return new Promise((resolve) => {
    const sock = net.createConnection({ host: DAEMON_HOST, port: DAEMON_PORT });
    const timer = setTimeout(() => {
      sock.destroy();
      resolve(false);
    }, timeoutMs);
    sock.once('connect', () => {
      clearTimeout(timer);
      sock.end(JSON.stringify(message), 'utf8', () => resolve(true));
    });
    sock.once('error', () => {
      clearTimeout(timer);
      sock.destroy();
      resolve(false);
    });
  });
}

function spawnDaemonDetached(initialEvent) {
  try {
    fs.mkdirSync(RUNTIME_DIR, { recursive: true });
    if (initialEvent) {
      fs.writeFileSync(PENDING_PATH, JSON.stringify(initialEvent), 'utf8');
    }
    const child = spawn(process.execPath, [DAEMON_SCRIPT], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
  } catch {
    // Ignore spawn errors.
  }
}

function readJsonSafe(p) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return null;
  }
}

function getSnapshot() {
  return {
    config: loadConfig(),
    runtime: readJsonSafe(STATE_PATH),
    leader: readJsonSafe(LEADER_PATH),
  };
}

function loadAppHtml() {
  let html = fs.readFileSync(UI_HTML_PATH, 'utf8');
  let iconDataUri = '';
  try {
    const png = fs.readFileSync(ICON_PNG_PATH);
    iconDataUri = `data:image/png;base64,${png.toString('base64')}`;
  } catch {
    iconDataUri = '';
  }
  return html.replace('__ANTIGRAVITY_ICON_DATA_URI__', iconDataUri);
}

async function wakeDaemon() {
  const cfg = loadConfig();
  const hasClientId = typeof cfg.clientId === 'string' && /^\d{17,20}$/.test(cfg.clientId.trim());
  if (!hasClientId) return;

  const isEn = cfg.language === 'en';
  const event = {
    hookEventName: 'AppStart',
    project: 'Antigravity',
    stateText: isEn ? 'Idle • Waiting for prompt' : 'Ожидает промпт',
    idle: true,
  };

  const sent = await sendToDaemon(event, 400);
  if (!sent) {
    spawnDaemonDetached(event);
  }
}

function writeJsonRpc(obj) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
}

const TOOLS = [
  {
    name: 'open_discord_rpc',
    title: 'Discord RPC',
    description:
      'Open the interactive Discord RPC control panel (live preview, OPSEC privacy mode, templates, manual override, buttons, and Application ID).',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    _meta: {
      ui: { resourceUri: APP_URI },
      'com.google.antigravity/ui': {
        entrypoints: [
          { type: 'aux_pane', title: 'Discord RPC', hideFloatingComposer: true },
          { type: 'global', title: 'Discord RPC' },
        ],
      },
    },
  },
  {
    name: 'rpc_get_state',
    title: 'Get Discord RPC state',
    description: 'Returns current config, daemon runtime state, and leader lock info.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'rpc_save_config',
    title: 'Save Discord RPC config',
    description: 'Updates config.json and reloads the Discord RPC daemon.',
    inputSchema: {
      type: 'object',
      properties: { config: { type: 'object' } },
      required: ['config'],
    },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'rpc_test_presence',
    title: 'Test Discord IPC connection',
    description: 'Runs a live handshake and SET_ACTIVITY test against Discord IPC.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    _meta: { ui: { visibility: ['app'] } },
  },
  {
    name: 'rpc_control_daemon',
    title: 'Control Discord RPC daemon',
    description: 'Start, reload, or stop the background Discord RPC daemon.',
    inputSchema: {
      type: 'object',
      properties: { action: { type: 'string', enum: ['start', 'reload', 'stop'] } },
      required: ['action'],
    },
    _meta: { ui: { visibility: ['app'] } },
  },
];

async function handleToolCall(name, args) {
  if (name === 'open_discord_rpc' || name === 'rpc_get_state') {
    const snap = getSnapshot();
    const summary = snap.runtime?.discordConnected
      ? `Discord RPC connected as ${snap.runtime.discordUser || 'Discord'} (project: ${snap.runtime.project || 'Antigravity'}).`
      : 'Discord RPC panel opened (daemon not currently connected).';
    return {
      content: [{ type: 'text', text: summary }],
      structuredContent: snap,
    };
  }

  if (name === 'rpc_save_config') {
    const incoming = args?.config || {};
    const merged = {
      ...DEFAULT_CONFIG,
      ...loadConfig(),
      ...incoming,
      manualOverride: {
        ...DEFAULT_CONFIG.manualOverride,
        ...(incoming.manualOverride || {}),
      },
    };
    fs.writeFileSync(CONFIG_PATH, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
    const delivered = await sendToDaemon({ cmd: 'RELOAD' }, 400);
    if (!delivered) {
      await wakeDaemon();
    }
    await new Promise((r) => setTimeout(r, 300));
    const snap = getSnapshot();
    return {
      content: [{ type: 'text', text: 'Discord RPC config saved and applied.' }],
      structuredContent: snap,
    };
  }

  if (name === 'rpc_test_presence') {
    const cfg = loadConfig();
    const id = String(cfg.clientId || '').trim();
    if (!/^\d{17,20}$/.test(id)) {
      return {
        content: [{ type: 'text', text: 'Invalid or empty clientId.' }],
        structuredContent: { ok: false, error: 'clientId must be 17-20 digits' },
      };
    }
    const client = new DiscordRpcClient(id);
    try {
      await client.connect(4000);
      await client.setActivity({
        details: cfg.language === 'en' ? 'Workspace: Antigravity' : 'Проект: Antigravity',
        state: cfg.language === 'en' ? 'Discord RPC Test OK' : 'Тест Discord RPC OK',
        timestamps: { start: Math.floor(Date.now() / 1000) },
        assets: {
          large_image: cfg.largeImageKey || 'antigravity',
          large_text: cfg.largeImageText || 'Google Antigravity',
        },
      });
      const user = client.user?.username || 'unknown';
      client.disconnect();
      return {
        content: [{ type: 'text', text: `Discord RPC test succeeded for ${user}.` }],
        structuredContent: { ok: true, user },
      };
    } catch (err) {
      client.disconnect();
      return {
        content: [{ type: 'text', text: `Discord RPC test failed: ${err.message}` }],
        structuredContent: { ok: false, error: err.message },
      };
    }
  }

  if (name === 'rpc_control_daemon') {
    const action = args?.action;
    if (action === 'stop') {
      await sendToDaemon({ cmd: 'STOP' }, 400);
      await new Promise((r) => setTimeout(r, 300));
    } else if (action === 'reload' || action === 'start') {
      const sent = await sendToDaemon({ cmd: 'RELOAD' }, 400);
      if (!sent) await wakeDaemon();
      await new Promise((r) => setTimeout(r, 400));
    }
    const snap = getSnapshot();
    return {
      content: [{ type: 'text', text: `Daemon action "${action}" completed.` }],
      structuredContent: snap,
    };
  }

  throw new Error(`Unknown tool: ${name}`);
}

async function handleRequest(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;

  // Notifications have no id and expect no response.
  if (id === undefined || id === null) return;

  try {
    if (method === 'initialize') {
      const protocolVersion =
        typeof params?.protocolVersion === 'string' ? params.protocolVersion : '2024-11-05';
      writeJsonRpc({
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion,
          capabilities: { tools: {}, resources: {} },
          serverInfo: { name: 'discord-rpc-autostart', version: '2.0.0' },
        },
      });
      return;
    }

    if (method === 'ping') {
      writeJsonRpc({ jsonrpc: '2.0', id, result: {} });
      return;
    }

    if (method === 'tools/list') {
      writeJsonRpc({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
      return;
    }

    if (method === 'resources/list') {
      writeJsonRpc({
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            {
              uri: APP_URI,
              name: 'Discord RPC Control Panel',
              description: 'Interactive Discord Rich Presence dashboard with live preview and OPSEC controls.',
              mimeType: APP_MIME,
              _meta: RESOURCE_META,
            },
          ],
        },
      });
      return;
    }

    if (method === 'resources/read') {
      if (params?.uri !== APP_URI) {
        writeJsonRpc({
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: `Unknown resource URI: ${params?.uri}` },
        });
        return;
      }
      writeJsonRpc({
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri: APP_URI,
              mimeType: APP_MIME,
              text: loadAppHtml(),
              _meta: RESOURCE_META,
            },
          ],
        },
      });
      return;
    }

    if (method === 'tools/call') {
      const result = await handleToolCall(params?.name, params?.arguments);
      writeJsonRpc({ jsonrpc: '2.0', id, result });
      return;
    }

    writeJsonRpc({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  } catch (err) {
    writeJsonRpc({
      jsonrpc: '2.0',
      id,
      error: { code: -32000, message: err?.message || 'Internal error' },
    });
  }
}

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  await sendToDaemon({ cmd: 'STOP' }, 400);
  process.exit(0);
}

wakeDaemon().catch(() => {});

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    handleRequest(JSON.parse(trimmed));
  } catch {
    // Ignore malformed lines.
  }
});

rl.on('close', () => {
  shutdown();
});
process.on('SIGINT', () => shutdown());
process.on('SIGTERM', () => shutdown());
