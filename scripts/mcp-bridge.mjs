import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import readline from 'node:readline';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(PLUGIN_ROOT, 'config.json');
const RUNTIME_DIR = path.join(PLUGIN_ROOT, 'runtime');
const PENDING_PATH = path.join(RUNTIME_DIR, 'pending.json');
const DAEMON_SCRIPT = path.join(__dirname, 'daemon.mjs');
const DAEMON_HOST = '127.0.0.1';
const DAEMON_PORT = 47829;

function loadConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  } catch {
    return { clientId: '', language: 'ru' };
  }
}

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

function handleRequest(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;

  // Notifications have no id and expect no response.
  if (id === undefined || id === null) return;

  if (method === 'initialize') {
    const protocolVersion =
      typeof params?.protocolVersion === 'string' ? params.protocolVersion : '2024-11-05';
    writeJsonRpc({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion,
        capabilities: { tools: {} },
        serverInfo: { name: 'discord-rpc-autostart', version: '1.0.0' },
      },
    });
    return;
  }

  if (method === 'ping') {
    writeJsonRpc({ jsonrpc: '2.0', id, result: {} });
    return;
  }

  if (method === 'tools/list') {
    writeJsonRpc({ jsonrpc: '2.0', id, result: { tools: [] } });
    return;
  }

  writeJsonRpc({
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  });
}

let shuttingDown = false;
async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  await sendToDaemon({ cmd: 'STOP' }, 400);
  process.exit(0);
}

// Start/wake the Discord RPC daemon immediately when Antigravity loads the plugin.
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
