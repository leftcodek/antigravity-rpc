import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { DiscordRpcClient } from './rpc-client.mjs';
import { evaluatePrivacy, renderTemplate } from './opsec.mjs';
import { formatTokenCount } from './transcript.mjs';
import { PHASE_ICONS } from './languages.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PLUGIN_ROOT = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(PLUGIN_ROOT, 'config.json');
const RUNTIME_DIR = path.join(PLUGIN_ROOT, 'runtime');
const PID_PATH = path.join(RUNTIME_DIR, 'daemon.pid');
const LEADER_PATH = path.join(RUNTIME_DIR, 'rpc_leader.json');
const STATE_PATH = path.join(RUNTIME_DIR, 'state.json');
const PENDING_PATH = path.join(RUNTIME_DIR, 'pending.json');
const LOG_PATH = path.join(RUNTIME_DIR, 'daemon.log');

export const DAEMON_HOST = '127.0.0.1';
export const DAEMON_PORT = 47829;

export const DEFAULT_CONFIG = {
  clientId: '',
  language: 'ru',
  opsecMode: false,
  showWorkspace: true,
  showGitBranch: true,
  showFileName: true,
  showModel: true,
  showPrompt: true,
  showLanguageIcon: true,
  showRepoButton: false,
  ignoredWorkspaces: [],
  ignoredWorkspaceAction: 'mask',
  detailsTemplate: '{action}',
  stateTemplate: '{prompt} · {tokens}',
  manualOverride: {
    enabled: false,
    details: '',
    state: '',
  },
  customButtons: [],
  largeImageKey: 'antigravity',
  largeImageText: 'Google Antigravity',
  smallImageKey: '',
  smallImageText: '',
  idleAfterSec: 120,
  clearAfterMin: 0,
};

fs.mkdirSync(RUNTIME_DIR, { recursive: true });

function log(msg) {
  const line = `[${new Date().toISOString()}] ${msg}\n`;
  try {
    if (fs.existsSync(LOG_PATH) && fs.statSync(LOG_PATH).size > 256 * 1024) {
      fs.writeFileSync(LOG_PATH, line, 'utf8');
    } else {
      fs.appendFileSync(LOG_PATH, line, 'utf8');
    }
  } catch {
    // Ignore log errors.
  }
}

export function loadConfig() {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_CONFIG,
      ...parsed,
      manualOverride: {
        ...DEFAULT_CONFIG.manualOverride,
        ...(parsed.manualOverride || {}),
      },
    };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

function formatModelName(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const s = raw.trim();
  if (!s || s === 'auto') return '';
  return s.replace(/^models\//i, '');
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function claimLeaderLock() {
  try {
    if (fs.existsSync(LEADER_PATH)) {
      const existing = JSON.parse(fs.readFileSync(LEADER_PATH, 'utf8'));
      const ageMs = Date.now() - (existing.heartbeatAt || 0);
      if (existing.pid && existing.pid !== process.pid && isPidAlive(existing.pid) && ageMs < 45_000) {
        return false;
      }
    }
  } catch {
    // Stale or corrupt leader file; reclaim it.
  }

  writeLeaderHeartbeat();
  return true;
}

function writeLeaderHeartbeat() {
  const leader = {
    pid: process.pid,
    host: DAEMON_HOST,
    port: DAEMON_PORT,
    startedAt: leaderStartedAt,
    heartbeatAt: Date.now(),
  };
  try {
    fs.writeFileSync(LEADER_PATH, JSON.stringify(leader, null, 2), 'utf8');
  } catch {
    // Ignore write failure.
  }
}

function releaseLeaderLock() {
  try {
    if (fs.existsSync(LEADER_PATH)) {
      const cur = JSON.parse(fs.readFileSync(LEADER_PATH, 'utf8'));
      if (cur.pid === process.pid) {
        fs.unlinkSync(LEADER_PATH);
      }
    }
  } catch {
    // Ignore.
  }
}

export function buildActivityFromEvent(event, config, sessionStartSec) {
  const isEn = config.language === 'en';
  const privacy = evaluatePrivacy(event, config);
  if (privacy.hidden) {
    return null;
  }

  const action = event.idle
    ? isEn
      ? 'Idle • Waiting for prompt'
      : 'Ожидает промпт'
    : event.stateText || (isEn ? 'Vibe-coding' : 'Вайбкодит');

  const tokensStr = formatTokenCount(event.totalTokens, config.language);
  const promptOrProject = privacy.prompt || privacy.project;

  const vars = {
    project: privacy.project,
    branch: privacy.branch,
    model: formatModelName(privacy.model),
    lang: privacy.lang,
    file: privacy.file,
    action,
    prompt: promptOrProject,
    tokens: tokensStr,
  };

  let details;
  let state;

  if (config.manualOverride?.enabled) {
    details =
      (config.manualOverride.details || '').trim() ||
      renderTemplate(config.detailsTemplate || DEFAULT_CONFIG.detailsTemplate, vars);
    state =
      (config.manualOverride.state || '').trim() ||
      renderTemplate(config.stateTemplate || DEFAULT_CONFIG.stateTemplate, vars);
  } else {
    details = renderTemplate(config.detailsTemplate || DEFAULT_CONFIG.detailsTemplate, vars);
    state = renderTemplate(config.stateTemplate || DEFAULT_CONFIG.stateTemplate, vars);
  }

  if (!details) details = privacy.project || 'Antigravity';
  if (!state) state = action;

  const assets = {};
  if (config.largeImageKey) {
    assets.large_image = config.largeImageKey;
    assets.large_text = config.largeImageText || 'Google Antigravity';
  }

  if (config.smallImageKey) {
    assets.small_image = config.smallImageKey;
    if (config.smallImageText) assets.small_text = config.smallImageText;
  } else if (config.showLanguageIcon !== false) {
    if (event.idle) {
      assets.small_image = PHASE_ICONS.idle.icon;
      assets.small_text = isEn ? PHASE_ICONS.idle.en : PHASE_ICONS.idle.ru;
    } else if (event.badge?.icon && !privacy.masked) {
      assets.small_image = event.badge.icon;
      assets.small_text = event.badge.text || privacy.lang || 'Antigravity';
    } else if (privacy.langIcon && privacy.lang) {
      assets.small_image = privacy.langIcon;
      assets.small_text = privacy.lang;
    }
  }

  const buttons = [];
  if (privacy.repoUrl) {
    buttons.push({
      label: isEn ? 'View Repository' : 'Открыть репозиторий',
      url: privacy.repoUrl,
    });
  }
  if (Array.isArray(config.customButtons)) {
    for (const b of config.customButtons) {
      if (buttons.length >= 2) break;
      if (b?.label && b?.url && /^https?:\/\/.+/i.test(String(b.url).trim())) {
        buttons.push({ label: String(b.label).trim(), url: String(b.url).trim() });
      }
    }
  }

  return {
    details,
    state,
    timestamps: { start: sessionStartSec },
    assets: Object.keys(assets).length > 0 ? assets : undefined,
    buttons: buttons.length > 0 ? buttons : undefined,
  };
}

const leaderStartedAt = Date.now();
let config = loadConfig();
let rpc = null;
let connectInFlight = null;
let server = null;
let currentEvent = null;
let currentProject = null;
let sessionStartSec = Math.floor(Date.now() / 1000);
let lastEventAt = Date.now();
let lastActivitySentAt = 0;
let flushTimer = null;
let reconnectTimer = null;
let lastActivityPayload = null;
let isShuttingDown = false;

function writeRuntimeState() {
  const snapshot = {
    pid: process.pid,
    updatedAt: new Date().toISOString(),
    clientIdConfigured: Boolean(config.clientId && /^\d{17,20}$/.test(config.clientId.trim())),
    discordConnected: Boolean(rpc?.ready),
    discordUser: rpc?.user?.username || null,
    lastError: rpc?.lastError || null,
    project: currentProject,
    gitBranch: currentEvent?.gitBranch || '',
    repoUrl: currentEvent?.repoUrl || '',
    language: currentEvent?.language || null,
    badge: currentEvent?.badge || null,
    phase: currentEvent?.phase || '',
    totalTokens: currentEvent?.totalTokens || 0,
    promptSnippet: currentEvent?.promptSnippet || '',
    opsecMode: Boolean(config.opsecMode),
    sessionStartSec,
    lastEventAt,
    activity: lastActivityPayload,
  };
  try {
    fs.writeFileSync(STATE_PATH, JSON.stringify(snapshot, null, 2), 'utf8');
  } catch {
    // Ignore state write failures.
  }
}

async function ensureRpcConnected() {
  if (connectInFlight) return connectInFlight;
  connectInFlight = _ensureRpcConnectedImpl();
  try {
    return await connectInFlight;
  } finally {
    connectInFlight = null;
  }
}

async function _ensureRpcConnectedImpl() {
  config = loadConfig();
  const id = (config.clientId || '').trim();
  if (!id || !/^\d{17,20}$/.test(id)) {
    if (rpc) {
      rpc.disconnect();
      rpc = null;
    }
    writeRuntimeState();
    return false;
  }

  if (rpc && rpc.clientId !== id) {
    log('clientId changed in config.json; reconnecting Discord IPC');
    rpc.disconnect();
    rpc = null;
  }

  if (rpc?.ready) return true;

  const client = new DiscordRpcClient(id, log);
  client.onDisconnect = () => {
    if (rpc === client) {
      writeRuntimeState();
      scheduleReconnect();
    }
  };

  try {
    await client.connect(4000);
    rpc = client;
    writeRuntimeState();
    return true;
  } catch (err) {
    client.disconnect();
    if (!rpc) rpc = client;
    log(`Discord connect failed: ${err.message}`);
    writeRuntimeState();
    scheduleReconnect();
    return false;
  }
}

function scheduleReconnect() {
  if (isShuttingDown || reconnectTimer) return;
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    const ok = await ensureRpcConnected();
    if (ok && currentEvent) {
      scheduleFlush(true);
    }
  }, 5000);
}

async function flushActivity() {
  flushTimer = null;
  if (isShuttingDown || !currentEvent) return;

  const ok = await ensureRpcConnected();
  const activity = buildActivityFromEvent(currentEvent, config, sessionStartSec);
  lastActivityPayload = activity;

  if (!ok) {
    writeRuntimeState();
    return;
  }

  try {
    if (activity === null) {
      await rpc.clearActivity(process.pid);
    } else {
      await rpc.setActivity(activity, process.pid);
    }
    lastActivitySentAt = Date.now();
    writeRuntimeState();
  } catch (err) {
    log(`setActivity failed: ${err.message}`);
    writeRuntimeState();
    scheduleReconnect();
  }
}

function scheduleFlush(immediate = false) {
  if (flushTimer) clearTimeout(flushTimer);
  const elapsed = Date.now() - lastActivitySentAt;
  const delay = immediate || elapsed >= 900 ? 0 : 900 - elapsed;
  flushTimer = setTimeout(() => {
    flushActivity().catch((err) => log(`flushActivity error: ${err.message}`));
  }, delay);
}

function applyEvent(event) {
  if (!event || typeof event !== 'object') return;
  const now = Date.now();

  if (event.cmd === 'STOP') {
    log('Received STOP command');
    shutdown(0);
    return;
  }

  if (event.cmd === 'RELOAD') {
    log('Received RELOAD command');
    config = loadConfig();
    if (!currentEvent) {
      currentEvent = {
        project: currentProject || 'Antigravity',
        workspacePath: '',
        modelName: '',
        stateText: config.language === 'en' ? 'Idle • Waiting for prompt' : 'Ожидает промпт',
        idle: true,
      };
    }
    scheduleFlush(true);
    return;
  }

  const nextProject = event.project || currentProject || 'Antigravity';
  const inactiveTooLong = now - lastEventAt > 30 * 60 * 1000;
  if (nextProject !== currentProject || inactiveTooLong) {
    currentProject = nextProject;
    sessionStartSec = Math.floor(now / 1000);
  }

  currentEvent = {
    workspacePath: event.workspacePath || currentEvent?.workspacePath || '',
    project: currentProject,
    modelName: event.modelName || currentEvent?.modelName || '',
    stateText: event.stateText || currentEvent?.stateText || '',
    fileName: event.fileName ?? currentEvent?.fileName ?? '',
    language: event.language || currentEvent?.language || null,
    phase: event.phase || currentEvent?.phase || '',
    badge: event.badge !== undefined ? event.badge : currentEvent?.badge || null,
    gitBranch: event.gitBranch !== undefined ? event.gitBranch : currentEvent?.gitBranch || '',
    repoUrl: event.repoUrl !== undefined ? event.repoUrl : currentEvent?.repoUrl || '',
    promptSnippet: event.promptSnippet || currentEvent?.promptSnippet || '',
    totalTokens:
      typeof event.totalTokens === 'number' && event.totalTokens > 0
        ? event.totalTokens
        : currentEvent?.totalTokens || 0,
    idle: Boolean(event.idle),
    hookEventName: event.hookEventName || '',
  };
  lastEventAt = now;
  scheduleFlush(event.cmd === 'TEST');
}

function checkPendingFile() {
  try {
    if (!fs.existsSync(PENDING_PATH)) return;
    const raw = fs.readFileSync(PENDING_PATH, 'utf8');
    fs.unlinkSync(PENDING_PATH);
    const parsed = JSON.parse(raw);
    applyEvent(parsed);
  } catch {
    // Ignore malformed pending file.
  }
}

function isAntigravityRunning() {
  return new Promise((resolve) => {
    if (process.platform !== 'win32') {
      resolve(true);
      return;
    }
    execFile(
      'tasklist',
      ['/FI', 'IMAGENAME eq Antigravity.exe', '/NH'],
      { windowsHide: true, timeout: 3000 },
      (err, stdout) => {
        if (err) {
          resolve(true);
          return;
        }
        resolve(/Antigravity\.exe/i.test(stdout || ''));
      },
    );
  });
}

async function shutdown(code = 0) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  if (flushTimer) clearTimeout(flushTimer);
  if (reconnectTimer) clearTimeout(reconnectTimer);

  try {
    if (rpc?.ready) {
      await rpc.clearActivity(process.pid);
    }
    rpc?.disconnect();
  } catch {
    // Ignore cleanup errors.
  }

  try {
    if (server) server.close();
  } catch {
    // Ignore.
  }

  try {
    if (fs.existsSync(PID_PATH)) fs.unlinkSync(PID_PATH);
  } catch {
    // Ignore.
  }
  releaseLeaderLock();

  writeRuntimeState();
  process.exit(code);
}

function startServer() {
  if (!claimLeaderLock()) {
    process.exit(0);
  }

  server = net.createServer((socket) => {
    let data = '';
    socket.on('data', (chunk) => {
      data += chunk.toString('utf8');
      if (data.length > 64 * 1024) socket.destroy();
    });
    socket.on('end', () => {
      try {
        const msg = JSON.parse(data);
        applyEvent(msg);
      } catch {
        // Ignore invalid payload.
      }
    });
    socket.on('error', () => {});
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      releaseLeaderLock();
      process.exit(0);
    }
    log(`IPC server error: ${err.message}`);
    releaseLeaderLock();
    process.exit(1);
  });

  server.listen({ host: DAEMON_HOST, port: DAEMON_PORT, exclusive: true }, () => {
    fs.writeFileSync(PID_PATH, String(process.pid), 'utf8');
    writeLeaderHeartbeat();
    log(`Leader daemon started (pid=${process.pid}) on ${DAEMON_HOST}:${DAEMON_PORT}`);
    writeRuntimeState();
    checkPendingFile();
  });

  // Leader heartbeat every 10s
  setInterval(() => {
    if (!isShuttingDown) writeLeaderHeartbeat();
  }, 10_000).unref();

  // Watchdog: idle transition, optional auto-clear timeout, and Antigravity exit check.
  setInterval(async () => {
    if (isShuttingDown) return;
    config = loadConfig();
    const now = Date.now();
    const idleMs = Math.max(15, Number(config.idleAfterSec) || 120) * 1000;

    if (currentEvent && !currentEvent.idle && now - lastEventAt >= idleMs) {
      currentEvent = { ...currentEvent, idle: true };
      scheduleFlush(true);
    }

    const clearAfterMin = Number(config.clearAfterMin);
    if (Number.isFinite(clearAfterMin) && clearAfterMin > 0 && now - lastEventAt >= clearAfterMin * 60 * 1000) {
      log('Inactivity timeout reached; clearing presence and exiting');
      await shutdown(0);
      return;
    }

    const agyAlive = await isAntigravityRunning();
    if (!agyAlive && now - lastEventAt > 60 * 1000) {
      log('Antigravity.exe no longer running; clearing presence and exiting');
      await shutdown(0);
    }
  }, 30 * 1000).unref();

  process.on('SIGINT', () => shutdown(0));
  process.on('SIGTERM', () => shutdown(0));
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  startServer();
}
