import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { WebSocket } from 'ws';
import { BridgeServer, sanitizeCwd } from './bridge';
import { PairingManager } from './pairing';
import { resolve } from 'path';

// Note: The WORKSPACE used in bridge.ts defaults to process.cwd() or process.env.KIROPAD_WORKSPACE
const WORKSPACE = process.env.KIROPAD_WORKSPACE || process.cwd();

describe('sanitizeCwd', () => {
  it('returns WORKSPACE for undefined', () => {
    expect(sanitizeCwd(undefined)).toBe(WORKSPACE);
  });

  it('returns WORKSPACE for empty string', () => {
    expect(sanitizeCwd('')).toBe(WORKSPACE);
  });

  it('returns WORKSPACE for non-string inputs', () => {
    expect(sanitizeCwd({})).toBe(WORKSPACE);
    expect(sanitizeCwd(123)).toBe(WORKSPACE);
    expect(sanitizeCwd(null)).toBe(WORKSPACE);
    expect(sanitizeCwd(['src'])).toBe(WORKSPACE);
  });

  it('resolves a valid relative path within WORKSPACE', () => {
    const expected = resolve(WORKSPACE, 'src');
    expect(sanitizeCwd('src')).toBe(expected);
  });

  it('resolves a valid absolute path within WORKSPACE', () => {
    const absPath = resolve(WORKSPACE, 'src/test');
    expect(sanitizeCwd(absPath)).toBe(absPath);
  });

  it('blocks absolute paths outside WORKSPACE', () => {
    // e.g. /etc or C:\Windows
    expect(sanitizeCwd('/etc')).toBe(WORKSPACE);
  });

  it('blocks directory traversal outside WORKSPACE', () => {
    expect(sanitizeCwd('../../../etc')).toBe(WORKSPACE);
  });

  it('allows traversal if it stays within WORKSPACE', () => {
    const expected = resolve(WORKSPACE, 'src');
    // Using src/test/../ should resolve to src
    expect(sanitizeCwd('src/test/..')).toBe(expected);
  });
});

describe('BridgeServer', () => {
  let pm: PairingManager;
  let server: BridgeServer;
  let port: number;

  beforeEach(async () => {
    pm = new PairingManager();
    server = new BridgeServer(0, pm);
    server.start();

    await new Promise<void>((resolveReady) => {
      const checkPort = () => {
        const addr = (server as any).server?.address();
        if (addr && typeof addr === 'object') {
          port = addr.port;
          resolveReady();
        } else {
          setTimeout(checkPort, 10);
        }
      };
      checkPort();
    });
  });

  afterEach(() => {
    server.stop();
    vi.restoreAllMocks();
  });

  describe('WebSocket Upgrade & Auth', () => {
    it('rejects connection without query params', async () => {
      return new Promise<void>((resolveDone, reject) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}`);
        ws.on('error', (err: any) => {
          expect(err.message).toMatch(/Unexpected server response: 401/);
          resolveDone();
        });
        ws.on('open', () => reject(new Error('Should not have connected')));
      });
    });

    it('rejects connection with invalid code', async () => {
      return new Promise<void>((resolveDone, reject) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}?code=000000`);
        ws.on('error', (err: any) => {
          expect(err.message).toMatch(/Unexpected server response: 401/);
          resolveDone();
        });
        ws.on('open', () => reject(new Error('Should not have connected')));
      });
    });

    it('accepts connection with valid code and receives connected message', async () => {
      return new Promise<void>((resolveDone, reject) => {
        const validCode = pm.currentCode;
        const ws = new WebSocket(`ws://127.0.0.1:${port}?code=${validCode}&device=TestDevice`);

        ws.on('message', (data) => {
          const msg = JSON.parse(data.toString());
          if (msg.type === 'connected') {
            expect(msg.version).toBe('2.0.0');
            expect(msg.deviceName).toBe('TestDevice');
            expect(msg.sessionToken).toBeDefined();
            ws.close();
            resolveDone();
          }
        });

        ws.on('error', reject);
      });
    });

    it('rejects connection if locked out', async () => {
      for (let i = 0; i < 10; i++) {
        pm.validateCode('000000');
      }
      expect(pm.isLockedOut).toBe(true);

      return new Promise<void>((resolveDone, reject) => {
        const validCode = pm.currentCode;
        const ws = new WebSocket(`ws://127.0.0.1:${port}?code=${validCode}`);
        ws.on('error', (err: any) => {
          expect(err.message).toMatch(/Unexpected server response: 429/);
          resolveDone();
        });
        ws.on('open', () => reject(new Error('Should not have connected')));
      });
    });

    it('accepts connection with valid session token', async () => {
      const validCode = pm.currentCode;
      const sessionToken = pm.validateCode(validCode, 'Device');
      expect(sessionToken).not.toBeNull();

      return new Promise<void>((resolveDone, reject) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}?session=${sessionToken}`);

        ws.on('message', (data) => {
          const msg = JSON.parse(data.toString());
          if (msg.type === 'connected') {
            expect(msg.sessionToken).toBe(sessionToken);
            ws.close();
            resolveDone();
          }
        });

        ws.on('error', reject);
      });
    });

    it('rejects connection with invalid session token', async () => {
      return new Promise<void>((resolveDone, reject) => {
        const ws = new WebSocket(`ws://127.0.0.1:${port}?session=invalid_token`);
        ws.on('error', (err: any) => {
          expect(err.message).toMatch(/Unexpected server response: 401/);
          resolveDone();
        });
        ws.on('open', () => reject(new Error('Should not have connected')));
      });
    });
  });

  describe('WebSocket Messaging', () => {
    let ws: WebSocket;

    beforeEach(async () => {
      return new Promise<void>((resolveDone, reject) => {
        const validCode = pm.currentCode;
        ws = new WebSocket(`ws://127.0.0.1:${port}?code=${validCode}`);
        ws.on('open', () => {
          ws.once('message', (data) => {
            const msg = JSON.parse(data.toString());
            if (msg.type === 'connected') {
              resolveDone();
            } else {
              reject(new Error('Expected connected message'));
            }
          });
        });
        ws.on('error', reject);
      });
    });

    afterEach(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    });

    it('responds to ping with pong', async () => {
      return new Promise<void>((resolveDone, reject) => {
        ws.on('message', (data) => {
          const msg = JSON.parse(data.toString());
          expect(msg.type).toBe('pong');
          expect(typeof msg.ts).toBe('number');
          resolveDone();
        });
        ws.on('error', reject);

        ws.send(JSON.stringify({ type: 'ping' }));
      });
    });

    it('responds with error to invalid JSON', async () => {
      return new Promise<void>((resolveDone, reject) => {
        ws.on('message', (data) => {
          const msg = JSON.parse(data.toString());
          expect(msg.type).toBe('error');
          expect(msg.text).toBe('Invalid JSON');
          resolveDone();
        });
        ws.on('error', reject);

        ws.send('invalid-json-data');
      });
    });

    it('responds with error to unknown message type', async () => {
      return new Promise<void>((resolveDone, reject) => {
        ws.on('message', (data) => {
          const msg = JSON.parse(data.toString());
          expect(msg.type).toBe('error');
          expect(msg.text).toBe('Unknown message type');
          resolveDone();
        });
        ws.on('error', reject);

        ws.send(JSON.stringify({ type: 'some_unknown_type' }));
      });
    });
  });

  describe('HTTP Server', () => {
    it('returns status 200 and version info on root endpoint', async () => {
      const response = await fetch(`http://127.0.0.1:${port}/`);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('application/json');

      const body = await response.json();
      expect(body).toEqual({
        name: 'kiropad-desktop',
        version: '2.0.0',
        status: 'ok',
      });
    });
  });
});
