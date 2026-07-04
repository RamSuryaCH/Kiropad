## 2026-06-30 - os.networkInterfaces Bottleneck
**Learning:** os.networkInterfaces() is a synchronous, blocking system call. When used in frequently accessed code paths (like generating getLocalIP during frequent UI state updates), it degrades main thread performance.
**Action:** Cache the result of os.networkInterfaces() with a TTL to prevent degrading main thread performance.

## 2026-07-01 - Unbounded String Accumulation in Process Listeners
**Learning:** Accumulating unbounded strings in long-running process data listeners (like cloudflared logs) causes memory leaks and regex performance bottlenecks as the buffer grows indefinitely over the process lifecycle.
**Action:** Always return early from data listeners once the target condition is met, and explicitly clear any accumulation buffers to free memory.
