import type { DiscordClient } from './client.js';
import type { DiscordMessage } from './types.js';

export interface FetchOptions {
  channelId: string;
  mode: 'backfill' | 'incremental';
  cursor?: string; // before (backfill) or after (incremental)
  batchSize?: number;
  onBatch?: (messages: DiscordMessage[], total: number) => void;
}

/**
 * Fetches messages in paginated batches.
 *
 * Backfill: fetches backwards from cursor using `before`, yielding batches
 * oldest-to-newest within each batch (reversed for natural insert order).
 *
 * Incremental: fetches forwards from cursor using `after`, in ascending order.
 */
export async function* fetchMessages(
  client: DiscordClient,
  opts: FetchOptions
): AsyncGenerator<DiscordMessage[]> {
  const batchSize = opts.batchSize ?? 100;
  let cursor = opts.cursor;
  let total = 0;

  if (opts.mode === 'backfill') {
    while (true) {
      const messages = await client.getMessages(opts.channelId, {
        before: cursor,
        limit: batchSize,
      });

      if (messages.length === 0) break;

      total += messages.length;
      opts.onBatch?.(messages, total);

      // Discord returns newest-first; reverse for insertion order
      yield messages.slice().reverse();

      // The oldest message in the batch is the new backfill cursor
      cursor = messages[messages.length - 1].id;

      if (messages.length < batchSize) break;
    }
  } else {
    // Incremental: fetch forward from cursor
    while (true) {
      const messages = await client.getMessages(opts.channelId, {
        after: cursor,
        limit: batchSize,
      });

      if (messages.length === 0) break;

      total += messages.length;
      opts.onBatch?.(messages, total);

      // Discord returns newest-first for `after` queries too; reverse for chronological order
      const ordered = messages.slice().reverse();
      yield ordered;

      // The newest message becomes the new incremental cursor
      cursor = messages[0].id;

      if (messages.length < batchSize) break;
    }
  }
}
