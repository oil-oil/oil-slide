import type { PreviewSignal } from "../shared/types.ts";
import type { OilSlideClientFace } from "./rpc.ts";

function retryDelay(signal: AbortSignal) {
  return new Promise<void>(resolve => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timer = setTimeout(finish, 1500);
    signal.addEventListener("abort", finish, { once: true });
  });
}

/** One outstanding request. Resync the cursor when the host restarts at sequence zero. */
export async function watchPreview(
  face: Pick<OilSlideClientFace, "waitForPreviewSignal">,
  signal: AbortSignal,
  publish: (preview: PreviewSignal) => void,
) {
  let cursor = -1;
  while (!signal.aborted) {
    try {
      const start = Date.now();
      const response = await face.waitForPreviewSignal(cursor, { timeoutMs: 20_000, signal });
      if (signal.aborted) break;
      if (response.changed && response.signal && response.seq > cursor) publish(response.signal);
      const immediateIdle = cursor >= 0 && !response.changed && Date.now()-start < 100;
      cursor = response.seq;
      if (immediateIdle && !signal.aborted) await retryDelay(signal);
    } catch {
      if (!signal.aborted) await retryDelay(signal);
    }
  }
}
