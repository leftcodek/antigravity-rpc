import fs from 'node:fs';

function cleanUserPrompt(raw) {
  if (!raw || typeof raw !== 'string') return '';
  let text = raw;
  const reqMatch = text.match(/<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/i);
  if (reqMatch) {
    text = reqMatch[1];
  }
  text = text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  return text.slice(0, 80);
}

export function formatTokenCount(total, lang = 'ru') {
  const n = Number(total) || 0;
  if (n <= 0) return '';
  const unit = lang === 'en' ? 'tok' : 'ток.';
  if (n >= 1_000_000) {
    return `${(n / 1_000_000).toFixed(1)}M ${unit}`;
  }
  if (n >= 1_000) {
    return `${(n / 1_000).toFixed(1)}K ${unit}`;
  }
  return `${n} ${unit}`;
}

/**
 * Reads Antigravity's transcript.jsonl:
 * - Sums input_tokens + cache_read_tokens + output_tokens across PLANNER_RESPONSE steps
 * - Extracts the first meaningful USER_INPUT (conversation topic) and latest USER_INPUT
 * - Extracts the latest tool call / model name from the tail
 */
export function readTranscriptInfo(transcriptPath) {
  if (!transcriptPath || typeof transcriptPath !== 'string') return null;
  try {
    const stat = fs.statSync(transcriptPath);
    if (!stat.isFile() || stat.size === 0) return null;

    // Fast token sum across the full transcript (bounded to 8 MiB safety cap)
    let totalTokens = 0;
    let firstPrompt = '';
    let lastPrompt = '';
    let lastToolName = '';
    let lastModel = '';

    const raw =
      stat.size <= 8 * 1024 * 1024
        ? fs.readFileSync(transcriptPath, 'utf8')
        : (() => {
            const fd = fs.openSync(transcriptPath, 'r');
            try {
              const buf = Buffer.alloc(2 * 1024 * 1024);
              fs.readSync(fd, buf, 0, buf.length, stat.size - buf.length);
              return buf.toString('utf8');
            } finally {
              fs.closeSync(fd);
            }
          })();

    const lines = raw.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line || line[0] !== '{') continue;

      // Fast-path regex for token numbers without full JSON.parse on giant tool outputs
      if (line.includes('"PLANNER_RESPONSE"')) {
        const inp = line.match(/"input_tokens":(\d+)/);
        const cache = line.match(/"cache_read_tokens":(\d+)/);
        const out = line.match(/"output_tokens":(\d+)/);
        if (inp) totalTokens += Number(inp[1]);
        if (cache) totalTokens += Number(cache[1]);
        if (out) totalTokens += Number(out[1]);
        const mod = line.match(/"model":"([^"]+)"/);
        if (mod) lastModel = mod[1];
        continue;
      }

      if (line.includes('"USER_INPUT"')) {
        try {
          const obj = JSON.parse(line);
          const cleaned = cleanUserPrompt(obj.content || obj.userInput || obj.text || '');
          if (cleaned) {
            if (!firstPrompt) firstPrompt = cleaned;
            lastPrompt = cleaned;
          }
        } catch {
          // Ignore malformed line.
        }
        continue;
      }

      if (line.includes('"toolCall"') || line.includes('"tool_call"')) {
        const m = line.match(/"name":"([^"]+)"/);
        if (m) lastToolName = m[1];
      }
    }

    // Prefer latest prompt if descriptive enough; otherwise keep the conversation's main topic
    const displayPrompt = lastPrompt && lastPrompt.length >= 12 ? lastPrompt : firstPrompt || lastPrompt;

    return {
      totalTokens,
      firstPrompt,
      lastPrompt,
      displayPrompt,
      lastToolName,
      lastModel,
    };
  } catch {
    return null;
  }
}

// Backwards-compatible alias
export function readTranscriptTail(transcriptPath) {
  const info = readTranscriptInfo(transcriptPath);
  if (!info) return null;
  return {
    lastToolName: info.lastToolName,
    lastUserText: info.displayPrompt,
    totalTokens: info.totalTokens,
    lastModel: info.lastModel,
  };
}
