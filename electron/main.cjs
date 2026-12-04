const { app, BrowserWindow, ipcMain, shell } = require('electron');
const { exec } = require('child_process');
const dgram = require('dgram');
const http = require('http');
const net = require('net');
const os = require('os');
const path = require('path');

const AGENT_PORT = Number(process.env.PHYSICS_AGENT_PORT || 51820);
let agentServer = null;

const isDev = !app.isPackaged && (Boolean(process.env.VITE_DEV_SERVER_URL) || process.argv.includes('--dev'));
const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';

function parseMacBytes(macStr) {
  const cleaned = String(macStr || '').replace(/[:\-.]/g, '');
  if (!/^[0-9a-fA-F]{12}$/.test(cleaned)) {
    throw new Error('Invalid MAC address');
  }
  const bytes = Buffer.alloc(6);
  for (let i = 0; i < 6; i++) {
    bytes[i] = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

ipcMain.handle('device:ping', async (_event, { host, port, timeoutMs = 2500 }) => {
  return new Promise((resolve) => {
    const start = Date.now();
    const socket = new net.Socket();
    let settled = false;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(result);
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => {
      finish({ online: true, latencyMs: Math.max(1, Date.now() - start), protocol: 'TCP' });
    });
    socket.once('timeout', () => {
      finish({ online: false, latencyMs: 0, protocol: 'TCP', error: 'Timeout' });
    });
    socket.once('error', (err) => {
      finish({ online: false, latencyMs: 0, protocol: 'TCP', error: err.message });
    });
    socket.connect(Number(port), String(host));
  });
});

ipcMain.handle('device:wol', async (_event, { mac, broadcastIp = '255.255.255.255', targetIp = '', port = 9 }) => {
  const macBytes = parseMacBytes(mac);
  const packet = Buffer.alloc(6 + 16 * 6, 0xff);
  for (let i = 6; i < packet.length; i += 6) {
    macBytes.copy(packet, i);
  }

  const targets = Array.from(
    new Set([broadcastIp, targetIp].map((s) => String(s || '').trim()).filter(Boolean)),
  );
  if (targets.length === 0) targets.push('255.255.255.255');

  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket('udp4');
    socket.bind(() => {
      socket.setBroadcast(true);
      let sentCount = 0;
      let lastErr = null;
      let pending = targets.length;
      for (const dest of targets) {
        socket.send(packet, 0, packet.length, Number(port), dest, (err) => {
          if (err) lastErr = err;
          else sentCount++;
          pending--;
          if (pending === 0) {
            socket.close();
            if (sentCount > 0) resolve({ ok: true });
            else reject(lastErr || new Error('Failed to send WOL packet'));
          }
        });
      }
    });
  });
});

ipcMain.handle('device:command', async (_event, { host, port, action, delaySeconds = 0, bodyJson = '' }) => {
  const body = bodyJson ? String(bodyJson) : JSON.stringify({ action, delaySeconds });
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: String(host),
        port: Number(port),
        path: '/api/command',
        method: 'POST',
        timeout: 3000,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 300,
            statusCode: res.statusCode || 0,
            body: data,
          });
        });
      },
    );
    req.on('timeout', () => {
      req.destroy(new Error('Request timed out'));
    });
    req.on('error', reject);
    req.write(body);
    req.end();
  });
});

function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1120,
    height: 740,
    minWidth: 720,
    minHeight: 500,
    autoHideMenuBar: true,
    title: 'Physics Notes',
    icon: path.join(__dirname, '..', 'build', 'icon.ico'),
    backgroundColor: '#050506',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  if (isDev) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

function executePowerAction(action, delaySeconds = 0) {
  if (process.platform !== 'win32') {
    return Promise.reject(new Error(`Unsupported platform: ${process.platform}`));
  }
  const delay = Math.max(0, Math.floor(Number(delaySeconds) || 0));
  let cmd = '';
  switch (action) {
    case 'shutdown':
      cmd = `shutdown /s /t ${delay}`;
      break;
    case 'restart':
      cmd = `shutdown /r /t ${delay}`;
      break;
    case 'sleep':
      cmd = 'rundll32.exe powrprof.dll,SetSuspendState 0,1,0';
      break;
    case 'lock':
      cmd = 'rundll32.exe user32.dll,LockWorkStation';
      break;
    case 'timer':
      cmd = delay > 0 ? `shutdown /s /t ${delay}` : 'shutdown /a';
      break;
    default:
      return Promise.reject(new Error(`Unknown action: ${action}`));
  }

  return new Promise((resolve, reject) => {
    exec(cmd, { windowsHide: true }, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
}

function startDeviceAgentServer(port) {
  if (agentServer) return;
  agentServer = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (req.method === 'GET' && (req.url === '/' || req.url === '/api/status')) {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(
        JSON.stringify({
          ok: true,
          name: os.hostname(),
          uptimeSeconds: Math.floor(os.uptime()),
          platform: process.platform,
        }),
      );
      return;
    }

    if (req.method === 'POST' && req.url === '/api/command') {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
        if (body.length > 65536) req.destroy();
      });
      req.on('end', () => {
        try {
          const parsed = JSON.parse(body || '{}');
          const action = String(parsed.action || '').trim();
          const delaySeconds = Number(parsed.delaySeconds || 0);
          executePowerAction(action, delaySeconds)
            .then(() => {
              res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: true, action }));
            })
            .catch((err) => {
              res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
              res.end(JSON.stringify({ ok: false, error: err.message }));
            });
        } catch (err) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'Invalid JSON' }));
        }
      });
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'Not found' }));
  });

  agentServer.on('error', (err) => {
    console.warn('Device agent server error:', err.message);
  });
  agentServer.listen(port, '0.0.0.0');
}

app.whenReady().then(() => {
  startDeviceAgentServer(AGENT_PORT);
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('will-quit', () => {
  if (agentServer) {
    agentServer.close();
    agentServer = null;
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
