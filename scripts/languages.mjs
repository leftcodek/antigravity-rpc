import fs from 'node:fs';
import path from 'node:path';

const DEVICON_BASE = 'https://cdn.jsdelivr.net/gh/devicons/devicon@latest/icons';

function devicon(folder, variant = `${folder}-original.svg`) {
  // Discord RPC supports direct HTTPS PNG URLs reliably; use PNG-compatible icon CDN
  // (simpleicons/devicon via wsrv or raw github PNGs). Using skillicons/devicon png mirror:
  return `${DEVICON_BASE}/${folder}/${variant}`;
}

// 40+ languages and formats with clean labels and icon URLs.
export const LANGUAGES = {
  c: { id: 'c', name: 'C', icon: devicon('c', 'c-original.png') },
  cpp: { id: 'cpp', name: 'C++', icon: devicon('cplusplus', 'cplusplus-original.png') },
  csharp: { id: 'csharp', name: 'C#', icon: devicon('csharp', 'csharp-original.png') },
  rust: { id: 'rust', name: 'Rust', icon: devicon('rust', 'rust-original.png') },
  python: { id: 'python', name: 'Python', icon: devicon('python', 'python-original.png') },
  lua: { id: 'lua', name: 'Lua', icon: devicon('lua', 'lua-original.png') },
  luau: { id: 'luau', name: 'Luau', icon: devicon('lua', 'lua-original.png') },
  typescript: { id: 'typescript', name: 'TypeScript', icon: devicon('typescript', 'typescript-original.png') },
  javascript: { id: 'javascript', name: 'JavaScript', icon: devicon('javascript', 'javascript-original.png') },
  go: { id: 'go', name: 'Go', icon: devicon('go', 'go-original.png') },
  asm: { id: 'asm', name: 'Assembly', icon: devicon('wasm', 'wasm-original.png') },
  hlsl: { id: 'hlsl', name: 'HLSL', icon: devicon('opengl', 'opengl-original.png') },
  glsl: { id: 'glsl', name: 'GLSL', icon: devicon('opengl', 'opengl-original.png') },
  wgsl: { id: 'wgsl', name: 'WGSL', icon: devicon('opengl', 'opengl-original.png') },
  powershell: { id: 'powershell', name: 'PowerShell', icon: devicon('powershell', 'powershell-original.png') },
  batch: { id: 'batch', name: 'Batch', icon: devicon('windows11', 'windows11-original.png') },
  shell: { id: 'shell', name: 'Shell', icon: devicon('bash', 'bash-original.png') },
  cmake: { id: 'cmake', name: 'CMake', icon: devicon('cmake', 'cmake-original.png') },
  makefile: { id: 'makefile', name: 'Makefile', icon: devicon('gnu', 'gnu-original.png') },
  json: { id: 'json', name: 'JSON', icon: devicon('json', 'json-original.png') },
  yaml: { id: 'yaml', name: 'YAML', icon: devicon('yaml', 'yaml-original.png') },
  toml: { id: 'toml', name: 'TOML', icon: devicon('filezilla', 'filezilla-original.png') },
  markdown: { id: 'markdown', name: 'Markdown', icon: devicon('markdown', 'markdown-original.png') },
  html: { id: 'html', name: 'HTML', icon: devicon('html5', 'html5-original.png') },
  css: { id: 'css', name: 'CSS', icon: devicon('css3', 'css3-original.png') },
  scss: { id: 'scss', name: 'SCSS', icon: devicon('sass', 'sass-original.png') },
  sql: { id: 'sql', name: 'SQL', icon: devicon('azuresqldatabase', 'azuresqldatabase-original.png') },
  protobuf: { id: 'protobuf', name: 'Protobuf', icon: devicon('google', 'google-original.png') },
  docker: { id: 'docker', name: 'Docker', icon: devicon('docker', 'docker-original.png') },
  java: { id: 'java', name: 'Java', icon: devicon('java', 'java-original.png') },
  kotlin: { id: 'kotlin', name: 'Kotlin', icon: devicon('kotlin', 'kotlin-original.png') },
  swift: { id: 'swift', name: 'Swift', icon: devicon('swift', 'swift-original.png') },
  ruby: { id: 'ruby', name: 'Ruby', icon: devicon('ruby', 'ruby-original.png') },
  php: { id: 'php', name: 'PHP', icon: devicon('php', 'php-original.png') },
  zig: { id: 'zig', name: 'Zig', icon: devicon('zig', 'zig-original.png') },
  nix: { id: 'nix', name: 'Nix', icon: devicon('nixos', 'nixos-original.png') },
  dart: { id: 'dart', name: 'Dart', icon: devicon('dart', 'dart-original.png') },
  vue: { id: 'vue', name: 'Vue', icon: devicon('vuejs', 'vuejs-original.png') },
  svelte: { id: 'svelte', name: 'Svelte', icon: devicon('svelte', 'svelte-original.png') },
  xml: { id: 'xml', name: 'XML', icon: devicon('xml', 'xml-original.png') },
  ini: { id: 'ini', name: 'Config', icon: devicon('vim', 'vim-original.png') },
  nim: { id: 'nim', name: 'Nim', icon: devicon('nim', 'nim-original.png') },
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

  // git@github.com:user/repo.git -> https://github.com/user/repo
  const sshMatch = s.match(/^git@([a-zA-Z0-9.-]+):(.+?)(?:\.git)?$/);
  if (sshMatch) {
    httpsUrl = `https://${sshMatch[1]}/${sshMatch[2]}`;
  } else if (/^https?:\/\//i.test(s)) {
    // Strip embedded credentials if any
    httpsUrl = s.replace(/^https?:\/\/[^@/]+@/i, 'https://').replace(/\.git$/i, '');
  }

  if (!httpsUrl) return null;
  try {
    const u = new URL(httpsUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    // Only treat known public code hosts as public repo button candidates by default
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
    // For worktrees, config may live in commondir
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
