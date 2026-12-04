const { app, BrowserWindow, ipcMain, shell } = require('electron');
const dgram = require('dgram');
const http = require('http');
const net = require('net');
const path = require('path');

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

ipcMain.handle('device:wol', async (_event, { mac, broadcastIp = '255.255.255.255', port = 9 }) => {
  const macBytes = parseMacBytes(mac);
  const packet = Buffer.alloc(6 + 16 * 6, 0xff);
  for (let i = 6; i < packet.length; i += 6) {
    macBytes.copy(packet, i);
  }

  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket('udp4');
    socket.bind(() => {
      socket.setBroadcast(true);
      socket.send(packet, 0, packet.length, Number(port), String(broadcastIp), (err) => {
        socket.close();
        if (err) reject(err);
        else resolve({ ok: true });
      });
    });
  });
});

ipcMain.handle('device:command', async (_event, { host, port, action, delaySeconds = 0 }) => {
  const body = JSON.stringify({ action, delaySeconds });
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

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
