import path from 'node:path';

function globToRegex(pattern) {
  const normalized = String(pattern || '')
    .trim()
    .replace(/\\/g, '/');
  if (!normalized) return null;

  // Escape regex metacharacters except * and ?
  let escaped = normalized.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  escaped = escaped.replace(/\*\*/g, '::DOUBLE_STAR::');
  escaped = escaped.replace(/\*/g, '[^/]*');
  escaped = escaped.replace(/\?/g, '[^/]');
  escaped = escaped.replace(/::DOUBLE_STAR::/g, '.*');

  // If pattern has no slash and no wildcard, match as folder segment or substring
  if (!normalized.includes('/') && !normalized.includes('*') && !normalized.includes('?')) {
    return new RegExp(`(^|/)${escaped}(/|$)`, 'i');
  }
  return new RegExp(`^${escaped}$`, 'i');
}

export function matchesWorkspaceMask(workspacePath, masks) {
  if (!workspacePath || !Array.isArray(masks) || masks.length === 0) return false;
  const norm = String(workspacePath).replace(/\\/g, '/').replace(/\/+$/, '');
  const base = path.basename(norm);

  for (const rawMask of masks) {
    const mask = String(rawMask || '').trim();
    if (!mask) continue;
    const re = globToRegex(mask);
    if (!re) continue;
    if (re.test(norm) || re.test(base)) return true;
  }
  return false;
}

export function evaluatePrivacy(event, config) {
  const isEn = config.language === 'en';
  const ignored = matchesWorkspaceMask(event.workspacePath || event.project, config.ignoredWorkspaces);
  if (ignored && config.ignoredWorkspaceAction === 'hide') {
    return { hidden: true, masked: true };
  }

  const opsec = Boolean(config.opsecMode) || (ignored && config.ignoredWorkspaceAction !== 'hide');
  const showWorkspace = !opsec && config.showWorkspace !== false;
  const showGitBranch = !opsec && config.showGitBranch !== false;
  const showFileName = !opsec && config.showFileName !== false;
  const showModel = !opsec && config.showModel !== false;
  const showPrompt = !opsec && config.showPrompt !== false;
  const showRepoButton = !opsec && config.showRepoButton === true;

  return {
    hidden: false,
    masked: opsec,
    project: showWorkspace
      ? event.project || 'Antigravity'
      : isEn
        ? 'Private Workspace'
        : 'Приватный проект',
    branch: showGitBranch ? event.gitBranch || '' : '',
    file: showFileName ? event.fileName || '' : '',
    model: showModel ? event.modelName || '' : '',
    prompt: showPrompt ? event.promptSnippet || '' : '',
    lang: event.language?.name || '',
    langIcon: !opsec && config.showLanguageIcon !== false ? event.language?.icon || '' : '',
    repoUrl: showRepoButton ? event.repoUrl || '' : '',
  };
}

export function renderTemplate(template, vars) {
  if (!template || typeof template !== 'string') return '';
  let out = template.replace(
    /\{(project|branch|model|lang|file|action|prompt|tokens)\}/g,
    (_, key) => {
      const v = vars[key];
      return typeof v === 'string' ? v.trim() : '';
    },
  );

  // Clean up empty brackets and dangling bullet/middle-dot/dash separators
  out = out.replace(/\(\s*\)|\[\s*\]/g, '');
  out = out.replace(/\s*[•·|—]\s*(?=[•·|—]|$)/g, '');
  out = out.replace(/^\s*[•·|—]\s*/g, '');
  out = out.replace(/\s{2,}/g, ' ').trim();
  return out;
}
