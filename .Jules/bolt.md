## 2026-06-30 - os.networkInterfaces Bottleneck
**Learning:** os.networkInterfaces() is a synchronous, blocking system call. When used in frequently accessed code paths (like generating getLocalIP during frequent UI state updates), it degrades main thread performance.
**Action:** Cache the result of os.networkInterfaces() with a TTL to prevent degrading main thread performance.
## 2026-07-02 - Cloudflared Log Buffer Memory Leak
**Learning:** Accumulating unbounded strings in long-running process data listeners (like cloudflared tunnel logs) without an early return causes continuous memory growth and O(N^2) regex execution time.
**Action:** Always return early from long-running process listeners once the target condition is met and clear any accumulation buffers.
