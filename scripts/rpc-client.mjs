import net from 'node:net';
import crypto from 'node:crypto';
import os from 'node:os';
import path from 'node:path';

const OP_HANDSHAKE = 0;
const OP_FRAME = 1;
const OP_CLOSE = 2;
const OP_PING = 3;
const OP_PONG = 4;

export function getDiscordIpcPaths() {
  const paths = [];
  if (process.platform === 'win32') {
    for (let i = 0; i < 10; i++) {
      paths.push(`\\\\.\\pipe\\discord-ipc-${i}`);
    }
    return paths;
  }
  const base =
    process.env.XDG_RUNTIME_DIR ||
    process.env.TMPDIR ||
    process.env.TMP ||
    process.env.TEMP ||
    os.tmpdir();
  for (let i = 0; i < 10; i++) {
    paths.push(path.join(base, `discord-ipc-${i}`));
  }
  return paths;
}

export function encodePacket(op, data) {
  const json = Buffer.from(JSON.stringify(data), 'utf8');
  const header = Buffer.alloc(8);
  header.writeInt32LE(op, 0);
  header.writeInt32LE(json.length, 4);
  return Buffer.concat([header, json]);
}

export function clampDiscordText(str, maxLen = 128) {
  if (typeof str !== 'string') return undefined;
  const cleaned = str.replace(/[\r\n\t]+/g, ' ').trim();
  if (!cleaned) return undefined;
  if (cleaned.length < 2) return `${cleaned} `;
  if (cleaned.length > maxLen) return `${cleaned.slice(0, maxLen - 1)}…`;
  return cleaned;
}

export class DiscordRpcClient {
  constructor(clientId, onLog = () => {}) {
    this.clientId = String(clientId || '').trim();
    this.onLog = onLog;
    this.socket = null;
    this.connected = false;
    this.ready = false;
    this.user = null;
    this.lastError = null;
    this.recvBuf = Buffer.alloc(0);
    this.pending = new Map();
    this.onDisconnect = null;
  }

  async connect(timeoutMs = 5000) {
    if (!this.clientId) {
      this.lastError = 'clientId is empty';
      throw new Error(this.lastError);
    }

    const candidates = getDiscordIpcPaths();
    let lastErr = null;
    let permErr = null;

    for (const pipePath of candidates) {
      try {
        const sock = await this._openSocket(pipePath, 800);
        this.socket = sock;
        this.connected = true;
        this.recvBuf = Buffer.alloc(0);
        this._attachSocketHandlers(sock);
        await this._handshake(timeoutMs);
        this.lastError = null;
        this.onLog(`Connected to Discord IPC at ${pipePath} as ${this.user?.username ?? 'unknown'}`);
        return true;
      } catch (err) {
        if (err?.code === 'EPERM' || err?.code === 'EACCES') {
          permErr = `Нет доступа к ${pipePath} (${err.code}) — Discord запущен от администратора, а Antigravity нет`;
        } else if (err?.code !== 'ENOENT') {
          lastErr = err;
        }
        this.disconnect();
      }
    }

    this.lastError =
      permErr || lastErr?.message || 'Discord не запущен (пайпы discord-ipc-0..9 не найдены)';
    throw new Error(this.lastError);
  }

  _openSocket(pipePath, timeoutMs) {
    return new Promise((resolve, reject) => {
      const sock = net.createConnection(pipePath);
      const timer = setTimeout(() => {
        sock.destroy();
        reject(new Error(`Timeout connecting to ${pipePath}`));
      }, timeoutMs);

      sock.once('connect', () => {
        clearTimeout(timer);
        resolve(sock);
      });
      sock.once('error', (err) => {
        clearTimeout(timer);
        sock.destroy();
        reject(err);
      });
    });
  }

  _attachSocketHandlers(sock) {
    sock.on('data', (chunk) => {
      this.recvBuf = Buffer.concat([this.recvBuf, chunk]);
      this._drainBuffer();
    });

    sock.on('close', () => {
      const wasReady = this.ready;
      this._cleanup('Socket closed');
      if (wasReady && typeof this.onDisconnect === 'function') {
        this.onDisconnect();
      }
    });

    sock.on('error', (err) => {
      this.lastError = err.message;
      this.onLog(`Discord IPC socket error: ${err.message}`);
    });
  }

  _drainBuffer() {
    while (this.recvBuf.length >= 8) {
      const op = this.recvBuf.readInt32LE(0);
      const len = this.recvBuf.readInt32LE(4);
      if (len < 0 || len > 1024 * 1024) {
        this.disconnect();
        return;
      }
      if (this.recvBuf.length < 8 + len) return;

      const bodyBuf = this.recvBuf.subarray(8, 8 + len);
      this.recvBuf = this.recvBuf.subarray(8 + len);

      let payload = null;
      try {
        payload = JSON.parse(bodyBuf.toString('utf8'));
      } catch {
        continue;
      }

      this._handlePacket(op, payload);
    }
  }

  _handlePacket(op, payload) {
    if (op === OP_PING) {
      this._writePacket(OP_PONG, payload);
      return;
    }

    if (op === OP_CLOSE) {
      const msg = payload?.message || `Discord closed IPC (code ${payload?.code ?? 'unknown'})`;
      this.lastError = msg;
      this.onLog(`Discord IPC CLOSE: ${msg}`);
      this._cleanup(msg);
      return;
    }

    if (op === OP_FRAME && payload) {
      if (payload.cmd === 'DISPATCH' && payload.evt === 'READY') {
        this.ready = true;
        this.user = payload.data?.user || null;
        const waiter = this.pending.get('__HANDSHAKE__');
        if (waiter) {
          this.pending.delete('__HANDSHAKE__');
          waiter.resolve(payload.data);
        }
        return;
      }

      if (payload.nonce && this.pending.has(payload.nonce)) {
        const waiter = this.pending.get(payload.nonce);
        this.pending.delete(payload.nonce);
        if (payload.evt === 'ERROR') {
          const msg = payload.data?.message || 'Discord RPC command error';
          this.lastError = msg;
          waiter.reject(new Error(msg));
        } else {
          waiter.resolve(payload.data);
        }
      }
    }
  }

  _writePacket(op, data) {
    if (!this.socket || this.socket.destroyed) {
      throw new Error('Discord IPC socket is not connected');
    }
    this.socket.write(encodePacket(op, data));
  }

  _handshake(timeoutMs) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete('__HANDSHAKE__');
        reject(new Error('Discord IPC handshake timeout'));
      }, timeoutMs);

      this.pending.set('__HANDSHAKE__', {
        resolve: (data) => {
          clearTimeout(timer);
          resolve(data);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });

      try {
        this._writePacket(OP_HANDSHAKE, { v: 1, client_id: this.clientId });
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete('__HANDSHAKE__');
        reject(err);
      }
    });
  }

  sendCommand(cmd, args, timeoutMs = 4000) {
    if (!this.ready) {
      return Promise.reject(new Error('Discord IPC is not ready'));
    }
    const nonce = crypto.randomUUID();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(nonce);
        reject(new Error(`Discord RPC timeout for ${cmd}`));
      }, timeoutMs);

      this.pending.set(nonce, {
        resolve: (data) => {
          clearTimeout(timer);
          resolve(data);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });

      try {
        this._writePacket(OP_FRAME, { cmd, args, nonce });
      } catch (err) {
        clearTimeout(timer);
        this.pending.delete(nonce);
        reject(err);
      }
    });
  }

  async setActivity(activity, pid = process.pid) {
    const clean = activity
      ? {
          details: clampDiscordText(activity.details),
          state: clampDiscordText(activity.state),
          timestamps: activity.timestamps,
          assets: activity.assets,
          buttons: activity.buttons,
          instance: false,
        }
      : null;

    if (clean) {
      if (!clean.details) delete clean.details;
      if (!clean.state) delete clean.state;
      if (clean.assets) {
        const a = {};
        if (clean.assets.large_image) a.large_image = String(clean.assets.large_image).trim();
        if (clean.assets.large_text) a.large_text = clampDiscordText(clean.assets.large_text);
        if (clean.assets.small_image) a.small_image = String(clean.assets.small_image).trim();
        if (clean.assets.small_text) a.small_text = clampDiscordText(clean.assets.small_text);
        if (Object.keys(a).length > 0) clean.assets = a;
        else delete clean.assets;
      }
      if (Array.isArray(clean.buttons) && clean.buttons.length > 0) {
        const validButtons = [];
        for (const b of clean.buttons) {
          if (validButtons.length >= 2) break;
          const label = clampDiscordText(b?.label, 32);
          const url = typeof b?.url === 'string' ? b.url.trim() : '';
          if (label && /^https?:\/\/.+/i.test(url)) {
            validButtons.push({ label, url });
          }
        }
        if (validButtons.length > 0) clean.buttons = validButtons;
        else delete clean.buttons;
      } else {
        delete clean.buttons;
      }
    }

    return this.sendCommand('SET_ACTIVITY', { pid, activity: clean });
  }

  async clearActivity(pid = process.pid) {
    if (!this.ready) return;
    try {
      await this.sendCommand('SET_ACTIVITY', { pid, activity: null }, 2000);
    } catch {
      // Ignore errors while clearing on shutdown.
    }
  }

  _cleanup(reason) {
    this.connected = false;
    this.ready = false;
    for (const [, waiter] of this.pending) {
      waiter.reject(new Error(reason));
    }
    this.pending.clear();
    if (this.socket && !this.socket.destroyed) {
      this.socket.destroy();
    }
    this.socket = null;
  }

  disconnect() {
    this._cleanup('Disconnected');
  }
}
