## 2026-06-30 - os.networkInterfaces Bottleneck
**Learning:** os.networkInterfaces() is a synchronous, blocking system call. When used in frequently accessed code paths (like generating getLocalIP during frequent UI state updates), it degrades main thread performance.
**Action:** Cache the result of os.networkInterfaces() with a TTL to prevent degrading main thread performance.

## 2024-07-25 - Unbounded Buffer Accumulation in Long-Running Listeners
**Learning:** Accumulating strings in data listeners for long-running processes (like cloudflared logs in `tunnel.ts`) without bounds causes memory leaks and regex performance bottlenecks as the string grows indefinitely.
**Action:** Return early from listeners and clear buffers once the target condition (e.g., matching a URL) is met to prevent unbounded memory growth and unnecessary processing.
