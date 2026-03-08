import { sql } from 'kysely';
import type { Kysely } from 'kysely';
import type { Database } from '../db.js';
import type { SyncCursor, SyncStatus } from '../schema.js';

export async function getCursor(
  db: Kysely<Database>,
  channelId: string
): Promise<SyncCursor | null> {
  const row = await db
    .selectFrom('sync_cursors')
    .selectAll()
    .where('channel_id', '=', channelId)
    .executeTakeFirst();
  return row ?? null;
}

export async function listCursors(
  db: Kysely<Database>,
  guildId?: string
): Promise<(SyncCursor & { channel_name: string; guild_id: string })[]> {
  let q = db
    .selectFrom('sync_cursors')
    .innerJoin('channels', 'channels.id', 'sync_cursors.channel_id')
    .select([
      'sync_cursors.channel_id',
      'sync_cursors.oldest_message_id',
      'sync_cursors.newest_message_id',
      'sync_cursors.status',
      'sync_cursors.total_fetched',
      'sync_cursors.last_error',
      'sync_cursors.backfill_complete',
      'sync_cursors.started_at',
      'sync_cursors.updated_at',
      'channels.name as channel_name',
      'channels.guild_id',
    ]);

  if (guildId) {
    q = q.where('channels.guild_id', '=', guildId);
  }

  return q.orderBy('channels.name', 'asc').execute() as Promise<
    (SyncCursor & { channel_name: string; guild_id: string })[]
  >;
}

export async function initCursor(
  db: Kysely<Database>,
  channelId: string
): Promise<void> {
  await db
    .insertInto('sync_cursors')
    .values({
      channel_id: channelId,
      status: 'pending',
      started_at: new Date(),
    })
    .onConflict((oc) => oc.column('channel_id').doNothing())
    .execute();
}

export async function updateCursorAfterBatch(
  db: Kysely<Database>,
  channelId: string,
  opts: {
    oldestMessageId?: string;
    newestMessageId?: string;
    addFetched: number;
    status: SyncStatus;
  }
): Promise<void> {
  await db
    .updateTable('sync_cursors')
    .set({
      status: opts.status,
      updated_at: new Date(),
      total_fetched: sql<number>`total_fetched + ${opts.addFetched}`,
      ...(opts.oldestMessageId
        ? { oldest_message_id: opts.oldestMessageId }
        : {}),
      ...(opts.newestMessageId
        ? { newest_message_id: opts.newestMessageId }
        : {}),
    })
    .where('channel_id', '=', channelId)
    .execute();
}

export async function setBackfillComplete(
  db: Kysely<Database>,
  channelId: string
): Promise<void> {
  await db
    .updateTable('sync_cursors')
    .set({
      backfill_complete: true,
      status: 'backfill_complete',
      updated_at: new Date(),
    })
    .where('channel_id', '=', channelId)
    .execute();
}

export async function setError(
  db: Kysely<Database>,
  channelId: string,
  error: string
): Promise<void> {
  await db
    .updateTable('sync_cursors')
    .set({
      status: 'error',
      last_error: error,
      updated_at: new Date(),
    })
    .where('channel_id', '=', channelId)
    .execute();
}

export async function setStatus(
  db: Kysely<Database>,
  channelId: string,
  status: SyncStatus
): Promise<void> {
  await db
    .updateTable('sync_cursors')
    .set({ status, updated_at: new Date() })
    .where('channel_id', '=', channelId)
    .execute();
}
