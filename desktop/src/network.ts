import os from 'os';

let cachedIP: string | null = null;
let cacheExpiry = 0;
const CACHE_TTL = 60000; // 60 seconds

/**
 * Reset the cached IP address. Useful for testing.
 */
export function resetCache(): void {
  cachedIP = null;
  cacheExpiry = 0;
}

/**
 * Get the local IPv4 address on the same network (Wi-Fi typically).
 * Falls back to 127.0.0.1 if no suitable address found.
 * Result is cached for 60 seconds to prevent blocking the main thread.
 */
export function getLocalIP(): string {
  const now = Date.now();
  if (cachedIP && now < cacheExpiry) {
    return cachedIP;
  }

  const interfaces = os.networkInterfaces();

  let bestPriority = 99;
  let resolvedIP = '127.0.0.1';

  for (const name in interfaces) {
    const iface = interfaces[name];
    if (!iface) continue;

    for (const addr of iface) {
      if (addr.family === 'IPv4' && !addr.internal) {
        if (name === 'en0') {
          cachedIP = addr.address;
          cacheExpiry = now + CACHE_TTL;
          return addr.address;
        }

        const p = name === 'en1' ? 1 : name === 'Wi-Fi' ? 2 : name === 'Ethernet' ? 3 : 4;
        if (p < bestPriority) {
          bestPriority = p;
          resolvedIP = addr.address;
        }
      }
    }
  }

  cachedIP = resolvedIP;
  cacheExpiry = now + CACHE_TTL;

  return resolvedIP;
}
