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
  const job = previous.then(() => {
    signal?.throwIfAborted();
    return run();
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
    abort = () => reject(signal.reason);
    signal.addEventListener("abort", abort, { once: true });
  });
  try {
    return await Promise.race([job, cancelled]);
  } finally {
    signal.removeEventListener("abort", abort);
  }
}
