import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  PHASE_ICONS,
  detectLanguageFromFile,
  detectLanguageFromWorkspace,
  detectGitContext,
} from './languages.mjs';
import { readTranscriptInfo } from './transcript.mjs';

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

export function extractWorkspacePath(payload) {
  if (Array.isArray(payload?.workspacePaths)) {
    for (const p of payload.workspacePaths) {
      if (typeof p === 'string' && p.trim()) return p.replace(/[\\/]+$/, '');
    }
  }
  if (typeof payload?.cwd === 'string' && payload.cwd.trim()) {
    return payload.cwd.replace(/[\\/]+$/, '');
  }
  return '';
}

export function extractProjectName(payload) {
  const ws = extractWorkspacePath(payload);
  if (!ws) return 'Antigravity';
  const base = path.basename(ws);
  return base && base !== '.' && base !== '..' ? base : 'Antigravity';
}

function pickFilePath(args) {
  if (!args || typeof args !== 'object') return '';
  const raw =
    args.Path ||
    args.AbsolutePath ||
    args.TargetFile ||
    args.file_path ||
    args.path ||
    args.SearchPath ||
    '';
  return typeof raw === 'string' ? raw.trim() : '';
}

function describeReverseMcpTool(toolName, isEn) {
  if (/ghidra/i.test(toolName)) {
    return isEn ? 'Reversing in Ghidra' : 'Реверсит в Ghidra';
  }
  if (/ida[_-]?pro|^mcp_ida|ida_/i.test(toolName)) {
    return isEn ? 'Reversing in IDA Pro' : 'Реверсит в IDA Pro';
  }
  if (/lynx/i.test(toolName)) {
    return isEn ? 'Memory analysis (Lynx)' : 'Анализ памяти (Lynx)';
  }
  if (/robloxstudio|roblox/i.test(toolName)) {
    return isEn ? 'Working in Roblox Studio' : 'Работает в Roblox Studio';
  }
  if (/^mcp_/i.test(toolName)) {
    const server = toolName.replace(/^mcp_/i, '').split('_')[0];
    return isEn ? `MCP: ${server}` : `MCP: ${server}`;
  }
  return '';
}

export function describeHookEvent(payload, cfg = {}) {
  const isEn = cfg.language === 'en';
  const showFile = !cfg.opsecMode && cfg.showFileName !== false;
  const eventName = payload?.hookEventName || '';
  const tool = payload?.toolCall || {};
  const toolName = String(tool.name || '').toLowerCase();
  const args = tool.args || {};
  const filePath = pickFilePath(args);
  const file = showFile && filePath ? path.basename(filePath.replace(/[\\/]+$/, '')) : '';

  if (eventName === 'SessionStart') {
    return {
      stateText: isEn ? 'Starting a new session' : 'Начал новую сессию',
      idle: false,
      phase: 'thinking',
      filePath,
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
      phase: 'thinking',
      filePath,
    };
  }

  if (eventName === 'PostInvocation') {
    return {
      stateText: isEn ? 'Reviewing next step...' : 'Планирует следующий шаг...',
      idle: false,
      phase: 'thinking',
      filePath,
    };
  }

  if (eventName === 'PostToolUse') {
    const mcpLabel = describeReverseMcpTool(toolName, isEn);
    if (mcpLabel) {
      return { stateText: mcpLabel, idle: false, phase: 'reverse', filePath };
    }
    if (payload?.error) {
      return {
        stateText: isEn ? 'Handling tool error...' : 'Разбирает ошибку...',
        idle: false,
        phase: 'error',
        filePath,
      };
    }
    return {
      stateText: isEn ? 'Processing tool result...' : 'Обрабатывает результат...',
      idle: false,
      phase: 'thinking',
      filePath,
    };
  }

  if (eventName === 'Stop') {
    const reason = String(payload?.terminationReason || '');
    if (reason === 'USER_CANCELED') {
      return {
        stateText: isEn ? 'Paused • Waiting for prompt' : 'На паузе • Ждёт команду',
        idle: true,
        phase: 'idle',
        filePath,
      };
    }
    if (reason === 'ERROR') {
      return {
        stateText: isEn ? 'Stopped on error' : 'Остановился на ошибке',
        idle: true,
        phase: 'error',
        filePath,
      };
    }
    return {
      stateText: isEn ? 'Done • Waiting for prompt' : 'Готово • Ожидает промпт',
      idle: true,
      phase: 'idle',
      filePath,
    };
  }

  if (eventName === 'PreToolUse') {
    const mcpLabel = describeReverseMcpTool(toolName, isEn);
    if (mcpLabel) {
      return { stateText: mcpLabel, idle: false, phase: 'reverse', filePath };
    }

    if (toolName === 'update_focus' && typeof args.focus === 'string' && args.focus.trim()) {
      return { stateText: args.focus.trim(), idle: false, phase: 'thinking', filePath };
    }

    if (toolName === 'read_file' || toolName === 'view_file' || toolName === 'view_file_outline') {
      return {
        stateText: file
          ? isEn
            ? `Reading ${file}`
            : `Чтение ${file}`
          : isEn
            ? 'Reading project'
            : 'Чтение проекта',
        idle: false,
        phase: 'file',
        filePath,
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
            : `Правка ${file}`
          : isEn
            ? 'Editing code'
            : 'Правка кода',
        idle: false,
        phase: 'file',
        filePath,
      };
    }

    if (toolName === 'write_file' || toolName === 'write_to_file') {
      return {
        stateText: file
          ? isEn
            ? `Writing ${file}`
            : `Запись ${file}`
          : isEn
            ? 'Writing file'
            : 'Запись файла',
        idle: false,
        phase: 'file',
        filePath,
      };
    }

    if (toolName === 'run_command') {
      const summary = typeof args.toolSummary === 'string' ? args.toolSummary.trim() : '';
      if (summary) {
        return {
          stateText: isEn ? `Terminal: ${summary}` : `Терминал: ${summary}`,
          idle: false,
          phase: 'terminal',
          filePath,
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
            : 'Команда в терминале',
        idle: false,
        phase: 'terminal',
        filePath,
      };
    }

    if (toolName === 'search_web' || toolName === 'read_url_content') {
      return {
        stateText: isEn ? 'Searching the web' : 'Веб-поиск',
        idle: false,
        phase: 'web',
        filePath,
      };
    }

    if (toolName === 'grep_search' || toolName === 'find_by_name' || toolName === 'list_dir') {
      return {
        stateText: isEn ? 'Searching codebase' : 'Ищет по проекту',
        idle: false,
        phase: 'search',
        filePath,
      };
    }

    if (toolName === 'invoke_subagent') {
      const typeName = String(args.TypeName || '').toLowerCase();
      if (typeName === 'browser') {
        return {
          stateText: isEn ? 'Browsing the web' : 'Работает в браузере',
          idle: false,
          phase: 'browser',
          filePath,
        };
      }
      if (typeName === 'image-generator') {
        return {
          stateText: isEn ? 'Generating image' : 'Генерирует картинку',
          idle: false,
          phase: 'subagent',
          filePath,
        };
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
        phase: 'subagent',
        filePath,
      };
    }

    if (toolName === 'ask_question') {
      return {
        stateText: isEn ? 'Waiting for your answer' : 'Ждёт ответ пользователя',
        idle: true,
        phase: 'idle',
        filePath,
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
      phase: 'code',
      filePath,
    };
  }

  return {
    stateText: isEn ? 'Vibe-coding' : 'Вайбкодит',
    idle: false,
    phase: 'code',
    filePath,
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

  const hasClientId = typeof cfg.clientId === 'string' && /^\d{17,20}$/.test(cfg.clientId.trim());
  if (hasClientId) {
    const workspacePath = extractWorkspacePath(payload);
    const desc = describeHookEvent(payload, cfg);
    const isEn = cfg.language === 'en';
    const fileLang = detectLanguageFromFile(desc.filePath);
    const lang = fileLang || detectLanguageFromWorkspace(workspacePath);
    const git = detectGitContext(workspacePath);

    // Choose badge icon: file language icon when touching a file, otherwise phase icon (thinking/terminal/web/browser/reverse/idle/etc.)
    let badge = null;
    if (desc.phase === 'file' && fileLang) {
      badge = { icon: fileLang.icon, text: fileLang.name };
    } else if (desc.phase && PHASE_ICONS[desc.phase]) {
      const p = PHASE_ICONS[desc.phase];
      badge = { icon: p.icon, text: isEn ? p.en : p.ru };
    } else if (lang) {
      badge = { icon: lang.icon, text: lang.name };
    }

    let promptSnippet = '';
    if (typeof payload?.lastUserInput === 'string' && payload.lastUserInput.trim()) {
      promptSnippet = payload.lastUserInput.replace(/\s+/g, ' ').trim().slice(0, 80);
    }

    let totalTokens = 0;
    let transcriptModel = '';
    if (payload?.transcriptPath) {
      const info = readTranscriptInfo(payload.transcriptPath);
      if (info) {
        totalTokens = info.totalTokens || 0;
        transcriptModel = info.lastModel || '';
        if (info.displayPrompt && (!promptSnippet || promptSnippet.length < 12)) {
          promptSnippet = info.displayPrompt;
        }
        if (eventName === 'PostInvocation' && info.lastToolName) {
          const mcpTail = describeReverseMcpTool(info.lastToolName, isEn);
          if (mcpTail) {
            desc.stateText = mcpTail;
            badge = {
              icon: PHASE_ICONS.reverse.icon,
              text: isEn ? PHASE_ICONS.reverse.en : PHASE_ICONS.reverse.ru,
            };
          }
        }
      }
    }

    const message = {
      hookEventName: eventName,
      workspacePath,
      project: extractProjectName(payload),
      modelName: payload?.modelName || transcriptModel || '',
      stateText: desc.stateText,
      fileName: desc.filePath ? path.basename(desc.filePath.replace(/[\\/]+$/, '')) : '',
      language: lang,
      phase: desc.phase || 'code',
      badge,
      gitBranch: git.branch,
      repoUrl: git.repoUrl,
      promptSnippet,
      totalTokens,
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
