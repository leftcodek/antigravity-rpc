import fs from 'node:fs';
import path from 'node:path';

const VSCORD_BASE = 'https://cdn.jsdelivr.net/gh/leonardssh/vscord@main/assets/icons';
const ICONS8_BASE = 'https://img.icons8.com/fluency/96';

function vscord(name) {
  return `${VSCORD_BASE}/${name}.png`;
}

function icons8(name) {
  return `${ICONS8_BASE}/${name}.png`;
}

// Verified HTTP 200 image/png icons for every agent phase
export const PHASE_ICONS = {
  thinking: { icon: icons8('brain'), ru: 'Размышляет', en: 'Thinking' },
  terminal: { icon: icons8('console'), ru: 'Терминал', en: 'Terminal' },
  search: { icon: icons8('search'), ru: 'Поиск по коду', en: 'Code Search' },
  web: { icon: icons8('internet'), ru: 'Веб-поиск', en: 'Web Search' },
  browser: { icon: icons8('chrome'), ru: 'Браузер', en: 'Browser' },
  subagent: { icon: icons8('bot'), ru: 'Субагент', en: 'Subagent' },
  reverse: { icon: icons8('bug'), ru: 'Реверс-инжиниринг', en: 'Reverse Engineering' },
  error: { icon: icons8('bug'), ru: 'Разбор ошибки', en: 'Debugging' },
  idle: { icon: icons8('sleep'), ru: 'Ожидает промпт', en: 'Idle' },
  code: { icon: icons8('code-file'), ru: 'Код', en: 'Code' },
};

// 40+ languages and formats with verified HTTP 200 PNG icons (VSCord Discord RPC icon pack)
export const LANGUAGES = {
  c: { id: 'c', name: 'C', icon: vscord('c') },
  cpp: { id: 'cpp', name: 'C++', icon: vscord('cpp') },
  csharp: { id: 'csharp', name: 'C#', icon: vscord('csharp') },
  rust: { id: 'rust', name: 'Rust', icon: vscord('rust') },
  python: { id: 'python', name: 'Python', icon: vscord('python') },
  lua: { id: 'lua', name: 'Lua', icon: vscord('lua') },
  luau: { id: 'luau', name: 'Luau', icon: vscord('lua') },
  typescript: { id: 'typescript', name: 'TypeScript', icon: vscord('ts') },
  javascript: { id: 'javascript', name: 'JavaScript', icon: vscord('js') },
  go: { id: 'go', name: 'Go', icon: vscord('go') },
  asm: { id: 'asm', name: 'Assembly', icon: vscord('assembly') },
  hlsl: { id: 'hlsl', name: 'HLSL', icon: icons8('code-file') },
  glsl: { id: 'glsl', name: 'GLSL', icon: icons8('code-file') },
  wgsl: { id: 'wgsl', name: 'WGSL', icon: icons8('code-file') },
  powershell: { id: 'powershell', name: 'PowerShell', icon: vscord('powershell') },
  batch: { id: 'batch', name: 'Batch', icon: vscord('bat') },
  shell: { id: 'shell', name: 'Shell', icon: vscord('shell') },
  cmake: { id: 'cmake', name: 'CMake', icon: vscord('cmake') },
  makefile: { id: 'makefile', name: 'Makefile', icon: vscord('makefile') },
  json: { id: 'json', name: 'JSON', icon: vscord('json') },
  yaml: { id: 'yaml', name: 'YAML', icon: vscord('yaml') },
  toml: { id: 'toml', name: 'TOML', icon: vscord('toml') },
  markdown: { id: 'markdown', name: 'Markdown', icon: vscord('markdown') },
  html: { id: 'html', name: 'HTML', icon: vscord('html') },
  css: { id: 'css', name: 'CSS', icon: vscord('css') },
  scss: { id: 'scss', name: 'SCSS', icon: vscord('scss') },
  sql: { id: 'sql', name: 'SQL', icon: vscord('sql') },
  protobuf: { id: 'protobuf', name: 'Protobuf', icon: icons8('maintenance') },
  docker: { id: 'docker', name: 'Docker', icon: vscord('docker') },
  java: { id: 'java', name: 'Java', icon: vscord('java') },
  kotlin: { id: 'kotlin', name: 'Kotlin', icon: vscord('kotlin') },
  swift: { id: 'swift', name: 'Swift', icon: vscord('swift') },
  ruby: { id: 'ruby', name: 'Ruby', icon: vscord('ruby') },
  php: { id: 'php', name: 'PHP', icon: vscord('php') },
  zig: { id: 'zig', name: 'Zig', icon: vscord('zig') },
  nix: { id: 'nix', name: 'Nix', icon: vscord('nix') },
  dart: { id: 'dart', name: 'Dart', icon: vscord('dart') },
  vue: { id: 'vue', name: 'Vue', icon: vscord('vue') },
  svelte: { id: 'svelte', name: 'Svelte', icon: vscord('svelte') },
  xml: { id: 'xml', name: 'XML', icon: vscord('xml') },
  ini: { id: 'ini', name: 'Config', icon: icons8('maintenance') },
  nim: { id: 'nim', name: 'Nim', icon: vscord('nim') },
  text: { id: 'text', name: 'Text', icon: vscord('text') },
};

const EXT_MAP = {
  '.c': 'c',
  '.h': 'cpp',
  '.cc': 'cpp',
  '.cpp': 'cpp',
  '.cxx': 'cpp',
  '.hpp': 'cpp',
  '.hxx': 'cpp',
  '.hh': 'cpp',
  '.inl': 'cpp',
  '.cs': 'csharp',
  '.csx': 'csharp',
  '.rs': 'rust',
  '.py': 'python',
  '.pyw': 'python',
  '.pyi': 'python',
  '.lua': 'lua',
  '.luau': 'luau',
  '.ts': 'typescript',
  '.tsx': 'typescript',
  '.mts': 'typescript',
  '.cts': 'typescript',
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.go': 'go',
  '.asm': 'asm',
  '.s': 'asm',
  '.S': 'asm',
  '.nasm': 'asm',
  '.inc': 'asm',
  '.hlsl': 'hlsl',
  '.hlsli': 'hlsl',
  '.fx': 'hlsl',
  '.fxh': 'hlsl',
  '.glsl': 'glsl',
  '.vert': 'glsl',
  '.frag': 'glsl',
  '.comp': 'glsl',
  '.geom': 'glsl',
  '.tesc': 'glsl',
  '.tese': 'glsl',
  '.wgsl': 'wgsl',
  '.ps1': 'powershell',
  '.psm1': 'powershell',
  '.psd1': 'powershell',
  '.bat': 'batch',
  '.cmd': 'batch',
  '.sh': 'shell',
  '.bash': 'shell',
  '.zsh': 'shell',
  '.fish': 'shell',
  '.cmake': 'cmake',
  '.mk': 'makefile',
  '.json': 'json',
  '.jsonc': 'json',
  '.jsonl': 'json',
  '.yml': 'yaml',
  '.yaml': 'yaml',
  '.toml': 'toml',
  '.md': 'markdown',
  '.mdx': 'markdown',
  '.html': 'html',
  '.htm': 'html',
  '.css': 'css',
  '.scss': 'scss',
  '.sass': 'scss',
  '.sql': 'sql',
  '.proto': 'protobuf',
  '.java': 'java',
  '.kt': 'kotlin',
  '.kts': 'kotlin',
  '.swift': 'swift',
  '.rb': 'ruby',
  '.php': 'php',
  '.zig': 'zig',
  '.nix': 'nix',
  '.dart': 'dart',
  '.vue': 'vue',
  '.svelte': 'svelte',
  '.xml': 'xml',
  '.vcxproj': 'cpp',
  '.sln': 'cpp',
  '.csproj': 'csharp',
  '.ini': 'ini',
  '.cfg': 'ini',
  '.conf': 'ini',
  '.nim': 'nim',
  '.txt': 'text',
};

const BASENAME_MAP = {
  'cmakelists.txt': 'cmake',
  makefile: 'makefile',
  gnumakefile: 'makefile',
  dockerfile: 'docker',
  'docker-compose.yml': 'docker',
  'docker-compose.yaml': 'docker',
  'cargo.toml': 'rust',
  'go.mod': 'go',
  'tsconfig.json': 'typescript',
  'package.json': 'javascript',
  'pyproject.toml': 'python',
  'requirements.txt': 'python',
};

export function detectLanguageFromFile(filePath) {
  if (!filePath || typeof filePath !== 'string') return null;
  const base = path.basename(filePath).toLowerCase();
  if (BASENAME_MAP[base]) {
    return LANGUAGES[BASENAME_MAP[base]] || null;
  }
  const ext = path.extname(filePath).toLowerCase();
  const id = EXT_MAP[ext];
  return id ? LANGUAGES[id] || null : null;
}

export function detectLanguageFromWorkspace(workspacePath) {
  if (!workspacePath || typeof workspacePath !== 'string') return null;
  try {
    const entries = fs.readdirSync(workspacePath);
    const lower = new Set(entries.map((e) => e.toLowerCase()));
    if (lower.has('cmakelists.txt') || entries.some((e) => /\.(sln|vcxproj)$/i.test(e))) {
      return LANGUAGES.cpp;
    }
    if (lower.has('cargo.toml')) return LANGUAGES.rust;
    if (lower.has('tsconfig.json')) return LANGUAGES.typescript;
    if (lower.has('package.json')) return LANGUAGES.javascript;
    if (lower.has('pyproject.toml') || lower.has('requirements.txt')) return LANGUAGES.python;
    if (lower.has('go.mod')) return LANGUAGES.go;
    if (entries.some((e) => /\.csproj$/i.test(e))) return LANGUAGES.csharp;
    if (lower.has('default.project.json') || entries.some((e) => /\.luau$/i.test(e))) {
      return LANGUAGES.luau;
    }
    if (lower.has('build.zig')) return LANGUAGES.zig;
  } catch {
    // Ignore unreadable workspace.
  }
  return null;
}

function findGitDir(startDir) {
  if (!startDir || typeof startDir !== 'string') return null;
  let cur = path.resolve(startDir);
  for (let depth = 0; depth < 8; depth++) {
    const dotGit = path.join(cur, '.git');
    try {
      const stat = fs.statSync(dotGit);
      if (stat.isDirectory()) return dotGit;
      if (stat.isFile()) {
        const text = fs.readFileSync(dotGit, 'utf8');
        const m = text.match(/gitdir:\s*(.+)/i);
        if (m) {
          return path.resolve(cur, m[1].trim());
        }
      }
    } catch {
      // Keep walking up.
    }
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return null;
}

export function normalizePublicRepoUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const s = rawUrl.trim();
  let httpsUrl = null;

  const sshMatch = s.match(/^git@([a-zA-Z0-9.-]+):(.+?)(?:\.git)?$/);
  if (sshMatch) {
    httpsUrl = `https://${sshMatch[1]}/${sshMatch[2]}`;
  } else if (/^https?:\/\//i.test(s)) {
    httpsUrl = s.replace(/^https?:\/\/[^@/]+@/i, 'https://').replace(/\.git$/i, '');
  }

  if (!httpsUrl) return null;
  try {
    const u = new URL(httpsUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    const host = u.hostname.toLowerCase();
    const isKnownHost =
      host === 'github.com' ||
      host === 'gitlab.com' ||
      host === 'bitbucket.org' ||
      host === 'codeberg.org';
    if (!isKnownHost) return null;
    return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, '')}`;
  } catch {
    return null;
  }
}

export function detectGitContext(workspacePath) {
  const result = { branch: '', repoUrl: '' };
  const gitDir = findGitDir(workspacePath);
  if (!gitDir) return result;

  try {
    const head = fs.readFileSync(path.join(gitDir, 'HEAD'), 'utf8').trim();
    if (head.startsWith('ref:')) {
      result.branch = head.replace(/^ref:\s*refs\/heads\//, '').replace(/^ref:\s*/, '').trim();
    } else if (/^[0-9a-f]{7,40}$/i.test(head)) {
      result.branch = `detached@${head.slice(0, 7)}`;
    }
  } catch {
    // Ignore missing HEAD.
  }

  try {
    let configPath = path.join(gitDir, 'config');
    if (!fs.existsSync(configPath)) {
      const commonFile = path.join(gitDir, 'commondir');
      if (fs.existsSync(commonFile)) {
        const commonRel = fs.readFileSync(commonFile, 'utf8').trim();
        configPath = path.resolve(gitDir, commonRel, 'config');
      }
    }
    if (fs.existsSync(configPath)) {
      const cfg = fs.readFileSync(configPath, 'utf8');
      const originBlock = cfg.match(/\[remote\s+"origin"\]([\s\S]*?)(?:\r?\n\[|$)/i);
      if (originBlock) {
        const urlMatch = originBlock[1].match(/^\s*url\s*=\s*(.+)$/m);
        if (urlMatch) {
          const clean = normalizePublicRepoUrl(urlMatch[1]);
          if (clean) result.repoUrl = clean;
        }
      }
    }
  } catch {
    // Ignore config parse errors.
  }

  return result;
}
