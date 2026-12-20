import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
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
    return { language: 'ru', showFileName: true };
  }
}

export function extractProjectName(payload) {
  const candidates = [];
  if (Array.isArray(payload?.workspacePaths)) {
    candidates.push(...payload.workspacePaths);
  }
  if (payload?.cwd) candidates.push(payload.cwd);

  for (const p of candidates) {
    if (typeof p !== 'string' || !p.trim()) continue;
    const normalized = p.replace(/[\\/]+$/, '');
    const base = path.basename(normalized);
    if (base && base !== '.' && base !== '..') return base;
  }
  return 'Antigravity';
}

function pickFileName(args, showFileName) {
  if (!showFileName || !args || typeof args !== 'object') return '';
  const raw =
    args.Path ||
    args.AbsolutePath ||
    args.TargetFile ||
    args.file_path ||
    args.path ||
    args.SearchPath ||
    '';
  if (typeof raw !== 'string' || !raw.trim()) return '';
  return path.basename(raw.replace(/[\\/]+$/, ''));
}

export function describeHookEvent(payload, cfg = {}) {
  const isEn = cfg.language === 'en';
  const showFile = cfg.showFileName !== false;
  const eventName = payload?.hookEventName || '';
  const tool = payload?.toolCall || {};
  const toolName = String(tool.name || '').toLowerCase();
  const args = tool.args || {};

  if (eventName === 'SessionStart') {
    return {
      stateText: isEn ? 'Starting a new session' : 'Начал новую сессию',
      idle: false,
    };
  }

  if (eventName === 'PreInvocation') {
    const num = Number(payload?.invocationNum) || 0;
    return {
      stateText:
        num > 0
          ? isEn
            ? 'Analyzing tool output...'
            : 'Анализирует результат...'
          : isEn
            ? 'Thinking...'
            : 'Думает над задачей...',
      idle: false,
    };
  }

  if (eventName === 'Stop') {
    const reason = String(payload?.terminationReason || '');
    if (reason === 'USER_CANCELED') {
      return {
        stateText: isEn ? 'Paused • Waiting for prompt' : 'На паузе • Ждёт команду',
        idle: true,
      };
    }
    if (reason === 'ERROR') {
      return {
        stateText: isEn ? 'Stopped on error' : 'Остановился на ошибке',
        idle: true,
      };
    }
    return {
      stateText: isEn ? 'Done • Waiting for prompt' : 'Готово • Ожидает промпт',
      idle: true,
    };
  }

  if (eventName === 'PreToolUse') {
    const file = pickFileName(args, showFile);

    if (toolName === 'update_focus' && typeof args.focus === 'string' && args.focus.trim()) {
      return { stateText: args.focus.trim(), idle: false };
    }

    if (toolName === 'read_file' || toolName === 'view_file' || toolName === 'view_file_outline') {
      return {
        stateText: file
          ? isEn
            ? `Reading ${file}`
            : `Читает ${file}`
          : isEn
            ? 'Reading code'
            : 'Читает код',
        idle: false,
      };
    }

    if (
      toolName === 'edit_file' ||
      toolName === 'replace_file_content' ||
      toolName === 'multi_replace_file_content'
    ) {
      return {
        stateText: file
          ? isEn
            ? `Editing ${file}`
            : `Редактирует ${file}`
          : isEn
            ? 'Editing code'
            : 'Редактирует код',
        idle: false,
      };
    }

    if (toolName === 'write_file' || toolName === 'write_to_file') {
      return {
        stateText: file
          ? isEn
            ? `Writing ${file}`
            : `Пишет ${file}`
          : isEn
            ? 'Writing file'
            : 'Пишет файл',
        idle: false,
      };
    }

    if (toolName === 'run_command') {
      const summary = typeof args.toolSummary === 'string' ? args.toolSummary.trim() : '';
      if (summary) {
        return {
          stateText: isEn ? `Running: ${summary}` : `Выполняет: ${summary}`,
          idle: false,
        };
      }
      const cmdLine = typeof args.CommandLine === 'string' ? args.CommandLine.trim() : '';
      const firstToken = cmdLine ? cmdLine.split(/\s+/)[0] : '';
      return {
        stateText: firstToken
          ? isEn
            ? `Running ${firstToken}`
            : `Запускает ${firstToken}`
          : isEn
            ? 'Running terminal command'
            : 'Запускает команду',
        idle: false,
      };
    }

    if (toolName === 'search_web' || toolName === 'read_url_content') {
      return {
        stateText: isEn ? 'Searching the web' : 'Ищет в интернете',
        idle: false,
      };
    }

    if (
      toolName === 'grep_search' ||
      toolName === 'find_by_name' ||
      toolName === 'list_dir'
    ) {
      return {
        stateText: isEn ? 'Searching codebase' : 'Ищет по коду',
        idle: false,
      };
    }

    if (toolName === 'invoke_subagent') {
      const typeName = String(args.TypeName || '').toLowerCase();
      if (typeName === 'browser') {
        return { stateText: isEn ? 'Browsing the web' : 'Работает в браузере', idle: false };
      }
      if (typeName === 'image-generator') {
        return { stateText: isEn ? 'Generating image' : 'Генерирует картинку', idle: false };
      }
      const role = typeof args.Role === 'string' ? args.Role.trim() : '';
      return {
        stateText: role
          ? isEn
            ? `Subagent: ${role}`
            : `Субагент: ${role}`
          : isEn
            ? 'Running subagent'
            : 'Запускает субагента',
        idle: false,
      };
    }

    if (toolName === 'ask_question') {
      return {
        stateText: isEn ? 'Waiting for your answer' : 'Ждёт ответ пользователя',
        idle: true,
      };
    }

    return {
      stateText: toolName
        ? isEn
          ? `Using ${toolName}`
          : `Использует ${toolName}`
        : isEn
          ? 'Vibe-coding'
          : 'Вайбкодит',
      idle: false,
    };
  }

  return {
    stateText: isEn ? 'Vibe-coding' : 'Вайбкодит',
    idle: false,
  };
}

function sendToDaemon(message, timeoutMs = 150) {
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

function spawnDaemonDetached(message) {
  try {
    fs.mkdirSync(RUNTIME_DIR, { recursive: true });
    fs.writeFileSync(PENDING_PATH, JSON.stringify(message), 'utf8');
    const child = spawn(process.execPath, [DAEMON_SCRIPT], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
  } catch {
    // Never fail the hook.
  }
}

function hookResponseFor(eventName) {
  if (eventName === 'PreToolUse' || eventName === 'Stop') {
    return { decision: 'allow' };
  }
  return {};
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function main() {
  let payload = {};
  try {
    const raw = await readStdin();
    if (raw && raw.trim()) {
      payload = JSON.parse(raw);
    }
  } catch {
    // Fail open on malformed stdin.
  }

  const eventName = payload?.hookEventName || '';
  const cfg = loadConfig();

  // Only spawn/notify if clientId looks configured (avoids idle daemon before setup).
  const hasClientId = typeof cfg.clientId === 'string' && /^\d{17,20}$/.test(cfg.clientId.trim());
  if (hasClientId) {
    const desc = describeHookEvent(payload, cfg);
    const message = {
      hookEventName: eventName,
      project: extractProjectName(payload),
      modelName: payload?.modelName || '',
      stateText: desc.stateText,
      idle: desc.idle,
    };

    const delivered = await sendToDaemon(message, 150);
    if (!delivered) {
      spawnDaemonDetached(message);
    }
  }

  process.stdout.write(`${JSON.stringify(hookResponseFor(eventName))}\n`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  main().catch(() => {
    process.stdout.write('{}\n');
  });
}
