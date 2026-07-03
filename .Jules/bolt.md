## 2026-06-30 - os.networkInterfaces Bottleneck
**Learning:** os.networkInterfaces() is a synchronous, blocking system call. When used in frequently accessed code paths (like generating getLocalIP during frequent UI state updates), it degrades main thread performance.
**Action:** Cache the result of os.networkInterfaces() with a TTL to prevent degrading main thread performance.

## 2026-07-03 - Unbounded Buffer Memory Leak in Process Listeners
**Learning:** Accumulating unbounded strings in long-running process data listeners (like cloudflared logs) causes memory leaks and regex performance bottlenecks as the string grows over time.
**Action:** Return early from data listeners and clear accumulated buffers once the target condition (e.g., matching a URL) is met.
