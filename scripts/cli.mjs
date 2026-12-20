import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DiscordRpcClient } from './rpc-client.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(PLUGIN_ROOT, 'config.json');
const RUNTIME_DIR = path.join(PLUGIN_ROOT, 'runtime');
const STATE_PATH = path.join(RUNTIME_DIR, 'state.json');
const LEADER_PATH = path.join(RUNTIME_DIR, 'rpc_leader.json');
const PID_PATH = path.join(RUNTIME_DIR, 'daemon.pid');
const PENDING_PATH = path.join(RUNTIME_DIR, 'pending.json');
const DAEMON_SCRIPT = path.join(__dirname, 'daemon.mjs');
const DAEMON_HOST = '127.0.0.1';
const DAEMON_PORT = 47829;

function loadConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  } catch {
    return {};
  }
}

function saveConfig(cfg) {
  fs.writeFileSync(CONFIG_PATH, `${JSON.stringify(cfg, null, 2)}\n`, 'utf8');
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

function startDaemon(initialEvent) {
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
}

async function cmdStatus() {
  const cfg = loadConfig();
  let state = null;
  try {
    state = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
  } catch {
    state = null;
  }

  let daemonAlive = false;
  if (fs.existsSync(PID_PATH)) {
    const pid = Number(fs.readFileSync(PID_PATH, 'utf8').trim());
    if (pid > 0) {
      try {
        process.kill(pid, 0);
        daemonAlive = true;
      } catch {
        daemonAlive = false;
      }
    }
  }

  let leader = null;
  try {
    leader = JSON.parse(fs.readFileSync(LEADER_PATH, 'utf8'));
  } catch {
    leader = null;
  }

  console.log(
    JSON.stringify(
      {
        pluginRoot: PLUGIN_ROOT,
        clientIdConfigured: Boolean(cfg.clientId && /^\d{17,20}$/.test(String(cfg.clientId).trim())),
        language: cfg.language || 'ru',
        opsecMode: Boolean(cfg.opsecMode),
        showWorkspace: cfg.showWorkspace !== false,
        showGitBranch: cfg.showGitBranch !== false,
        showFileName: cfg.showFileName !== false,
        showModel: cfg.showModel !== false,
        showLanguageIcon: cfg.showLanguageIcon !== false,
        showRepoButton: Boolean(cfg.showRepoButton),
        largeImageKey: cfg.largeImageKey || 'antigravity',
        daemonAlive,
        leader,
        runtimeState: state,
      },
      null,
      2,
    ),
  );
}

async function cmdSetClientId(id) {
  const cleaned = String(id || '').trim();
  if (!/^\d{17,20}$/.test(cleaned)) {
    console.error('Invalid Discord Application ID: expected 17-20 digits.');
    process.exit(1);
  }
  const cfg = loadConfig();
  cfg.clientId = cleaned;
  saveConfig(cfg);
  console.log(`Saved clientId=${cleaned} to ${CONFIG_PATH}`);

  const reloaded = await sendToDaemon({ cmd: 'RELOAD' });
  if (!reloaded) {
    startDaemon({
      cmd: 'TEST',
      project: path.basename(process.cwd()),
      stateText: cfg.language === 'en' ? 'Connected to Discord RPC' : 'Подключён к Discord RPC',
      idle: false,
    });
    console.log('Started background Discord RPC daemon.');
  } else {
    console.log('Reloaded running Discord RPC daemon.');
  }
}

async function cmdConfig(key, value) {
  const allowed = new Set([
    'language',
    'opsecMode',
    'showWorkspace',
    'showGitBranch',
    'showFileName',
    'showModel',
    'showPrompt',
    'showLanguageIcon',
    'showRepoButton',
    'ignoredWorkspaceAction',
    'detailsTemplate',
    'stateTemplate',
    'largeImageKey',
    'largeImageText',
    'smallImageKey',
    'smallImageText',
    'idleAfterSec',
    'clearAfterMin',
  ]);
  if (!allowed.has(key)) {
    console.error(`Unknown config key "${key}". Allowed: ${[...allowed].join(', ')}`);
    process.exit(1);
  }
  const cfg = loadConfig();
  if (value === 'true') cfg[key] = true;
  else if (value === 'false') cfg[key] = false;
  else if (/^\d+$/.test(value) && (key === 'idleAfterSec' || key === 'clearAfterMin')) {
    cfg[key] = Number(value);
  } else {
    cfg[key] = value;
  }
  saveConfig(cfg);
  await sendToDaemon({ cmd: 'RELOAD' });
  console.log(`Updated ${key}=${JSON.stringify(cfg[key])}`);
}

async function cmdTest() {
  const cfg = loadConfig();
  const id = String(cfg.clientId || '').trim();
  if (!/^\d{17,20}$/.test(id)) {
    console.error('clientId is not configured in config.json. Run: node scripts/cli.mjs set-client-id <APPLICATION_ID>');
    process.exit(1);
  }

  const client = new DiscordRpcClient(id, (m) => console.log(`[rpc] ${m}`));
  try {
    await client.connect(5000);
    await client.setActivity({
      details: cfg.language === 'en' ? 'Workspace: Antigravity' : 'Проект: Antigravity',
      state: cfg.language === 'en' ? 'Testing Discord RPC' : 'Тест Discord RPC',
      timestamps: { start: Math.floor(Date.now() / 1000) },
      assets: {
        large_image: cfg.largeImageKey || 'antigravity',
        large_text: cfg.largeImageText || 'Google Antigravity',
      },
    });
    console.log(`SUCCESS: Presence accepted by Discord for user "${client.user?.username ?? 'unknown'}".`);
    client.disconnect();
  } catch (err) {
    console.error(`FAILED: ${err.message}`);
    client.disconnect();
    process.exit(1);
  }
}

async function cmdStop() {
  const sent = await sendToDaemon({ cmd: 'STOP' });
  if (sent) {
    console.log('Sent STOP command to Discord RPC daemon.');
  } else {
    console.log('Discord RPC daemon is not running.');
  }
}

const [, , subcmd, arg1, arg2] = process.argv;

switch (subcmd) {
  case 'status':
    await cmdStatus();
    break;
  case 'set-client-id':
    await cmdSetClientId(arg1);
    break;
  case 'config':
    await cmdConfig(arg1, arg2);
    break;
  case 'test':
    await cmdTest();
    break;
  case 'stop':
    await cmdStop();
    break;
  default:
    console.log(
      'Usage:\n' +
        '  node scripts/cli.mjs status\n' +
        '  node scripts/cli.mjs set-client-id <DISCORD_APPLICATION_ID>\n' +
        '  node scripts/cli.mjs config <key> <value>\n' +
        '  node scripts/cli.mjs test\n' +
        '  node scripts/cli.mjs stop',
    );
}
