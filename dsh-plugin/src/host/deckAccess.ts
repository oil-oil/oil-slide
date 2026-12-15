import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { resolvePluginAssets } from "./assets.ts";
import { runCli } from "./cli.ts";
import { resolvePythonBinFast } from "./doctor.ts";

export async function recoverDeckIfNeeded(deck: string) {
  const entries = await readdir(deck, { withFileTypes: true }).catch(err => {
    if (err.code === "ENOENT") return [];
    throw err;
  });
  if (!entries.some(entry => entry.isDirectory() && /^\.order-[a-f0-9]{32}$/.test(entry.name))) return;
  const assets = resolvePluginAssets();
  const python = await resolvePythonBinFast(assets);
  if (!python) throw new Error("Python 3.10+ required to recover an interrupted slide edit");
  await runCli(python, join(assets.scriptsDir, "_slide_transaction.py"), [deck], deck);
}

/**
 * A preview can rebuild the index while a tool is changing fragments. Serialize
 * those operations by resolved deck directory, including the read after assembly.
 * Distinct decks never wait for one another. Failed jobs cannot poison the queue.
 */
const pending = new Map<string, Promise<void>>();

export async function withDeckAccess<T>(
  deck: string, signal: AbortSignal | undefined, run: () => Promise<T>,
): Promise<T> {
  signal?.throwIfAborted();
  const previous = pending.get(deck) ?? Promise.resolve();
  let started = false;
  const job = previous.then(async () => {
    started = true;
    signal?.throwIfAborted();
    await recoverDeckIfNeeded(deck);
    signal?.throwIfAborted();
    try {
      return await run();
    } catch (err) {
      // A process that ignored SIGTERM may have been hard-killed. Clean up
      // before releasing this queue entry, without forwarding its abort signal.
      await recoverDeckIfNeeded(deck);
      throw err;
    }
  });
  const release = () => {
    if (pending.get(deck) === tail) pending.delete(deck);
  };
  const tail = job.then(release, release);
  pending.set(deck, tail);
  if (!signal) return job;

  // Reject a cancelled waiter promptly, without freeing its place before
  // the preceding operation finishes. The queued callback rechecks the signal.
  let abort!: () => void;
  const cancelled = new Promise<never>((_, reject) => {
    abort = () => { if (!started) reject(signal.reason); };
    signal.addEventListener("abort", abort, { once: true });
  });
  try {
    return await Promise.race([job, cancelled]);
  } finally {
    signal.removeEventListener("abort", abort);
  }
}
