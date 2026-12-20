import fs from 'node:fs';

/**
 * Reads the last `maxBytes` of transcript.jsonl and extracts the latest
 * meaningful phase / tool name / prompt snippet without loading large files.
 */
export function readTranscriptTail(transcriptPath, maxBytes = 32768) {
  if (!transcriptPath || typeof transcriptPath !== 'string') return null;
  let fd = null;
  try {
    const stat = fs.statSync(transcriptPath);
    if (!stat.isFile() || stat.size === 0) return null;

    const readSize = Math.min(stat.size, maxBytes);
    const start = stat.size - readSize;
    const buf = Buffer.alloc(readSize);
    fd = fs.openSync(transcriptPath, 'r');
    fs.readSync(fd, buf, 0, readSize, start);

    const text = buf.toString('utf8');
    const lines = text.split(/\r?\n/).filter((l) => l.trim().startsWith('{'));

    let lastToolName = '';
    let lastUserText = '';
    let lastStepType = '';

    for (let i = lines.length - 1; i >= 0; i--) {
      let obj;
      try {
        obj = JSON.parse(lines[i]);
      } catch {
        continue;
      }

      if (!lastStepType && typeof obj.type === 'string') {
        lastStepType = obj.type;
      }

      if (!lastToolName) {
        const toolName =
          obj.toolCall?.name ||
          obj.tool_call?.name ||
          obj.name ||
          (typeof obj.stepType === 'string' ? obj.stepType : '');
        if (toolName && typeof toolName === 'string') {
          lastToolName = toolName;
        }
      }

      if (!lastUserText) {
        const role = String(obj.role || obj.author || '').toLowerCase();
        if (role === 'user' || obj.userInput || obj.user_input) {
          const raw =
            obj.userInput ||
            obj.user_input ||
            (typeof obj.content === 'string' ? obj.content : '') ||
            (typeof obj.text === 'string' ? obj.text : '');
          if (raw && raw.trim()) {
            lastUserText = raw.replace(/\s+/g, ' ').trim().slice(0, 64);
          }
        }
      }

      if (lastToolName && lastUserText) break;
    }

    return { lastToolName, lastUserText, lastStepType };
  } catch {
    return null;
  } finally {
    if (fd !== null) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore.
      }
    }
  }
}
