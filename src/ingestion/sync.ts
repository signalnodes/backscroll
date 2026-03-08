import pLimit from 'p-limit';
import type { Kysely } from 'kysely';
import type { Database } from '../storage/db.js';
import type { DiscordClient } from '../discord/client.js';
import { fetchMessages } from '../discord/fetch.js';
import { normalizeBatch } from './normalize.js';
import { upsertUsers } from '../storage/queries/users.js';
import { insertMessages } from '../storage/queries/messages.js';
import { insertAttachments } from '../storage/queries/attachments.js';
import { insertMentions } from '../storage/queries/mentions.js';
import {
  getCursor,
  initCursor,
  updateCursorAfterBatch,
  setBackfillComplete,
  setError,
  setStatus,
} from '../storage/queries/sync-cursors.js';

export interface SyncOptions {
  channelIds: string[];
  concurrency?: number;
  force?: boolean;
  onProgress?: (channelId: string, event: SyncProgressEvent) => void;
}

export interface SyncProgressEvent {
  type: 'start' | 'batch' | 'complete' | 'error';
  channelId: string;
  mode?: 'backfill' | 'incremental';
  batchSize?: number;
  totalFetched?: number;
  error?: string;
}

export interface SyncResult {
  channelId: string;
  success: boolean;
  fetched: number;
  mode: 'backfill' | 'incremental';
  error?: string;
}

const RETRY_DELAYS = [1000, 2000, 4000];

async function sleep(ms: number) {
  await new Promise((r) => setTimeout(r, ms));
}

async function syncChannel(
  db: Kysely<Database>,
  client: DiscordClient,
  channelId: string,
  force: boolean,
  onProgress?: (event: SyncProgressEvent) => void
): Promise<SyncResult> {
  let cursor = await getCursor(db, channelId);

  if (!cursor) {
    await initCursor(db, channelId);
    cursor = await getCursor(db, channelId);
  }

  const mode =
    !force && cursor?.backfill_complete ? 'incremental' : 'backfill';

  onProgress?.({
    type: 'start',
    channelId,
    mode,
  });

  await setStatus(db, channelId, mode === 'backfill' ? 'backfilling' : 'syncing');

  const startCursor =
    mode === 'backfill'
      ? cursor?.oldest_message_id ?? undefined
      : cursor?.newest_message_id ?? undefined;

  let totalFetched = 0;
  let lastError: string | undefined;

  try {
    for await (const batch of fetchMessages(client, {
      channelId,
      mode,
      cursor: startCursor,
    })) {
      if (batch.length === 0) continue;

      const normalized = normalizeBatch(batch);

      // Insert with retry on transient DB errors
      let attempt = 0;
      while (true) {
        try {
          await upsertUsers(db, normalized.users);
          const inserted = await insertMessages(db, normalized.messages);
          await insertAttachments(db, normalized.attachments);
          await insertMentions(db, normalized.mentions);

          const oldestInBatch = batch[0].id;
          const newestInBatch = batch[batch.length - 1].id;

          await updateCursorAfterBatch(db, channelId, {
            oldestMessageId:
              mode === 'backfill' ? oldestInBatch : undefined,
            newestMessageId:
              mode === 'incremental' ? newestInBatch : undefined,
            addFetched: inserted,
            status: mode === 'backfill' ? 'backfilling' : 'syncing',
          });

          totalFetched += inserted;
          onProgress?.({
            type: 'batch',
            channelId,
            mode,
            batchSize: batch.length,
            totalFetched,
          });
          break;
        } catch (err) {
          if (attempt < RETRY_DELAYS.length) {
            await sleep(RETRY_DELAYS[attempt]);
            attempt++;
          } else {
            throw err;
          }
        }
      }
    }

    if (mode === 'backfill') {
      await setBackfillComplete(db, channelId);
    } else {
      await setStatus(db, channelId, 'backfill_complete');
    }

    onProgress?.({
      type: 'complete',
      channelId,
      mode,
      totalFetched,
    });

    return { channelId, success: true, fetched: totalFetched, mode };
  } catch (err) {
    lastError = err instanceof Error ? err.message : String(err);
    await setError(db, channelId, lastError);
    onProgress?.({ type: 'error', channelId, error: lastError });
    return {
      channelId,
      success: false,
      fetched: totalFetched,
      mode,
      error: lastError,
    };
  }
}

export async function syncChannels(
  db: Kysely<Database>,
  client: DiscordClient,
  opts: SyncOptions
): Promise<SyncResult[]> {
  const limit = pLimit(opts.concurrency ?? 3);

  const tasks = opts.channelIds.map((channelId) =>
    limit(() =>
      syncChannel(
        db,
        client,
        channelId,
        opts.force ?? false,
        opts.onProgress
          ? (event) => opts.onProgress!(channelId, event)
          : undefined
      )
    )
  );

  return Promise.all(tasks);
}
