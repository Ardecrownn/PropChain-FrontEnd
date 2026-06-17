/**
 * chunkLoader
 *
 * Splits a large array into chunks and schedules each chunk's state-update
 * callback via `requestAnimationFrame`.  This prevents the main rendering
 * thread from locking up when more than CHUNK_THRESHOLD items are loaded
 * into React state simultaneously.
 *
 * Usage:
 *   loadInChunks(bigArray, (chunk) => setState((prev) => [...prev, ...chunk]));
 */

/** Number of items to load per animation-frame tick. */
const CHUNK_SIZE = 100;

/**
 * Minimum record count that triggers chunked loading.
 * Arrays smaller than this are committed to state in one synchronous call.
 */
export const CHUNK_THRESHOLD = 500;

/**
 * Loads `items` into state in batches of `chunkSize` items, yielding control
 * back to the browser between batches using `requestAnimationFrame`.
 *
 * @param items       Full array of data to load.
 * @param onChunk     Callback invoked for each batch.
 * @param onComplete  Optional callback invoked once all batches are done.
 * @param chunkSize   Items per batch (default: CHUNK_SIZE = 100).
 * @returns A cancel function — call it to abort remaining batches.
 */
export function loadInChunks<T>(
  items: T[],
  onChunk: (chunk: T[]) => void,
  onComplete?: () => void,
  chunkSize: number = CHUNK_SIZE,
): () => void {
  // For small arrays skip chunking entirely — one synchronous update is fine.
  if (items.length <= CHUNK_THRESHOLD) {
    onChunk(items);
    onComplete?.();
    return () => {};
  }

  let index = 0;
  let rafId: number;
  let cancelled = false;

  function scheduleNext() {
    if (cancelled) return;

    rafId = requestAnimationFrame(() => {
      if (cancelled) return;

      const end = Math.min(index + chunkSize, items.length);
      const chunk = items.slice(index, end);

      onChunk(chunk);
      index = end;

      if (index < items.length) {
        scheduleNext();
      } else {
        onComplete?.();
      }
    });
  }

  scheduleNext();

  return () => {
    cancelled = true;
    cancelAnimationFrame(rafId);
  };
}
